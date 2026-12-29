# Tabi

Tabi is a personal Android allowance tracker. Today shows your remaining allowance and how much is free to spend after setting aside pamasahe.

## Preview on your Android phone

1. Install [Expo Go](https://expo.dev/go) on your phone and connect it to the same Wi-Fi as your computer.
2. In this folder, run `npm ci` the first time, then `npm start`.
3. Open Expo Go, tap **Scan QR code**, and scan the code in the terminal. Keep the terminal running while you preview.

Tap **Set allowance**, then **Log lunch** or **Log pamasahe** when you pay. Today shows the five most recent entries in the current allowance period.

Use **Start new allowance** when your next baon arrives. You can carry a positive balance into the new period, and you can open **History** to see the old period's spending and extra baon. **Add baon** records extra money in the current period and increases your balance. **Edit allowance** corrects the original starting baon.

Under **Quick add**, tap **Set amounts** to save your usual lunch and pamasahe amounts. Tap an amount on Today to log it, or tap **Other amount** to enter a different price. Tap **Undo** in the confirmation to remove the expense you just added and restore the affected totals.

Under **Pamasahe reserve**, tap **Set school days** and enter your usual total fare per onsite day, including your trip home. Your schedule repeats each week. Today reserves fare for the rest of the week based on those school days.

Each logged ride lowers your balance. It also uses up to the amount still reserved for that day. For example, logging an ₱80 ride against ₱80 of reserved fare lowers both by ₱80, so your free-to-spend amount stays the same. Any extra fare, or fare on an unscheduled day, comes out of what’s free to spend.

Expo Go needs a connection to your computer to load the preview. Once Tabi is open, logging and saving work offline. Close and reopen the project while the server is reachable again to see your saved records. The Expo Go preview has its own SQLite database.

## Make it your own

- `App.tsx` defines the Today screen, the amount dialogs, and the colors.
- `src/ledger.ts` saves allowance periods, expenses, extra baon, and the repeating school schedule with Expo SQLite. Amounts are stored as whole centavos.

## Original standalone Android build

The original Android build runs independently on Android 8.0 or later and has its own saved entries. With JDK 17 and Android SDK 35, run `.\gradlew.bat assembleDebug` to build it. Gradle writes the APK to `app/build/outputs/apk/debug/app-debug.apk`.
