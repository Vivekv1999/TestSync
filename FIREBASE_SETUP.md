# Firebase Setup Guide — Test Sync

Step-by-step guide to connect **Firebase** (Auth, Firestore, Cloud Messaging) to **Test Sync** (`D:\v_v\apps\Test Sync`).

---

## Step 1: Create a Firebase Project

1. Open [https://console.firebase.google.com/](https://console.firebase.google.com/) and sign in with your Google account.
2. Click **Create a project** (or **Add project**).
3. Enter a project name, e.g. **`Test Sync`**.
4. Google Analytics is optional (you can leave it off or turn it on).
5. Click **Create project** → wait for it to finish → click **Continue**.

---

## Step 2: Register the Android App

1. On your Firebase Project Overview page, click the **Android icon** (`</>` is web, choose the green Android robot).
2. Fill in:
   * **Android package name:** **`com.testsync`** *(must match `applicationId` in `android\app\build.gradle` exactly!)*
   * **App nickname (optional):** `Test Sync Android`
   * **Debug signing certificate SHA-1 (optional):** Skip for now (only needed later if you add Google Sign-In or Phone OTP Auth).
3. Click **Register app**.

---

## Step 3: Put Firebase Values in `.env` (Auto-Generate `google-services.json`)

Instead of committing raw credentials in `android\app\google-services.json`, this project keeps values in **`.env`** (gitignored) and generates `android\app\google-services.json` automatically before building (also gitignored).

1. Click **Download google-services.json** in Firebase Console (save it anywhere temporary, e.g. `Downloads`).
2. Run this helper to print the exact `.env` lines from that file:
   ```powershell
   cd "D:\v_v\apps\Test Sync"
   node scripts/generate-google-services.js --from-json "$HOME\Downloads\google-services.json"
   ```
3. Copy `.env.example` to `.env` and paste those printed values into `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
4. Generate `android\app\google-services.json` from `.env`:
   ```powershell
   npm run firebase:generate
   ```
   *(Running `npm run android` also runs this automatically via `preandroid`!)*
5. You can now delete the temporary copy from `Downloads`.
6. Click **Next** → **Continue to console** in the Firebase wizard.

> **Security note:** `.env` and `android\app\google-services.json` are both in `.gitignore`, so they won't be pushed to Git. Remember that Android still compiles the Firebase app config into the APK, so real data protection comes from **Firebase Auth + `firebase\firestore.rules`**.

---

## Step 4: Add the Google Services Plugin to Gradle

*(Or tell the assistant "google-services.json is placed" and it will apply these two edits for you.)*

### 4a. `android\build.gradle`
Inside `buildscript { dependencies { ... } }`, add:
```gradle
classpath("com.google.gms:google-services:4.4.2")
```

### 4b. `android\app\build.gradle`
At the very **bottom** of the file, add:
```gradle
apply plugin: "com.google.gms.google-services"
```

---

## Step 5: Enable Email/Password Authentication

1. In the left sidebar, go to **Build → Authentication**.
2. Click **Get started**.
3. Open the **Sign-in method** tab.
4. Click **Email/Password**.
5. Toggle **Enable** ON → click **Save**.

---

## Step 6: Create Firestore Database & Apply Security Rules

1. In the left sidebar, go to **Build → Firestore Database**.
2. Click **Create database**.
3. Choose a database location close to your users (for example, `asia-south1 (Mumbai)` for India).
4. Select **Start in production mode** → click **Create**.
5. Open the **Rules** tab at the top of Firestore.
6. Replace the existing rules with the full contents of:
   ```text
   D:\v_v\apps\Test Sync\firebase\firestore.rules
   ```
7. Click **Publish**.

### Collections Created Automatically by the App
You don't need to create these manually — the app creates them as you sign up and create campaigns:
* `users/{uid}` — user profile & FCM token
* `users/{uid}/memberships/{campaignId}` — campaigns the tester joined
* `campaigns/{campaignId}` — app package, invite code, daily minutes, deadline time, 14-day dates
* `campaigns/{campaignId}/testers/{uid}` — live streak, today's state, 14-day `dailyLogs`, `permissionRevoked`, `membershipStatus`
* `campaigns/{campaignId}/feedback/{feedbackId}` — daily `OK` / `BUG` / `IDEA` notes

---

## Step 7: Cloud Messaging (FCM)

* No extra setup is needed right now to generate FCM tokens—`google-services.json` already enables it for Android.
* The app calls `messaging().getToken()` on login and saves it on `users/{uid}.fcmToken`.
* *(Later, you can add a Firebase Cloud Function to send push alerts to the Admin when a tester leaves or disables permissions.)*

---

## Step 8: (Optional) iOS Setup — Dashboard Only

If you later run Test Sync on a Mac/Xcode for **Admin / Feedback** use:
1. In Firebase **Project Settings → Add app → iOS**.
2. Enter your iOS bundle ID from Xcode.
3. Download **`GoogleService-Info.plist`** and add it to `ios\TestSync\` via Xcode.
4. Run `cd ios && pod install`.

> Reminder: Automatic app tracking and blocking only run on **Android**; iOS uses the dashboard/feedback side only.

---

## Step 9: Build & Test Connection

1. Connect a real Android phone (USB Debugging ON).
2. Run in PowerShell:
   ```powershell
   cd "D:\v_v\apps\Test Sync"
   npx react-native run-android
   ```
3. In the app:
   * Sign up with an email & password.
   * Check **Firebase Console → Authentication → Users** — your new user should appear.
   * Check **Firebase Console → Firestore Database → Data** — `users/{your-uid}` should appear.
   * Open the **Admin** tab → create a campaign → `campaigns/{id}` should appear.

---

## Quick Troubleshooting

| Error | Fix |
| :--- | :--- |
| `File google-services.json is missing` | Verify the file is at `android\app\google-services.json` (not inside `android\`). |
| `No matching client found for package name 'com.testsync'` | The Android app registered in Firebase must use package name `com.testsync`. Re-download `google-services.json`. |
| `auth/operation-not-allowed` | Enable **Email/Password** in Firebase Console → Authentication → Sign-in method. |
| `firestore/permission-denied` | Paste the exact rules from `firebase\firestore.rules` into Firestore → Rules and click **Publish**. |
| `Gradle build fails after adding google-services` | Clean cache: `cd android; .\gradlew clean; cd ..` then run `npx react-native run-android` again. |
