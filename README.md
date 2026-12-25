# Test Sync

A bare **React Native CLI (Android-first) + Kotlin + Firebase** app for coordinating **14-day closed beta tests** (such as Google Play's 12+ testers for 14 days requirement).

## Key Design Decisions
- **Multi-developer & consent-based:** Any developer can create a campaign and share a 6-character invite code. Testers explicitly consent before joining and can leave anytime (immediately notifying the admin).
- **Medium-strict daily state machine:**
  `PENDING` → `TRIGGERED` (first phone unlock or daily deadline) → manual 1-time **Skip once (5 min)** (`SNOOZED`) → `STRICT_LOCK` (blocks non-essential apps) → `COMPLETED`.
- **Call-safe & Settings-safe:** Never uses `AccessibilityService` or `QUERY_ALL_PACKAGES`. Dynamically whitelists default Dialer, `InCallUI`, emergency calls, default SMS, Contacts, Home Launcher, Test Sync, the target test app, and Android Settings. Automatically hides the overlay on incoming/active calls (`CallStateMonitor`).
- **Offline-first Kotlin enforcement:** Rule state and snooze expiry live in `RuleStore` (`SharedPreferences`) and run inside `BlockerService` (native `WindowManager` overlay), so enforcement works even when the React Native JS engine is closed or after a reboot.
- **Firebase backend:** Email/password Auth, real-time Firestore 14-day tester matrix, permission-revoked / left alerts, daily feedback (`OK` / `BUG` / `IDEA`), and Play Console Production questionnaire report export.

## Structure
- `native/android/com/testsync/` — Android Kotlin native engine + `TestSyncModule` bridge
- `native/android/AndroidManifest.snippet.xml` — Required permissions, service & receiver entries
- `src/` — Complete React Native TypeScript app (Auth, Tester, Admin, Permissions Wizard)
- `firebase/firestore.rules` — Firestore security rules
- `SETUP.md` — Step-by-step instructions to attach into a fresh bare React Native CLI project
