import * as readlineSync from 'readline-sync';
import * as fs from 'fs';

interface Roommate {
  name: string;
  email: string;
  phone: string;
}

interface RoommateConfig {
  roommates: Roommate[];
}

const CONFIG_FILE = 'roommates.json';

function loadRoommates(): Roommate[] {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const data = fs.readFileSync(CONFIG_FILE, 'utf-8');
      const config: RoommateConfig = JSON.parse(data);
      return config.roommates;
    }
  } catch (error) {
    console.log('Error loading roommate config, starting with default roommates.');
  }
  
  // Default roommates
  return [
    { name: 'Nick', email: '', phone: '' },
    { name: 'Will', email: '', phone: '' },
    { name: 'Latherial', email: '', phone: '' }
  ];
}

function saveRoommates(roommates: Roommate[]): void {
  try {
    const config: RoommateConfig = { roommates };
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
  } catch (error) {
    console.error('Error saving roommate config:', error);
  }
}

function displayRoommates(roommates: Roommate[]): void {
  console.log('\n' + '='.repeat(50));
  console.log('CURRENT ROOMMATES');
  console.log('='.repeat(50));
  
  if (roommates.length === 0) {
    console.log('No roommates configured yet.');
    return;
  }
  
  roommates.forEach((roommate, index) => {
    console.log(`${index + 1}. ${roommate.name}`);
    if (roommate.email) console.log(`   Email: ${roommate.email}`);
    if (roommate.phone) console.log(`   Phone: ${roommate.phone}`);
    console.log('');
  });
}

function addRoommate(roommates: Roommate[]): void {
  console.log('\n--- Add New Roommate ---');
  
  const name = readlineSync.question('Enter roommate name: ').trim();
  if (!name) {
    console.log('Name cannot be empty.');
    return;
  }
  
  if (roommates.some(r => r.name.toLowerCase() === name.toLowerCase())) {
    console.log('Roommate with this name already exists.');
    return;
  }
  
  const email = readlineSync.question('Enter email (optional): ').trim();
  const phone = readlineSync.question('Enter phone (optional): ').trim();
  
  roommates.push({ name, email, phone });
  saveRoommates(roommates);
  console.log(`\n✓ Added ${name} to roommates.`);
}

function editRoommate(roommates: Roommate[]): void {
  if (roommates.length === 0) {
    console.log('No roommates to edit.');
    return;
  }
  
  console.log('\n--- Edit Roommate ---');
  const names = roommates.map(r => r.name);
  const index = readlineSync.keyInSelect(names, 'Select roommate to edit', { cancel: false });
  
  const roommate = roommates[index];
  console.log(`\nEditing ${roommate.name}:`);
  console.log(`Current email: ${roommate.email || 'Not set'}`);
  console.log(`Current phone: ${roommate.phone || 'Not set'}`);
  
  const newEmail = readlineSync.question('Enter new email (or press Enter to keep current): ').trim();
  const newPhone = readlineSync.question('Enter new phone (or press Enter to keep current): ').trim();
  
  if (newEmail) roommate.email = newEmail;
  if (newPhone) roommate.phone = newPhone;
  
  saveRoommates(roommates);
  console.log(`\n✓ Updated ${roommate.name}.`);
}

function removeRoommate(roommates: Roommate[]): void {
  if (roommates.length === 0) {
    console.log('No roommates to remove.');
    return;
  }
  
  if (roommates.length === 1) {
    console.log('Cannot remove the last roommate.');
    return;
  }
  
  console.log('\n--- Remove Roommate ---');
  const names = roommates.map(r => r.name);
  const index = readlineSync.keyInSelect(names, 'Select roommate to remove', { cancel: false });
  
  const roommate = roommates[index];
  const confirm = readlineSync.keyInYNStrict(`Are you sure you want to remove ${roommate.name}?`);
  
  if (confirm) {
    roommates.splice(index, 1);
    saveRoommates(roommates);
    console.log(`\n✓ Removed ${roommate.name}.`);
  } else {
    console.log('Removal cancelled.');
  }
}

function main(): void {
  console.log('='.repeat(50));
  console.log('ROOMMATE MANAGER');
  console.log('='.repeat(50));
  
  let roommates = loadRoommates();
  
  while (true) {
    displayRoommates(roommates);
    
    console.log('\nWhat would you like to do?');
    const options = ['Add roommate', 'Edit roommate', 'Remove roommate', 'Exit'];
    const choice = readlineSync.keyInSelect(options, 'Select option', { cancel: false });
    
    switch (choice) {
      case 0:
        addRoommate(roommates);
        break;
      case 1:
        editRoommate(roommates);
        break;
      case 2:
        removeRoommate(roommates);
        break;
      case 3:
        console.log('\nGoodbye!');
        return;
    }
  }
}

// Run if this file is executed directly
if (require.main === module) {
  main();
}

// Export functions for use in other files
export { loadRoommates, saveRoommates, Roommate, RoommateConfig };
