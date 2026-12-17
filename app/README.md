# Meteor Treasure – store apps

Everything is packaged inside each app. Nothing loads from a server
(only the ads and the store purchase windows use the internet).

    MeteorTreasure2/          <- the game (edit only here)
      app/                    <- this folder: builds the store apps
        scripts/copy-game.js  <- copies the game into app/www (skips sw.js, manifest.json)
        capacitor.config.json <- Android + iOS
        src-tauri/            <- Windows

Run every command from inside the `app` folder.

## One-time setup on your PC

1. Install **Node.js** (LTS) from nodejs.org
2. `npm install`
3. Android: install **Android Studio**, then `npm run android:add`
4. Windows: install **Rust** (rustup.rs) and **Visual Studio Build Tools** with "Desktop development with C++"
5. iOS (needs a Mac with Xcode): copy the whole game folder to the Mac, `npm install`, `npm run ios:add`

## Build

| Store   | Command           | Result |
|---------|-------------------|--------|
| Android | `npm run android` | opens Android Studio → Build → Generate Signed App Bundle (.aab) |
| iOS     | `npm run ios`     | opens Xcode → Product → Archive |
| Windows | `npm run windows` | installer in `src-tauri/target/release/bundle/` |
| Windows (try it) | `npm run windows:dev` | runs the game in a window |

Run the command again after every change to the game – it re-copies the files.

## Store setup

**Google Play (Play Console)**
- Monetize → Products → One-time products: create **`remove_ads`**
- AdMob: create an app + interstitial ad unit. Put the ad unit ID in `js/licence.js` →
  `LICENCE_ADMOB.androidInterstitial`, set `testMode: false`.
- Add your AdMob **App ID** to `android/app/src/main/AndroidManifest.xml` inside `<application>`:
  `<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="ca-app-pub-XXXX~YYYY"/>`
- Also add `app-ads.txt` to your website (AdMob shows the line to use).

**App Store (App Store Connect)**
- Price the app **Free**
- In-App Purchases, both **Non-Consumable**:
  - **`free_trial_15_day`** – price Free, reference name/display name "15-day Free Trial"
  - **`full_version`** – your price, "Full Version"
- In Xcode: Signing & Capabilities → + In-App Purchase

**Microsoft Store (Partner Center)**
- Set your price, and Pricing and availability → **Free trial: 15 days**
- The app checks the trial and sells the game itself; no add-on needed.
- Build the Store package: **`npm run msix`** → `app\MeteorTreasure.msix`
  (needs the Windows SDK for makeappx.exe). Upload it under Packages; the Store signs it.
- Identity is already set in `msix/AppxManifest.xml` (from Product Identity:
  63040RudraSofttech.MeteorTreasure, Store ID 9WZDNCRCWF6S). Raise `Version` there
  before every submission – it must be higher than the version in the Store.
- Partner Center will ask why the app needs `runFullTrust`: it's a desktop (Tauri) game.

## Testing without the stores

Open the game in a browser: `index.html?platform=android&test=1` (or `ios`, `windows`, `web`).
