# Roomate_Ledger_System
A basic ledger system I designed to allow me and my roommates to keep track of expenses. 

The way the ledger system works:

There are 3 main files you need to know about. roommate-manager.bat, univeral-ledger.bat, and reset-to-default.bat

In order of running: 
Run the roommate-manager.bat file first as it sets up all of the roommate list first, allowing the later file to work properly. On a fresh install, there are two roommates hardcoded as roommate1 and roommate2, you can add/remove/edit as you wish.

Next, run the univeral-ledger.bat file to actually run the ledger. It will walk you through how to create a transaction and upload it to another file to save the data. to see the full ledger, either view the ledger from the beginning, or at any point after a transaction is completed.

If needed, there is a reset script that will reset any data you entered to the default state as you freshly installed it, there is no need to run this unless you want a fresh start.

That's it! You can realistically use this for any number of reasons you need a ledger system, although for larger scale applications the data storage format is not ideal. Otherwise for any small scale applications it will work perfectly. 