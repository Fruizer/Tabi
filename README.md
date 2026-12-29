# Tabi

Tabi is a personal Android allowance tracker. Today shows your remaining allowance and how much is free to spend after setting aside pamasahe.

## Preview on your Android phone

1. Install [Expo Go](https://expo.dev/go) on your phone and connect it to the same Wi-Fi as your computer.
2. In this folder, run `npm ci` the first time, then `npm start`.
3. Open Expo Go, tap **Scan QR code**, and scan the code in the terminal. Keep the terminal running while you preview.

**Today** shows what you can spend, a **Log an expense** button, and up to three recent entries. **Plan** has allowance and school fare settings. **History** shows the activity for each allowance period.

Use **Kaya pa ba?** on Today to enter a price and preview the balance and fare coverage after buying it. Use **Balance check** to compare your actual money with Tabi’s recorded balance. You can log a missing expense or save the difference as a separate balance correction.

In **Plan**, use **Start new allowance** when your next baon arrives. You can carry a positive balance into the new period and view old periods in **History**. **Add baon** records extra money in the current period. **Edit starting allowance** corrects the original starting baon.

Tap an expense on Today or in **History** to change its amount or date, or to delete it. When you change the date, Tabi files the expense under the allowance period for that day and updates any carryover from the affected periods.

On **Today**, tap **Log an expense**, choose a category, and confirm the amount. Use **Set usual amounts** in that same form to save prices for lunch, pamasahe, snacks, printing, load, ambagan, and other expenses. Tabi fills in the saved price when you pick a category, and you can change it before logging. Tap **Undo** in the confirmation to remove the expense you just added and restore the affected totals.

In **Plan**, under **Pamasahe**, tap **Set school days and fare** and enter your usual total fare per onsite day, including your trip home. Set different fares for selected days if needed. Today reserves fare for the remaining school days. If plans change on a school day, use **No campus today** to release the unused fare or keep it as a buffer.

Each logged ride lowers your balance. It also uses up to the amount still reserved for that day. For example, logging an ₱80 ride against ₱80 of reserved fare lowers both by ₱80, so your free-to-spend amount stays the same. Any extra fare, or fare on an unscheduled day, comes out of what’s free to spend.

Expo Go needs a connection to your computer to load the preview. Once Tabi is open, logging and saving work offline. Close and reopen the project while the server is reachable again to see your saved records. The Expo Go preview has its own SQLite database.

## Make it your own

- `App.tsx` coordinates the screens and amount dialogs. `src/TodayView.tsx`, `src/PlanView.tsx`, and `src/AllowanceHistory.tsx` define the three tabs.
- `src/ledger.ts` saves allowance periods, expenses, extra baon, and the repeating school schedule with Expo SQLite. Amounts are stored as whole centavos.

## Original standalone Android build

The original Android build runs independently on Android 8.0 or later and has its own saved entries. With JDK 17 and Android SDK 35, run `.\gradlew.bat assembleDebug` to build it. Gradle writes the APK to `app/build/outputs/apk/debug/app-debug.apk`.
