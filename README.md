# Tabi

Tabi is a personal Android allowance tracker. The first build has one screen for setting your starting allowance, logging lunch, and seeing how much you have left.

## Preview on your Android phone

1. Install [Expo Go](https://expo.dev/go) on your phone and connect it to the same Wi-Fi as your computer.
2. In this folder, run `npm ci` the first time, then `npm start`.
3. Open Expo Go, tap **Scan QR code**, and scan the code in the terminal. Keep the terminal running while you preview.

Tap **Set allowance**, then **Log lunch**. **Edit allowance** changes the starting amount and keeps your lunch entries. The balance uses every recorded lunch. Today shows the five most recent entries.

Expo Go needs a connection to your computer to load the preview. Once Tabi is open, logging and saving work offline. Close and reopen the project while the server is reachable again to see your saved records. The Expo Go preview has its own SQLite database.

## Make it your own

- `App.tsx` defines the Today screen, the amount dialogs, and the colors.
- `src/ledger.ts` saves and reads the allowance and lunches with Expo SQLite. Amounts are stored as whole centavos.

## Original standalone Android build

The original Android build runs independently on Android 8.0 or later and has its own saved entries. With JDK 17 and Android SDK 35, run `.\gradlew.bat assembleDebug` to build it. Gradle writes the APK to `app/build/outputs/apk/debug/app-debug.apk`.
