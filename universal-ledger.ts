import * as readlineSync from 'readline-sync';
import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { loadRoommates, Roommate } from './roommate-manager';

// Types
type SplitType = 'equal' | 'custom';

interface CustomSplit {
  person: string;
  amount: number;
}

interface Transaction {
  purchaser: string;
  amount: number;
  splitType: SplitType;
  participants: string[];
  customSplits?: CustomSplit[];
  date: string;
}

// Constants
const DATA_FILE = 'universal-ledger-data.json';

// Utility Functions
function loadTransactions(): Transaction[] {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf-8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.log('Error loading data, starting fresh.');
  }
  return [];
}

function saveTransactions(transactions: Transaction[]): void {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(transactions, null, 2));
  } catch (error) {
    console.error('Error saving data:', error);
  }
}

function promptPurchaser(roommates: string[]): string {
  console.log('\nWho made the purchase?');
  const index = readlineSync.keyInSelect(roommates, 'Select purchaser', { cancel: false });
  return roommates[index];
}

function promptAmount(): number {
  let amount: number;
  do {
    const input = readlineSync.question('\nEnter the amount: $');
    amount = parseFloat(input);
    if (isNaN(amount) || amount <= 0) {
      console.log('Please enter a valid positive number.');
    }
  } while (isNaN(amount) || amount <= 0);
  return amount;
}

function promptSplitType(): SplitType {
  console.log('\nHow should this be split?');
  const options = ['Equal split', 'Custom amounts'];
  const index = readlineSync.keyInSelect(options, 'Select split type', { cancel: false });
  return index === 0 ? 'equal' : 'custom';
}

function promptParticipants(roommates: string[], purchaser: string): string[] {
  const others = roommates.filter(name => name !== purchaser);
  
  if (others.length === 0) {
    return [purchaser];
  }
  
  console.log('\nWho is splitting this expense?');
  console.log(`(Purchaser: ${purchaser} is automatically included)`);
  
  const selected = readlineSync.keyInSelect(others, 'Select participants', { 
    cancel: false
  });
  
  const participants = [purchaser];
  if (selected >= 0 && selected < others.length) {
    participants.push(others[selected]);
  }
  
  return participants;
}

function promptCustomSplits(participants: string[], totalAmount: number): CustomSplit[] {
  console.log('\n--- Custom Split Setup ---');
  console.log(`Total amount: $${totalAmount.toFixed(2)}`);
  console.log('Enter the amount each person should pay:');
  
  const customSplits: CustomSplit[] = [];
  let remainingAmount = totalAmount;
  
  for (let i = 0; i < participants.length; i++) {
    const person = participants[i];
    const isLast = i === participants.length - 1;
    
    if (isLast) {
      // For the last person, use remaining amount
      console.log(`\n${person}: $${remainingAmount.toFixed(2)} (remaining amount)`);
      customSplits.push({ person, amount: remainingAmount });
    } else {
      let amount: number;
      do {
        const input = readlineSync.question(`\n${person}: $`);
        amount = parseFloat(input);
        if (isNaN(amount) || amount < 0 || amount > remainingAmount) {
          console.log(`Please enter a valid amount between $0.00 and $${remainingAmount.toFixed(2)}`);
        }
      } while (isNaN(amount) || amount < 0 || amount > remainingAmount);
      
      customSplits.push({ person, amount });
      remainingAmount -= amount;
    }
  }
  
  return customSplits;
}

function calculateBalances(transactions: Transaction[]): Map<string, number> {
  // Get all unique roommates from transactions
  const allRoommates = new Set<string>();
  transactions.forEach(transaction => {
    allRoommates.add(transaction.purchaser);
    transaction.participants.forEach(p => allRoommates.add(p));
  });

  // Map to track net balances: positive = owed to them, negative = they owe
  const balances = new Map<string, number>();
  allRoommates.forEach(name => balances.set(name, 0));

  transactions.forEach(transaction => {
    const { purchaser, amount, participants, splitType, customSplits } = transaction;

    if (splitType === 'equal') {
      const splitAmount = amount / participants.length;
      
      // Purchaser paid the full amount, so they are owed by others
      participants.forEach(participant => {
        if (participant !== purchaser) {
          balances.set(participant, balances.get(participant)! - splitAmount);
          balances.set(purchaser, balances.get(purchaser)! + splitAmount);
        }
      });
    } else if (splitType === 'custom' && customSplits) {
      // Custom split logic
      customSplits.forEach(split => {
        if (split.person !== purchaser) {
          balances.set(split.person, balances.get(split.person)! - split.amount);
          balances.set(purchaser, balances.get(purchaser)! + split.amount);
        }
      });
    }
  });

  return balances;
}

function generateReportContent(transactions: Transaction[]): string {
  let report = '';
  report += '='.repeat(80) + '\n';
  report += 'UNIVERSAL ROOMMATE LEDGER REPORT\n';
  report += `Generated: ${new Date().toLocaleString()}\n`;
  report += '='.repeat(80) + '\n\n';

  if (transactions.length === 0) {
    report += 'No transactions recorded yet.\n';
    return report;
  }

  // Display all transactions
  report += 'ALL TRANSACTIONS:\n';
  report += '-'.repeat(80) + '\n';
  transactions.forEach((transaction, index) => {
    const date = new Date(transaction.date).toLocaleDateString();
    report += `${index + 1}. ${transaction.purchaser} paid $${transaction.amount.toFixed(2)}\n`;
    report += `   Split: ${transaction.splitType} (${transaction.participants.join(', ')})\n`;
    report += `   Date: ${date}\n`;
    
    if (transaction.splitType === 'equal') {
      report += `   Per person: $${(transaction.amount / transaction.participants.length).toFixed(2)}\n\n`;
    } else if (transaction.customSplits) {
      report += `   Custom amounts:\n`;
      transaction.customSplits.forEach(split => {
        report += `     ${split.person}: $${split.amount.toFixed(2)}\n`;
      });
      report += '\n';
    }
  });

  // Calculate and display balances
  const balances = calculateBalances(transactions);
  
  report += '='.repeat(80) + '\n';
  report += 'NET BALANCES:\n';
  report += '='.repeat(80) + '\n';

  // Create debt relationships
  const debts: Array<{ from: string; to: string; amount: number }> = [];
  const allRoommates = Array.from(balances.keys());
  
  allRoommates.forEach(person => {
    const balance = balances.get(person)!;
    if (balance < 0) {
      // This person owes money
      allRoommates.forEach(creditor => {
        const creditorBalance = balances.get(creditor)!;
        if (creditorBalance > 0) {
          // Calculate how much to settle
          const settleAmount = Math.min(Math.abs(balance), creditorBalance);
          if (settleAmount > 0.01) { // Ignore tiny amounts due to floating point
            debts.push({
              from: person,
              to: creditor,
              amount: settleAmount
            });
          }
        }
      });
    }
  });

  // Display individual balances
  report += '\nINDIVIDUAL BALANCES:\n';
  report += '-'.repeat(40) + '\n';
  allRoommates.forEach(person => {
    const balance = balances.get(person)!;
    if (Math.abs(balance) < 0.01) {
      report += `${person}: Even (${balance >= 0 ? '+' : ''}$${balance.toFixed(2)})\n`;
    } else if (balance > 0) {
      report += `${person}: Owed $${balance.toFixed(2)}\n`;
    } else {
      report += `${person}: Owes $${Math.abs(balance).toFixed(2)}\n`;
    }
  });

  // Display simplified debts
  if (debts.length > 0) {
    report += '\nWHO OWES WHOM:\n';
    report += '-'.repeat(40) + '\n';
    // Simplify debts
    const simplifiedDebts = new Map<string, number>();
    debts.forEach(debt => {
      const key = `${debt.from} -> ${debt.to}`;
      simplifiedDebts.set(key, (simplifiedDebts.get(key) || 0) + debt.amount);
    });

    simplifiedDebts.forEach((amount, key) => {
      if (amount > 0.01) {
        report += `${key.replace(' -> ', ' owes ')}: $${amount.toFixed(2)}\n`;
      }
    });
  } else {
    report += '\nEveryone is settled up!\n';
  }

  report += '\n' + '='.repeat(80) + '\n';
  return report;
}

function saveAndOpenReport(transactions: Transaction[]): void {
  const reportContent = generateReportContent(transactions);
  const reportFile = 'universal-ledger-report.txt';
  
  try {
    // Save report to file
    fs.writeFileSync(reportFile, reportContent);
    
    // Open in Notepad
    exec(`notepad "${reportFile}"`, (error) => {
      if (error) {
        console.log('\nReport saved to universal-ledger-report.txt');
        console.log('Could not open automatically. Please open the file manually.');
      } else {
        console.log('\n✓ Report opened in Notepad');
      }
    });
  } catch (error) {
    console.error('Error saving report:', error);
  }
}

function displayCalculations(transactions: Transaction[]): void {
  console.log('\n' + '='.repeat(60));
  console.log('LEDGER SUMMARY');
  console.log('='.repeat(60));

  if (transactions.length === 0) {
    console.log('\nNo transactions recorded yet.');
    return;
  }

  // Display all transactions
  console.log('\nAll Transactions:');
  console.log('-'.repeat(60));
  transactions.forEach((transaction, index) => {
    console.log(`${index + 1}. ${transaction.purchaser} paid $${transaction.amount.toFixed(2)}`);
    console.log(`   Split: ${transaction.splitType} (${transaction.participants.join(', ')})`);
    console.log(`   Date: ${new Date(transaction.date).toLocaleDateString()}`);
    if (transaction.splitType === 'custom' && transaction.customSplits) {
      console.log(`   Custom amounts:`);
      transaction.customSplits.forEach(split => {
        console.log(`     ${split.person}: $${split.amount.toFixed(2)}`);
      });
    }
  });

  // Calculate and display balances
  const balances = calculateBalances(transactions);
  
  console.log('\n' + '='.repeat(60));
  console.log('NET BALANCES:');
  console.log('='.repeat(60));

  // Create debt relationships
  const debts: Array<{ from: string; to: string; amount: number }> = [];
  const allRoommates = Array.from(balances.keys());
  
  allRoommates.forEach(person => {
    const balance = balances.get(person)!;
    if (balance < 0) {
      // This person owes money
      allRoommates.forEach(creditor => {
        const creditorBalance = balances.get(creditor)!;
        if (creditorBalance > 0) {
          // Calculate how much to settle
          const settleAmount = Math.min(Math.abs(balance), creditorBalance);
          if (settleAmount > 0.01) { // Ignore tiny amounts due to floating point
            debts.push({
              from: person,
              to: creditor,
              amount: settleAmount
            });
          }
        }
      });
    }
  });

  // Display individual balances
  console.log('\nIndividual Balances:');
  allRoommates.forEach(person => {
    const balance = balances.get(person)!;
    if (Math.abs(balance) < 0.01) {
      console.log(`  ${person}: Even (${balance >= 0 ? '+' : ''}$${balance.toFixed(2)})`);
    } else if (balance > 0) {
      console.log(`  ${person}: Owed $${balance.toFixed(2)}`);
    } else {
      console.log(`  ${person}: Owes $${Math.abs(balance).toFixed(2)}`);
    }
  });

  // Display simplified debts
  if (debts.length > 0) {
    console.log('\nWho Owes Whom:');
    // Simplify debts
    const simplifiedDebts = new Map<string, number>();
    debts.forEach(debt => {
      const key = `${debt.from} -> ${debt.to}`;
      simplifiedDebts.set(key, (simplifiedDebts.get(key) || 0) + debt.amount);
    });

    simplifiedDebts.forEach((amount, key) => {
      if (amount > 0.01) {
        console.log(`  ${key.replace(' -> ', ' owes ')}: $${amount.toFixed(2)}`);
      }
    });
  } else {
    console.log('\nEveryone is settled up!');
  }

  console.log('='.repeat(60));
}

function manageTransactions(transactions: Transaction[]): void {
  console.log('\n' + '='.repeat(60));
  console.log('TRANSACTION MANAGER');
  console.log('='.repeat(60));

  if (transactions.length === 0) {
    console.log('\nNo transactions to manage.');
    return;
  }

  while (true) {
    console.log('\n--- All Transactions ---');
    transactions.forEach((transaction, index) => {
      const date = new Date(transaction.date).toLocaleDateString();
      console.log(`${index + 1}. ${transaction.purchaser} paid $${transaction.amount.toFixed(2)}`);
      console.log(`   Split: ${transaction.splitType} (${transaction.participants.join(', ')})`);
      console.log(`   Date: ${date}`);
      if (transaction.splitType === 'custom' && transaction.customSplits) {
        console.log(`   Custom amounts:`);
        transaction.customSplits.forEach(split => {
          console.log(`     ${split.person}: $${split.amount.toFixed(2)}`);
        });
      }
      console.log('');
    });

    console.log('What would you like to do?');
    const options = ['Delete a transaction', 'Back to main menu'];
    const choice = readlineSync.keyInSelect(options, 'Select option', { cancel: false });

    if (choice === 0) {
      // Delete transaction
      if (transactions.length === 0) {
        console.log('\nNo transactions to delete.');
        continue;
      }

      const transactionNumbers = transactions.map((_, index) => `${index + 1}`);
      const selectedIndex = readlineSync.keyInSelect(transactionNumbers, 'Select transaction to delete', { cancel: true });
      
      if (selectedIndex === -1) {
        console.log('\nDeletion cancelled.');
        continue;
      }

      const transaction = transactions[selectedIndex];
      const confirm = readlineSync.keyInYNStrict(`\nAre you sure you want to delete this transaction?\n${transaction.purchaser} paid $${transaction.amount.toFixed(2)} on ${new Date(transaction.date).toLocaleDateString()}`);
      
      if (confirm) {
        transactions.splice(selectedIndex, 1);
        saveTransactions(transactions);
        console.log('\n✓ Transaction deleted successfully!');
        
        if (transactions.length === 0) {
          console.log('\nAll transactions have been deleted. Returning to main menu.');
          return;
        }
      } else {
        console.log('\nDeletion cancelled.');
      }
    } else {
      // Back to main menu
      return;
    }
  }
}

function addTransaction(transactions: Transaction[], roommates: string[]): boolean {
  console.log('\n--- Add New Expense ---');
  
  const purchaser = promptPurchaser(roommates);
  const amount = promptAmount();
  const splitType = promptSplitType();
  
  let participants: string[];
  let customSplits: CustomSplit[] | undefined;
  
  if (splitType === 'equal') {
    participants = promptParticipants(roommates, purchaser);
  } else {
    participants = promptParticipants(roommates, purchaser);
    customSplits = promptCustomSplits(participants, amount);
  }

  const transaction: Transaction = {
    purchaser,
    amount,
    splitType,
    participants,
    customSplits,
    date: new Date().toISOString()
  };

  transactions.push(transaction);
  saveTransactions(transactions);
  
  console.log('\n✓ Transaction added successfully!');
  
  const addAnother = readlineSync.keyInYNStrict('\nAdd another expense?');
  return addAnother;
}

// Main Program
function main(): void {
  console.log('='.repeat(60));
  console.log('UNIVERSAL ROOMMATE LEDGER SYSTEM');
  console.log('='.repeat(60));

  const roommates = loadRoommates();
  const roommateNames = roommates.map(r => r.name);
  
  if (roommateNames.length === 0) {
    console.log('\nNo roommates configured. Please run the roommate manager first.');
    console.log('Run: npx ts-node roommate-manager.ts');
    return;
  }

  console.log(`\nCurrent roommates: ${roommateNames.join(', ')}`);
  
  const transactions = loadTransactions();
  
  // Show current status if there are existing transactions
  if (transactions.length > 0) {
    console.log('\nCurrent Ledger Status:');
    console.log('-'.repeat(40));
    displayCalculations(transactions);
    
    console.log('\nWhat would you like to do?');
    const options = ['Add new expenses', 'Manage transactions', 'View detailed report', 'Exit'];
    const choice = readlineSync.keyInSelect(options, 'Select option', { cancel: false });
    
    if (choice === 1) {
      // Manage transactions
      manageTransactions(transactions);
      return;
    } else if (choice === 2) {
      // View detailed report
      console.log('\nGenerating detailed report...');
      saveAndOpenReport(transactions);
      return;
    } else if (choice === 3) {
      // Exit
      console.log('\nGoodbye!');
      return;
    }
    // Choice 0 (Add new expenses) continues below
  }
  
  // Add new transactions
  let continueAdding = true;
  while (continueAdding) {
    continueAdding = addTransaction(transactions, roommateNames);
  }

  displayCalculations(transactions);
  
  // Generate and open report
  console.log('\nGenerating detailed report...');
  saveAndOpenReport(transactions);
}

// Run the program
main();
