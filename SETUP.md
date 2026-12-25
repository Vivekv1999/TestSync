# Test Sync — Bare React Native CLI Setup Guide

This workspace contains the complete **React Native TypeScript source (`src/`)**, **Android Kotlin blocker & usage-tracking engine (`native/android/`)**, and **Firebase rules (`firebase/firestore.rules`)**.

> **Important (Windows):** Initialize the React Native CLI host project in a folder **without spaces**, e.g. `D:\v_v\apps\TestSync`. Spaces in Windows paths frequently break Gradle / Android native builds.

---

## 1. Initialize a Fresh Bare React Native Project

Run in PowerShell:

```powershell
cd D:\v_v\apps
npx @react-native-community/cli@latest init TestSync --package-name com.testsync
cd D:\v_v\apps\TestSync
```

## 2. Install Dependencies

```powershell
npm install @react-native-firebase/app @react-native-firebase/auth @react-native-firebase/firestore @react-native-firebase/messaging @react-native-async-storage/async-storage
```

## 3. Copy Built Source Files Into the Project

Copy from `D:\v_v\apps\Test Sync`:

1. **JS/TS app:** Copy `src\` → `D:\v_v\apps\TestSync\src\`
2. **Entry point:** In `D:\v_v\apps\TestSync\index.js`, point to `./src/App`:
   ```js
   import {AppRegistry} from 'react-native';
   import App from './src/App';
   import {name as appName} from './app.json';

   AppRegistry.registerComponent(appName, () => App);
   ```
3. **Kotlin native engine:** Copy all `.kt` files from
   `native\android\com\testsync\` →
   `D:\v_v\apps\TestSync\android\app\src\main\java\com\testsync\`

## 4. Register `TestSyncPackage` in `MainApplication.kt`

In `android\app\src\main\java\com\testsync\MainApplication.kt`, add `add(TestSyncPackage())` inside `getPackages()`:

```kotlin
override fun getPackages(): List<ReactPackage> =
    PackageList(this).packages.apply {
        add(TestSyncPackage())
    }
```

## 5. Merge `AndroidManifest.xml`

Open `native\android\AndroidManifest.snippet.xml` and merge:
- The `<uses-permission ... />` tags (ensure `xmlns:tools="http://schemas.android.com/tools"` is on `<manifest>`)
- The `<queries>` block
- The `<service android:name="com.testsync.BlockerService" ... />` entry
- The `<receiver android:name="com.testsync.UnlockAndAlarmReceiver" ... />` entry

> Note: Neither `AccessibilityService` nor `QUERY_ALL_PACKAGES` is used.

## 6. Connect Firebase

1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication → Email/Password**.
3. Create **Firestore Database** and paste the rules from `firebase\firestore.rules`.
4. Add an **Android app** with package name `com.testsync`, download `google-services.json`, and place it at:
   `D:\v_v\apps\TestSync\android\app\google-services.json`
5. Add the Google Services Gradle plugin:
   - In `android\build.gradle` → `dependencies`:
     ```gradle
     classpath("com.google.gms:google-services:4.4.2")
     ```
   - At the bottom of `android\app\build.gradle`:
     ```gradle
     apply plugin: "com.google.gms.google-services"
     ```

## 7. Run on a Real Android Phone

Usage stats, overlays, call detection, and alarms **must be tested on a real Android device** (not just an emulator).

```powershell
cd D:\v_v\apps\TestSync
npx react-native run-android
```

## 8. Quick Smoke Test Checklist

1. Sign up as **Admin** → create a campaign using any test app package name (e.g. a second app installed on your phone), set **1 min/day**.
2. Sign in (same or second phone) → **Setup tab** → enable **Usage Access**, **Display Over Other Apps**, **Notifications**, **Call-Safe Mode**, and **Unrestricted Battery**.
3. **Tester tab** → join using the 6-character invite code and accept consent.
4. Tap **Test Overlay Gate Now (Preview)**:
   - Open Chrome/YouTube → overlay appears with **Open App**, **Skip once (5 min)**, **Phone**, **Messages**, **Test Sync**.
   - Tap **Skip once (5 min)** → overlay hides and 5-minute countdown starts; skip button disappears for today.
   - Wait 5 minutes → opening Chrome/YouTube triggers **STRICT LOCK**.
   - Call the phone (or tap **Phone**) → overlay hides immediately and never blocks calls.
   - Open **Settings** → remains allowed; if you revoke Usage Access or Overlay, Admin dashboard flags **PERM OFF**.
   - Use the target app for 1 minute → gate unlocks automatically, marks **✓ DONE TODAY**, and syncs to the Admin 14-day matrix.

## 9. Optional Hardening Notes Before Public Release

- Add `src/screens/OemGuide.tsx` with brand-specific battery-saver steps for Xiaomi/HyperOS, Oppo/ColorOS, Vivo/Funtouch, OnePlus, and Samsung.
- Add Cloud Functions (optional) to send FCM push notifications to the Admin when a tester's `membershipStatus` changes to `'LEFT'` or `permissionRevoked` becomes `true`.
- Keep target `compileSdkVersion` 34/35 and verify `foregroundServiceType="specialUse"` declaration in Play Console if publishing on Google Play.
