# Build & Release Guide — Test Sync

Complete reference for versioning, signing, and building **Test Sync** (`com.testsync`) for Android.

---

## 1. Prerequisites

- **Node.js:** `>= 22.11.0` (see `package.json`)
- **Dependencies installed:**
  ```powershell
  npm install
  ```
- **Firebase config generated:** Make sure `.env` is configured (see `FIREBASE_SETUP.md`), then generate `android\app\google-services.json`:
  ```powershell
  npm run firebase:generate
  ```
  > Note: `npm run android` runs `firebase:generate` automatically via `preandroid`, but running `gradlew.bat` directly does not—always run `npm run firebase:generate` first if `.env` changed or `google-services.json` is missing.

---

## 2. How to Change App Version

Before every new build or Play Store upload, update the version in **`android\app\build.gradle`** inside `android { defaultConfig { ... } }`:

```gradle
defaultConfig {
    applicationId "com.testsync"
    minSdkVersion rootProject.ext.minSdkVersion
    targetSdkVersion rootProject.ext.targetSdkVersion
    versionCode 1        // Increment by +1 for every upload (1 -> 2 -> 3...)
    versionName "1.0"    // User-facing version ("1.0" -> "1.0.1" -> "1.1.0")
}
```

- **`versionCode`** (integer): Google Play **requires** this to be strictly higher than the previous upload.
- **`versionName`** (string): Version shown to users on the Play Store and in Android App Info.
- *(Optional)* Keep `"version"` in **`package.json`** in sync with `versionName`.

---

## 3. Release Signing Keystore (Required for Play Store)

Currently, `android\app\build.gradle` uses `signingConfigs.debug` for `release` builds. Before uploading to Google Play Console, set up your own release keystore:

1. **Generate a keystore** (run once, keep the `.keystore` file & passwords safe—never commit them to Git):
   ```powershell
   keytool -genkeypair -v -storetype PKCS12 -keystore testsync-release.keystore -alias testsync-key -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Move `testsync-release.keystore` into `android\app\`.
3. In **`android\app\build.gradle`**, add a `release` block under `signingConfigs` and point `buildTypes.release` to it:
   ```gradle
   signingConfigs {
       debug {
           storeFile file('debug.keystore')
           storePassword 'android'
           keyAlias 'androiddebugkey'
           keyPassword 'android'
       }
       release {
           storeFile file('testsync-release.keystore')
           storePassword 'YOUR_STORE_PASSWORD'
           keyAlias 'testsync-key'
           keyPassword 'YOUR_KEY_PASSWORD'
       }
   }
   buildTypes {
       ...
       release {
           signingConfig signingConfigs.release
           minifyEnabled enableProguardInReleaseBuilds
           proguardFiles getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro"
       }
   }
   ```

---

## 4. Build Commands & Output Files

Run all commands from the project root (`D:\v_v\apps\Test Sync`).

### A. Install & Run Debug on Connected Phone (USB Debugging ON)
```powershell
npm run android
```

### B. Build Single Debug APK (for USB testing with Metro)
```powershell
npm run firebase:generate; .\android\gradlew.bat -p android assembleDebug
```
- **Output file:** `android\app\build\outputs\apk\debug\app-debug.apk`
- **Important:** Debug APKs do **not** include the JS bundle inside the APK—they load JS from Metro (`localhost:8081`). If you install `app-debug.apk` without Metro running, you will get **"Unable to load script"**. To use a Debug APK on a USB-connected phone, run `adb reverse tcp:8081 tcp:8081` and `npm start`. To share an APK that works standalone without a PC, use **Release APK (`assembleRelease`)** below.

### C. Build Single Release APK (standalone release APK)
```powershell
npm run firebase:generate; .\android\gradlew.bat -p android assembleRelease
```
- **Output file:** `android\app\build\outputs\apk\release\app-release.apk`

### D. Build Release AAB (for Google Play Console upload)
```powershell
npm run firebase:generate; .\android\gradlew.bat -p android bundleRelease
```
- **Output file:** `android\app\build\outputs\bundle\release\app-release.aab`

---

## 5. Clean Build & Troubleshooting

- **Clean Gradle cache** (after native/Kotlin changes or build errors):
  ```powershell
  .\android\gradlew.bat -p android clean
  ```
- **Reset Metro bundler cache** (if JS changes don't appear):
  ```powershell
  npm start -- --reset-cache
  ```
- **Missing `google-services.json` error:** Run `npm run firebase:generate` and verify `android\app\google-services.json` exists.
- **"Unable to load script" on `app-debug.apk`:** Debug builds require Metro running on your PC (`npm start`) and USB port forwarding (`adb reverse tcp:8081 tcp:8081`). For a standalone APK that runs on any phone without Metro, build `assembleRelease` (`app-release.apk`) instead.
- **Version conflict on Play Store:** Make sure `versionCode` in `android\app\build.gradle` is higher than the last uploaded build.
