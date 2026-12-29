# Tabi

*Tabi muna ang pamasahe.*

Tabi is an offline Android allowance planner for Filipino students. Log what you spend, set aside money for school and ipon, and see what’s free to spend until your next baon.

## Try it on Android

Install Node.js and npm, then run these commands.

```sh
git clone https://github.com/Fruizer/Tabi.git
cd Tabi
npm ci
npm start
```

Install [Expo Go](https://expo.dev/go) on your phone. Connect the phone and computer to the same Wi-Fi, then scan the terminal QR code in Expo Go. Keep the terminal running while you preview.

## Using Tabi

| Screen | What you can do |
| --- | --- |
| **Today** | See what’s free to spend and your daily pace. Log an expense, add baon, check your balance, preview a purchase, change today’s campus plan, or open your weekly recap. |
| **Plan** | Manage allowance periods, school schedules and fares, upcoming school changes, reserves and ipon goals, and Cash and GCash. |
| **History** | Review current and past allowance periods, see a weekly recap, and filter activity by category or date. |
| **Settings** | Choose a theme and appearance, manage custom spending categories, and save or restore backups. |

### Set up your allowance

On a fresh install, Today guides you through setting your allowance and school days. You can skip the guide and configure them later.

1. Tap **Set allowance** and enter your starting baon. Starting baon goes into your Cash pocket.
2. In **Plan → Pamasahe**, pick your usual school days and set the total fare for each day, including the trip home. The schedule repeats weekly.
3. Tap **Set your next baon date** on Today, or open **Next baon date** under **Plan → Allowance**. Today divides your free-to-spend amount across the calendar days before that date.

When you get extra money, tap **Add baon** on Today. When a new allowance arrives, go to **Plan → Start new allowance** and choose whether to carry over a positive balance. The closed period appears in History.

### Spend and plan

- **Log an expense** opens the category, pocket, and amount together. Save usual prices in the same form to prefill them next time. Each log offers **Undo**.
- **Kaya pa ba?** previews your balance and fare coverage after a possible purchase.
- **Balance check** compares the money you actually have with Tabi’s recorded balance. Log a missing expense or save a separate balance correction.
- **No campus today** appears on Today when you have school scheduled. It releases unused fare for the day or keeps it as a buffer. **One-time school changes** in Plan lets you schedule an online class, cancellation, or extra campus day in advance.
- **Reserves and Ipon** earmarks money for an upcoming cost or a savings goal. **Cash and GCash** shows where your money is and records transfers between pockets.

For example, ₱870 in your allowance with ₱320 reserved for fare and ₱100 set aside for ipon leaves **₱450 free to spend**. Logging an ₱80 ride already covered by the fare reserve lowers both the balance and the reserve by ₱80, so ₱450 stays free to spend.

### Review and back up

Tap a spending entry on Today or in History to edit its amount, date, or pocket, or to delete it. Backdating moves the expense to its allowance period and updates any affected carryover. **Weekly recap** shows spending by category, planned vs. paid fare, carryover, and no-spend check-ins. Planned fare uses your current timetable and saved exceptions.

To move your data to another phone, open **Settings → Backup and restore** and export a JSON backup to a folder. On the other phone, choose that file and review its date and expense count. Confirming a restore replaces that phone’s Tabi records.

## Project notes

The active app uses Expo, React Native, TypeScript, and SQLite. Records live on the device, and money is stored as whole centavos. Expo Go connects to the preview server to load the app. Once open, you can log expenses and save changes offline.

- `App.tsx` coordinates the tabs and expense forms.
- `src/ledger.ts` handles transactions, allowance periods, and data migrations.
- `src/PlannerTools.tsx`, `src/WeeklyRecap.tsx`, and `src/backup.ts` handle planning tools, reports, and backup files.
- Run `npm run typecheck` to check TypeScript.

The original standalone Android prototype lives in `app/` and has a separate ledger. With JDK 17 and Android SDK 35, `.\gradlew.bat assembleDebug` builds that prototype to `app/build/outputs/apk/debug/app-debug.apk`.
