@echo off
echo ========================================
echo   ROOMMATE LEDGER - RESET TO DEFAULT
echo ========================================
echo.
echo This will delete ALL data and reset to default state:
echo - All transactions will be deleted
echo - All reports will be deleted  
echo - Roommates will reset to Roommate1, Roommate2
echo.
pause
echo.
echo Deleting transaction data...
if exist "universal-ledger-data.json" del "universal-ledger-data.json"
if exist "ledger-data.json" del "ledger-data.json"
echo ✓ Transaction data deleted
echo.
echo Deleting reports...
if exist "universal-ledger-report.txt" del "universal-ledger-report.txt"
if exist "ledger-report.txt" del "ledger-report.txt"
echo ✓ Reports deleted
echo.
echo Resetting roommates to default...
echo {"roommates":[{"name":"Roommate1","email":"","phone":""},{"name":"Roommate2","email":"","phone":""}]} > roommates.json
echo ✓ Roommates reset to default
echo.
echo ========================================
echo   RESET COMPLETE!
echo ========================================
echo Your ledger system is now back to default state.
echo You can start fresh with Roommate1 and Roommate2.
echo.
pause
