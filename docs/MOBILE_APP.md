# INSTOX mobile app (Flutter)

The phone app for members. It uses the live INSTOX API. There is no mock data and no placeholder screen:
every list, level, contract and alert comes from the server.

## What it does

- **Sign in** with a mobile number and a 6-digit code, or with the sandbox demo accounts.
- **Home**: open ideas, unread alerts, auto-tracking win rate, index quotes, Pulse signals, latest research.
- **Pulse**: rule-based scanner on closed daily candles with BUY / SELL / SIDEWAYS / No setup counts, filters and
  expandable rule evidence (EMA 20/50, RSI 14, CPR).
- **Research**: open and closed ideas, search, plan filter (Free / Premium), full contract line on each card.
- **Idea detail**: exact contract ID, venue, expiry, strike and CE/PE, lot size, quote unit, entry, stop,
  targets, "Contract price / premium" basis, tracking mode, publisher, record of events, and one-tap alerts.
- **Theme**: light theme with white cards and one green accent.
- **Premium lock**: a Free account never receives premium levels. The server removes them, so the app shows a
  locked card and a link to the plans.
- **Alerts**: a feed of new ideas, target hits, stop hits and price alerts, plus your own price alerts with
  on/off and delete.
- **Account**: plan and renewal date, notification types, quiet hours, legal pages, sign out.

## Notifications without a push service

There is no FCM or APNs project, so the app polls instead:

- every 15 minutes in the background through Android WorkManager;
- every minute while the app is open.

New items raise a local notification. Types (ideas, targets, stops, price alerts) and quiet hours are set on the
Account screen. This costs nothing and needs no API key. A real push service can be added later; the feed is
already server-side, so only the delivery layer would change.

### App devices and push readiness

After sign-in the app calls `POST /api/v1/devices` with an install ID, the platform and the app version. The install
ID stays in the phone storage, so one phone makes one row. Sign out removes the row. A user can have up to ten
devices.

The Owner sees these rows in **Admin → Integrations → Devices & app push**. The same tab lists the four steps
needed before real push can run, and says which steps are done:

1. A push provider key saved under Provider keys with “Used for” set to Push notifications.
2. At least one device with a push token. This build sends no token, so the step stays open until a Firebase project
   and `google-services.json` are added to the Android build.
3. The push feature flag on in Admin → Settings.
4. A server send job. This is not built yet; a scheduled worker must call the push provider when an idea or an alert
   fires.

Staff without the Owner role get `403` from `GET /api/v1/admin/devices`, and the page shows a restricted notice.

## API keys

Provider keys are **not** in the app and never reach the phone. The Owner Admin adds them in
**Admin → Integrations** on the web console. The server seals each key with AES-256-GCM and shows only the last
four characters. The app reads market data through the server.

## Run it

```bash
cd mobile
flutter pub get
flutter run                     # phone or emulator
```

The API base defaults to `https://instox-7sqv9m.freebuff.site`. Override it for staging:

```bash
flutter run --dart-define=INSTOX_API=https://your-host
```

## Build

```bash
flutter build apk --release --dart-define=INSTOX_API=https://instox-7sqv9m.freebuff.site
flutter build appbundle --release        # Play Store
```

The release APK from this environment is signed with the Flutter debug key. For the Play Store, add your own
keystore in `android/app/build.gradle.kts` and keep it out of version control.

## Checks

```bash
flutter analyze
flutter test
```

`flutter analyze` reports no errors. The tests cover level formatting, the premium lock and the empty state.

## Limits

- Market data is the server's fixture engine. The app labels it as fixture and never as live.
- The web build is for a quick look only: the session cookie is cross-origin there, so use the Android or iOS
  build for real use.
- iOS background refresh needs the WorkManager iOS setup (BGTaskScheduler) before it runs in the background.
  Notifications work while the app is open.
