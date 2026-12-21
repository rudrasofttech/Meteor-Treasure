# Meteor Treasure — Project Notes & Handover

_Last updated: 21 December 2026 (13:00 IST)_

> **▶ RESUME HERE:** website ready to upload by FTP, Windows test flight **in certification** — see **§13 Where we stopped (21 Dec 2026)**. (§12 is the older 18 Dec state.)

**To resume:** give this file to Claude and say what you want to do next. Everything needed to carry the work forward is in here.

---

## 1. Project at a glance

| Item | Value |
|---|---|
| Game | Meteor Treasure — 2D side-view game: a Mars rover dodges falling meteors and collects gems |
| Owner | Raj Kiran Singh (Rudra Soft Tech) |
| Local folder | `C:\Raj Kiran Singh\Games\PWA\MeteorTreasure2` |
| Live web link | https://www.rudrasofttech.com/meteortreasure/ |
| GitHub repo | https://github.com/rudrasofttech/Meteor-Treasure (branch `main`) |
| Engine | **Phaser 4.2.1** (`js/phaser.min.js`, arcade-physics build) + plain JavaScript, no build step. Ported from Phaser 2 on 10 Dec 2026. |
| Type | Progressive Web App (installable, works offline via service worker) |
| Editor | VS Code |
| Art tool | Meshy AI — **Pro plan** (full commercial rights, no attribution needed). Meshy can output 2D art and sprite sheets directly. |

### Release targets (changed 17 Dec 2026)
**Owner's rule: the store apps are fully packaged — every game file is inside the app, nothing loads from a server.** (PWABuilder/TWA is no longer the plan.) Monetization lives in `js/licence.js`.

| Platform | Packaging | Money |
|---|---|---|
| Website | as now (PWA + `sw.js`) | Google H5 Games Ads after every 2nd death (max 1/min) |
| Android (Play) | Capacitor (`app/`) | AdMob ads after deaths + one-time **Remove Ads** (`remove_ads`) |
| iOS (App Store) | Capacitor (`app/`), needs a Mac | 15-day trial ($0 IAP `free_trial_15_day`) → **Full Version** (`full_version`) |
| Windows (Microsoft Store) | Tauri app packed as **.msixbundle** (`app/`) | Store's built-in **15-day free trial** → buy the game (no ads — AdSense isn't allowed in desktop apps) |

---

## 2. File structure

```
MeteorTreasure2/
├── index.html          page, loader overlay, rotate-device overlay, install popup, game settings (speeds, timings, gem chances)
├── js/main.js          all game code (Phaser 4 scenes: 'init' = loading + splash, 'main' = surface, 'cave' = cave runner, 'hud' = buttons/score/hearts/popups on top)
├── js/phaser.min.js    Phaser 4.2.1 library (do not edit)
├── js/phaser.js        OLD Phaser 2 library — no longer used, safe to delete
├── manifest.json       PWA manifest (relative paths, icons 192/512/maskable)
├── sw.js               service worker: offline cache list (ASSETS) + CACHE_NAME
├── privacy.html        privacy policy (no data collected) — used for store listings
├── README.md
├── PROJECT_NOTES.md    this file
├── .gitignore          ignores _original-backup/, .vscode/, Thumbs.db, desktop.ini
├── .nojekyll
├── images/             game art (new Meshy art + old splash, gems, buttons)
├── sound/              6 mp3 files
├── New Art From Meshy/ originals from Meshy (the game loads copies from images/)
└── _original-backup/   original index.html, main.js, manifest.json, sw.js before fixes (git-ignored)
```

### Current assets (frame sizes used in `this.load.spritesheet`)
| Key | File | Frame size / notes |
|---|---|---|
| rover | rover.png (1330×240) | 95×120 — row 1 right (0–1 stand, 2–13 drive), row 2 left (14–15 stand, 16–27 drive) |
| rover-explode-right / -left | rover-explode-right.png / -left.png | 95×120, 12 frames |
| rover-hurt | rover-hurt.png | 95×120, 4 frames (faces right; flipped in code when facing left) |
| rover-jump | rover-jump.png (= Meshy rover-jump-v2) | 95×120: 0–1 rise loop, 2–3 fall loop, 4–5 landing |
| sky-day / sky-night | sky-day.jpg / sky-night.jpg | 1366×768; painted ground band from row 670 hidden under the ground |
| surface-ground | surface-ground.png | 512×100 seamless tile; soil starts at row 14 |
| surface-ground-lip | surface-ground-lip.png | top 24 rows of surface-ground, drawn **in front** of rover/meteors/gems (replaces the old orange dirtlayer.png, which clashed with the new ground) |
| cave-entrance | cave-entrance.png | 512×256 × 6; ground surface at row 75. Copy of the Meshy file with the left/right edges faded so it blends into the ground. Shown at 0.55 scale |
| meteor / meteor-impact | meteor.png / meteor-impact.png | 64×128 × 6 / 128×128 × 12 |
| dai / reddai (gems) | Sprites_BlueGem_42x50.png / redgem-sprite.png | 42×50 / 44×50 (old art — new gem-blue/gem-red not made yet) |
| gem-purple | gem-purple.png | 64×64 × 8 (cave, 25 pts) |
| cave-bg-far / mid / near | cave-bg-far.jpg / cave-bg-mid.png / cave-bg-near.png | 2732×768 seamless parallax layers (far saved as JPG: no transparency, 70 KB) |
| cave-floor | cave-floor.png | 128×128 tile, rock top at row 8 |
| cave-platform | cave-platform.png | 128×64 × 3 (left end, middle, right end) |
| stalactite, lava-pit, boulder, crystal-spikes | … | 64×160 × 4, 256×96 × 8, 128×128 × 8, 128×64 |
| crystal-bat, cave-crawler-walk, cave-crawler-squashed, enemy-poof | … | 128×96 × 6, 128×96 × 6, 128×96, 96×96 × 6 |
| powerup-shield / -magnet / -speed, shield-bubble | … | 96×96 × 4 each, 160×160 × 6 |
| heart, btn-jump | heart.png, btn-jump.png | 64×64 × 2 (full/empty), 128×128 × 2 (normal/pressed) |
| buttons, score panel, popup, splash | old art | unchanged |

No longer used (safe to delete): `js/phaser.js`, `images/Rover_Sprites.png`, `images/BG_1366x768.jpg`, `images/Ground_1366x768.png`, `images/dirtlayer.png`, `images/Meteor_Sprites.png`, `images/Efx_Explosion_v02.png`.

---

## 3. How the current game works

- **Loop:** splash → **surface** (30 s, a purple CAVE bar top-left fills up) → big meteor cracks the ground open → rover drives into the cave → **cave run** (45 s) → "Back to the surface!" at **level 2** → … endless. Each level: meteors spawn faster (×0.87 interval, min 160 ms) and start falling faster (+200 acceleration); cave scrolls 10% faster and adds two harder sections from level 2.
- **Scenes:** `init` loads everything and creates all animations; `main` = surface; `cave` = cave runner; `hud` runs on top of both (score, hearts, pause, volume, touch guides, banners, game-over popup). Run state (score, level, hearts) lives in the global `run` object; music is one global track that keeps playing between surface and cave.
- **Screen scaling:** design resolution 1366×768. Surface scales everything by `sf = min(width/1366, height/768)` (sizes and speeds). The cave works in design pixels and the camera zooms by `sf`, so wider screens simply see further ahead. Landscape only.
- **Surface controls:** left/right arrows or A/D; touch = hold left or right half. **Cave controls:** tap anywhere / Space / ↑ / W to jump; hold for a higher jump, let go early for a short hop; jumps pressed just before landing or just after running off an edge still count. **Everywhere:** P or Esc pauses (tap or P to continue); Space/Enter or tap restarts after game over. Touches starting on the top-right buttons are ignored by the game.
- **Surface:** meteors every 350 ms, 20% of impacts leave a gem (blue 1 pt / red 10 pts). Day/night crossfade (30 s day, 6 s fade, 30 s night); ground and rover darken a little at night. One meteor hit = game over (set `surfacehearts = true` to use hearts on the surface too).
- **Cave (redesigned 14 Dec 2026, replaces the description below):** the rover stays at a fixed spot and the cave scrolls past. The floor is **generated as it goes** (bumpy, slopes, never repeats), painted from `cave-ground-fill` + `cave-ground-crust` onto 512 px canvas pieces. **No enemies.** Obstacles: stalagmites (3 sizes, sunk into a mound of floor with rubble so they look rooted), double stalagmites, lava lakes (bubbling, splashing, embers), boulders (old art). **Two jumps:** quick tap = hop (115 px), hold > 130 ms = big jump (215 px, floats a little). **Ram:** swipe right / → / D / SHIFT / ram button bottom-left; lasts 1 s, smashes stalagmites and boulders, then recharges 6 s (ring on the button). **Gems hidden in stalagmites:** all look the same; 25% hold a gem (blue 64% / red 28% / purple 8% of those), revealed only by ramming. **Collapse:** a rock wall chases the rover; a hit (stalagmite, boulder, lava) slows the rover and the wall closes in (COLLAPSE meter top-left turns to DANGER!); a second hit within 10 s = crushed (game over); 10 s of clean driving = "You got away!". Falling in lava = a hit + bounce out. Speed rises 30% during a run. After 45 s: "Exit ahead!", light grows, back to the surface one level harder. Particles everywhere (wheel dust, landing dust, ram trail, smash rocks, gem sparkles, lava embers/drops, collapse rocks/dust, ambient motes, crystal spores, drips) — particle shapes are drawn in code until Meshy `particles.png` arrives. Old cave description (11 Dec): Built from 13 hand-made sections joined at random (`chunkList()` in main.js): flat, gap, lava, spikes, stalactites (shake then drop and stick in the floor), boulder (rolls towards you), crawlers, bats (low = jump over, high = don't jump into), platforms over a pit, stairs of platforms, power-up, and from level 2 "gauntlet" and "lava-bats". 3 hearts per cave run; a hit = hurt animation + 1.5 s flashing invincibility; falling into a pit or lava costs a heart and throws the rover back up. Jumping on crawlers and bats defeats them (+5). Gems: blue 1, red 10, purple 25. Power-ups: shield 8 s (blocks hits, bubble around rover), magnet 10 s (pulls gems in), speed 5 s (×1.7 speed and smashes through things). After 45 s a long safe stretch with a gem trail leads out.
- **Settings in index.html:** surface: `meteorspawnms`, `meteoracceleration`, `meteoraccincreaserate`, `maxmeteoracceleration`, `meteorspeed`, `roverdefaultspeed`, `rovermaxspeed`, `gemchance`, `redgemshare`, `dayduration`, `nightduration`, `skyfadeduration`. Loop/cave (14 Dec): `surfacetimetocave` 60, `surfacehearts` false, `cavehearts` 3 (surface only now), `caveduration` 60, `cavespeed` 420, `cavegravity` 2600, `cavesmalljump` 115, `cavelongjump` 215, `cavelongholdms` 130, `ramduration` 1.5, `ramspeed` 2.6, `ramcooldown` 6, `caverecover` 10, `stalagmitegemchance` 0.25, `gemsharered` 0.28, `gemsharepurple` 0.08, `roverenginesound` false (21 Dec: engine hum switched off).
- **Drawing order** is fixed with the `DEPTH` table at the top of main.js (surface: sky, ground, cave entrance, gems, explosions, rover, meteors, ground lip in front; cave: backgrounds behind, then floor, lava/platforms, hazards, pickups, enemies, effects, shield; HUD is its own scene on top).
- **Hit boxes** are smaller than the pictures (rover 70×96 / 66×96, meteor = rock only, stalactite = tip, boulder = circle).
- **Sound:** no new sounds yet — gem sound is reused for gems/power-ups/stomps, explosion sound for hits. Mute = Phaser global mute, saved as `localStorage.volume`.
- **Saved in localStorage:** `highscore`, `volume` (1/0), `mtInstallDismissed`.

---

## 4. Work completed (10 Dec 2026)

### Bug fixes and PWA preparation
- Fixed file-name capitalisation (game-over popup `Popup.png`, sounds `Game ending.mp3`, `Explosion 2.mp3`) — these failed on case-sensitive web servers.
- Fixed `sw.js`: removed non-existent `images/ib-background.jpg` (it made offline caching fail completely), corrected names, added new icons and privacy page, cache now `meteor-treasure-v2` (35 files), offline fallback to index.html.
- Replaced hard-coded `/meteortreasure/` paths with relative paths (service worker + manifest) — works in any folder or domain.
- New manifest: `id`, relative `start_url`/`scope`, fullscreen + landscape, categories, icons `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`. Added `apple-touch-icon.png`.
- Touch devices are now detected (`runningdevice`); arrow guides are shown and scaled; volume button shown on all devices.
- Rover engine sound now plays while driving (silent when muted). Pause resumes the music instead of restarting it. Unmuting starts the music if the game began muted.
- Corrected spritesheet frame sizes for `right.png` (99×102) and `play.png` (77×77).
- Removed dead Google Universal Analytics code.
- Install popup no longer shows inside the Android store app.
- Added `privacy.html`.
- Tested in a headless browser (desktop + phone emulation): all assets load, full game plays, offline reload works. Verified the live site in Chrome: service worker active, 35 files cached, all assets 200.

### Phaser 4 port + new art (10 Dec 2026, second session)
- Decision: moved off Phaser 2. Phaser 3 stopped at 3.90 (May 2025); **Phaser 4** is the maintained successor with almost the same API, so the game was ported straight to **Phaser 4.2.1** (4.3.0 came out the same day and was skipped as too new).
- `js/main.js` rewritten as two Phaser 4 scenes; `index.html` loads `js/phaser.min.js` and has a cleaned-up settings block.
- New art wired in: rover (standing + driving both directions), rover explosion right/left, day and night skies with crossfade. New files copied into `images/` with lowercase names (`rover.png`, `rover-explode-right.png`, `rover-explode-left.png`, `sky-day.jpg`, `sky-night.jpg`).
- `sw.js`: `CACHE_NAME` → `meteor-treasure-v5`; list now has `phaser.min.js` and the new images (38 files). `images/Rover_Sprites.png` (1 MB), `images/BG_1366x768.jpg` and `js/phaser.js` are no longer used — safe to delete.
- Old Phaser 2 versions of `index.html`, `js/main.js`, `sw.js` backed up in `_original-backup/phaser2-version/`.
- Tested headless (desktop 1366×768 and phone 844×390, served from a `/meteortreasure/` sub-folder): all assets load, driving, gems, score/highscore, pause/resume, day/night, explosion, game over, restart, resize and offline reload all work. Owner still to test on a real phone, then push.

### Cave runner + all new art (11 Dec 2026)
- Owner generated all remaining Meshy art (except gem-blue, gem-red and the optional rover-drive-hd / rover-flip). All 25 sheets checked: exact grids, transparent backgrounds, tiling pieces seamless.
- Built the full loop: shared HUD scene, surface upgraded (new meteor + impact, new tiled ground with a front lip, cave-opening sequence with a big meteor and the entrance animation), new cave runner scene with all hazards, enemies, gems, power-ups, hearts, jump physics, return to the surface with rising levels.
- Decisions taken (owner said "go ahead" with the suggested defaults): cave opens after 60 s on the surface (changed to 30 s + CAVE progress bar after the owner never reached the cave); cave run 45 s; surface stays one-hit (setting `surfacehearts`); hearts refill to 3 for each cave run.
- `sw.js`: `CACHE_NAME` → `meteor-treasure-v8`, 61 files. Meteor replaced with owner's meteor-v2.png (same grid).
- The surface-only Phaser 4 version is backed up in `_original-backup/phaser4-surface-only/`.
- Tested headless at 1366×768 and 844×390: surface → cave opening → cave → back to surface (level 2) → pause/resume → death in cave → game over → restart → death on surface → restart, every cave section built once, zero gaps at section joins, offline reload. No errors. **Not yet tested on a real phone; jump feel and difficulty need the owner's play-test.**

### Cave redesign (14 Dec 2026)
- Owner disliked the old runner (boring, predictable, aliens, floaty jump, flat dull cave, mismatched art). Agreed redesign: see §3 Cave. Decisions: new Meshy art (owner generates), cave first and surface restyle later, auto speed rising over time, lava = a hit.
- New Meshy prompts (C1–C26) live in the Claude Doc "Meteor Treasure – new cave art prompts for Meshy" (https://claude.ai/artifact/AWWdKvV47mDXK95e5GAnPm) with a checklist. Style anchor = stalagmite.png.
- In game now (copied to `images/`): stalagmite, stalagmite-smash, cave-ground-fill, cave-ground-crust, cave-bg-far (saved as JPG), cave-bg-mid, cave-ceiling (= Meshy cave-bg-mid-v1, cropped to 2732×428), lava-surface, collapse-wall (reduced to 256 colours, 219 KB), gem-blue, rover-ram (140×120, rover body on the right: origin 0.66).
- Still to make: particles, rock-chunks, dust-cloud, gem-red, gem-purple, lava-splash, gem-burst, boulder, rover-crushed, btn-ram, lava-bubble, cave-rubble, collapse-icons, stalagmite-root (drawn in front of the stalagmite base). Until then: red gem = old redgem sprite, purple = old gem-purple, boulder = old boulder, particles/ram button/meter drawn in code.
- No longer used (safe to delete from images/): cave-bg-near, cave-floor, cave-platform, stalactite, lava-pit, crystal-spikes, crystal-bat, cave-crawler-walk, cave-crawler-squashed, enemy-poof, powerup-shield/-magnet/-speed, shield-bubble. `stalagmite-gem.png` in New Art From Meshy is not needed.
- `sw.js` → `meteor-treasure-v9` (56 files). Backup of the 11 Dec cave version (index.html, main.js, sw.js, old cave backgrounds) in `_original-backup/cave-runner-v1/`.
- Tested headless (1366×768 and phone 844×390 with touch): tap/hold/space jumps (rise 96–110 px vs 195 px), swipe ram, ram smashing + gem pop, hits, lava bounce, crush → game over → restart, full run → exit → surface level 2, pause/resume, offline reload with all new art cached. No errors. **Not yet played on a real phone — jump timing, speed and difficulty need the owner's play-test.**

### Pending small tasks
- [x] ~~privacy.html placeholder email~~ — done (contact@rudrasofttech.com). 21 Dec: rewritten to cover Google ads (web), AdMob (Android) and store purchases.
- [ ] `https://www.rudrasofttech.com/.well-known/assetlinks.json` does not exist yet (created during Android packaging, see §6).

---

## 5. Release rules (must follow on every update)

1. **Every new file the game loads must be added to the `ASSETS` list in `sw.js`, spelled exactly as the real file name (capital letters matter).** One wrong or missing name breaks offline play completely.
2. **Change `CACHE_NAME` in `sw.js` on every upload** (`meteor-treasure-v2` → `v3` → `v4` …), otherwise players keep the old cached files.
3. **Spritesheet frame sizes must divide the image exactly** (image width = columns × frame width, height = rows × frame height), with no padding or gaps.
4. Prefer lowercase file names with hyphens and no spaces for all new assets.
5. Keep images small (frames near their on-screen size; compress PNGs). Current heavy files: Rover_Sprites.png 1 MB, Sci Fi theme 4.mp3 1.5 MB.
6. Push changes: `git add .` → `git commit -m "message"` → `git push`. **Store apps are bundled, so web updates do NOT reach them** — every game change needs a new store build (`app/README.md`).
7. **Windows package version** (`app/msix/AppxManifest.xml` → `Version`) must go up for every Store upload and must stay above the old 2016 package (**2016.811.1813.0**). Use the date: `YYYY.MMDD.N.0` (current: **2026.1221.1.0**). The last number must be 0.
8. The Windows Store upload must be the **.msixbundle**, never the plain .msix (the old app was an .appxbundle, so the Store insists on bundles).

---

## 6. Store release plan (next steps)

Full build and store-setup steps: **`app/README.md`**. Summary:

### Microsoft Store (in progress — see §12)
- Listing already exists: Store ID **9WZDNCRCWF6S**, identity `63040RudraSofttech.MeteorTreasure`, publisher `CN=64D423FF-F013-452A-8056-58F38A3C97F9` (Rudra Softtech). Old packages from 2016 (Windows 8.1 + Windows Phone 8.1, free).
- Build online: GitHub → **Actions → Build Windows MSIX → Run workflow** (branch **Version3**) → download artifact **MeteorTreasure-msix** → upload **MeteorTreasure.msixbundle**.
- Workflow file: `.github/workflows/windows-msix.yml`; packing script: `app/scripts/make-msix.ps1`.
- Store setup for release: price + **Free trial: 15 days** (Pricing and availability), remove old 2016 packages, new screenshots, say "Try free for 15 days" in the description. Existing players who already own it keep it free (they count as bought).
- Trial can only really be tested after the paid update is live, with a Microsoft account that never had the game (`singh.rajkiran@hotmail.com` already owns it → always shows as bought).

### Android (Google Play) — Capacitor
- `cd app` → `npm install` → `npm run android:add` (first time) → `npm run android` → Android Studio → signed .aab.
- Play Console: one-time product **`remove_ads`**. AdMob app + interstitial; put the ad unit ID in `LICENCE_ADMOB` (`js/licence.js`) and set `testMode: false`; add the AdMob App ID meta-data to `AndroidManifest.xml`; add `app-ads.txt` to the website.
- App ID set to `com.rudrasofttech.meteortreasure` (must match the Play listing if one exists).
- Older Play notes still relevant: privacy URL, Data safety, content rating, 12-tester/14-day closed test rule for new personal accounts (check in Play Console → Settings).

### iOS — Capacitor (needs a Mac + Apple Developer $99/yr)
- App price Free; IAPs (non-consumable): `free_trial_15_day` (Free, "15-day Free Trial") and `full_version` (paid). Xcode: add In-App Purchase capability. `npm run ios`.

### Website
- Real Google ads with publisher `ca-pub-5423074575740993` (same as Agni). `LICENCE_ADS.testMode` is `true` (Google test ads) until H5 Games Ads is approved for this game → then set `false`.
- When uploading the website, leave out `app/`, `_original-backup/` and the Meshy art folder.

---

## 7. New game design (agreed direction)

**Concept:** the meteor-dodging surface game alternates between day and night. After a while the game announces the rover must explore a cave, and the game turns into a platform runner inside the cave with new obstacles, enemies and gems. Then back to the surface, harder.

### Design decisions / suggestions accepted by the owner
- **Loop structure:** Surface (meteors, day/night) → cave run → back to surface (harder) → deeper cave → … (endless replay).
- **Story link:** after enough meteor impacts a big impact cracks the ground and opens the cave entrance; rover drives in; on-screen "Explore the cave!" message (text done in code, not art).
- **Cave = auto-runner:** rover drives forward automatically; player only jumps (maybe duck). Phone: tap / jump button. Desktop: space / up arrow.
- **Cave hazards:** falling stalactites (echo meteors), lava pits, rolling boulders, crystal spikes, low ceilings. **Enemies:** crystal bats (flying), cave crawlers (walking; jump on them to defeat).
- **Health:** 3 hearts instead of one-hit death (at least in the cave). Hurt animation + brief invincibility.
- **Rewards:** rare purple cave gems; power-ups shield, magnet, speed.
- **Day/night:** smooth crossfade between day and night backgrounds over time (night may be slightly harder).
- **Single art style** across all assets (Meshy prompts written to match the new art).
- **Cave built from short chunks** (10–20 hand-designed sections joined randomly) for endless variety.
- **Prototype first with placeholder shapes**, then swap in art as it arrives.

### Open decisions
- [x] ~~Phaser 3 vs Phaser 2~~ — done: ported to Phaser 4.2.1 (see §4).
- [x] ~~Rover explosion~~ — done with Meshy `rover-explode` (right + left versions).
- [x] ~~Cave trigger and length~~ — 60 s on the surface, 45 s cave run (settings `surfacetimetocave`, `caveduration`).
- [ ] After play-testing: jump height/feel, cave speed, difficulty per level, whether the surface should use hearts too.

---

## 8. New art inventory (`New Art From Meshy/`) — reviewed

| File | Size | Status |
|---|---|---|
| `Rover_Sprites-Standing-Driving-v2.png` | 1330×240 = 14 cols × 2 rows of **95×120** | ✅ Ready. Row 1 (frames 0–13) faces **right**, row 2 (frames 14–27) faces **left**. In each row: first 2 frames standing (red light), next 12 driving (green light, wheels turning). Same frame size as the old rover → drop-in. No explosion frames. Slightly soft at full zoom — optional 2× version (190×240) for crisp phone screens. |
| `Rover_Sprites-Idle.png` | 190×240 = 2×2 of 95×120 | Duplicate of the standing frames — not needed. |
| `rover-explode.png` | 1140×120 = 12 × 95×120 | ✅ In game as `images/rover-explode-right.png`. |
| `rover-explode-left.png` | 1140×120 = 12 × 95×120 | ✅ In game as `images/rover-explode-left.png` (extra left-facing version made by owner). |
| `rover-jump.png` | 570×120 | Superseded by v2 — not needed. |
| `rover-jump-v2.png` | 570×120 = 6 × 95×120 | ✅ Ready. Frames 1–2 rising loop, 3–4 falling loop: identical size/position, treads 6 px above the frame bottom (no built-in vertical motion). 5–6 landing squash + recover, treads on the bottom edge. Pose difference between rising and falling is mild, and each loop's two frames are nearly identical → code adds a small tilt (lean back rising, forward falling). Frame 5's dust touches the right frame edge (harmless). Copy into `images/rover-jump.png` when the cave is built. |
| `Meteor-Treasure-BG-Open-Sky.jpg` | 1366×768 | ✅ Ready. New night sky (Earth, stars, mesas). Blue-grey band at the bottom is covered by the ground. |
| `Meteor-Treasure-BG-Open-Sky-Daylight.jpg` | 1366×768 | ✅ Ready. Day sky; mountains line up with the night version → smooth crossfade possible. |
| `Meteor-Treasure-BG-Cave-Runner.jpg` | 1366×768 | ⚠️ Floor is painted into the image and the left/right edges don't match (visible seam when repeated). Usable as a static backdrop for the prototype; replace with floor-less seamless layers (#12–14) + separate floor tile (#15). |

| All files #3, #5, #6, #9–#30 (11 Dec) | see §2 | ✅ Checked and in the game. `powerup-magnet` reads more like a red face than a magnet — fine to keep, or regenerate later. |

---

## 9. Meshy prompts

**How to use**
- Rover prompts: upload `New Art From Meshy/Rover_Sprites-Standing-Driving-v2.png` as the reference image. All other prompts: upload `New Art From Meshy/Meteor-Treasure-BG-Open-Sky.jpg` as reference.
- Image width must be exactly *frames × frame width*.
- Save with the suggested file name; put finished files in the `images` folder (or `New Art From Meshy` for review) and tell Claude the name — Claude checks the grid and wires it in.
- **Priority:** #10 (and #3 rover-hurt) complete the new surface game; #12–#16 are needed before the cave can scroll.

### Rover

**1. `rover-explode.png`** — 12 frames × 95×120 = 1140×120
```
2D cartoon game sprite sheet of the same yellow Mars rover from the reference image, facing right, being destroyed by a meteor hit. 12 frames in one horizontal row, each frame exactly 95x120 pixels, total image 1140x120. Frame 1: normal rover. Frames 2-3: white flash, eyes wide in shock. Frames 4-6: sparks, body cracking, antenna snapping. Frames 7-9: rover bursts apart into pieces (wheels, head, wing panels) with orange-yellow explosion. Frames 10-12: pieces scattered on the ground with grey smoke fading. Flat cel-shaded cartoon style matching the reference, transparent background, rover's treads touching the bottom edge of each frame, no text, no gaps between frames.
```

**2. `rover-jump.png`** (v2 — physics-driven jump states; replaces the first version) — 6 frames × 95×120 = 570×120
Jump height/time come from physics; code picks the animation by state: frames 1–2 = rising loop (velocity up), 3–4 = falling loop (velocity down), 5–6 = landing squash (played once on touchdown).
```
2D cartoon game sprite sheet of the same yellow Mars rover from the reference image, facing right, for a physics-driven jump in a platform game. 6 frames in one horizontal row, each frame exactly 95x120 pixels, total image 570x120. Frames 1-2 RISING loop: rover airborne, body tilted slightly back, wheels tucked up close to the body and spinning, antenna and wing panels swept back, happy excited eyes. Frames 3-4 FALLING loop: rover airborne, body tilted slightly forward, wheels stretched down ready to land, antenna pointing up, eyes wide open. Frames 5-6 LANDING: frame 5 body squashed down with treads flat on the ground and a small dust puff at both sides, frame 6 back to normal standing shape with the dust fading. In frames 1-4 the rover is the same size and in the same position, centered horizontally, with the bottom of the treads 6 pixels above the bottom edge. In frames 5-6 the treads touch the bottom edge. Flat cel-shaded cartoon style matching the reference, transparent background, no text, no gaps between frames.
```

**2b. `rover-flip.png`** (optional, Contra-style somersault for double jump / springs) — 8 frames × 120×120 = 960×120
```
2D cartoon game sprite sheet of the same yellow Mars rover from the reference image doing a full forward somersault in mid-air. 8 frames in one horizontal row, each frame exactly 120x120 pixels, total image 960x120. The rover rotates forward 45 degrees per frame, completing one full turn, curled up compactly with wheels tucked in, motion swoosh lines around it. The rover's center stays at the exact center of every frame and it stays the same size. Looping animation. Flat cel-shaded cartoon style matching the reference, transparent background, no text, no gaps between frames.
```

**3. `rover-hurt.png`** — 4 frames × 95×120 = 380×120
```
2D cartoon game sprite sheet of the same yellow Mars rover from the reference image, facing right, taking a hit but surviving. 4 frames in one horizontal row, each frame exactly 95x120 pixels, total image 380x120. Frame 1: rover recoils backward, eyes squeezed shut. Frame 2: whole rover tinted bright white (damage flash). Frame 3: rover dizzy with small stars around head. Frame 4: whole rover tinted bright white again. Treads touch the bottom edge in every frame. Flat cel-shaded cartoon style matching the reference, transparent background, no text, no gaps between frames.
```

**4. `rover-drive-hd.png`** (optional, sharper) — 14×2 frames × 190×240 = 2660×480
```
Recreate the reference rover sprite sheet at exactly double resolution: same layout of 14 columns and 2 rows, each frame exactly 190x240 pixels, total image 2660x480. Top row facing right, bottom row facing left. Columns 1-2 standing with red indicator light, columns 3-14 driving with green light and wheels rotating. Identical design and poses to the reference, crisp clean edges, transparent background, no text, no gaps between frames.
```

### Surface objects

**5. `meteor.png`** — 6 frames × 64×128 = 384×128
```
2D cartoon game sprite sheet of a flaming meteor falling straight down. Dark brown cratered rock at the bottom of the frame, bright orange-yellow fire and flame trail streaming upward behind it. 6 frames in one horizontal row, each frame exactly 64x128 pixels, total image 384x128. Looping animation of flickering flames, rock stays in the same position in every frame. Flat cel-shaded cartoon style, Mars sci-fi theme, transparent background, no text, no gaps between frames.
```

**6. `meteor-impact.png`** — 12 frames × 128×128 = 1536×128
```
2D cartoon game sprite sheet of a meteor hitting the ground and exploding, side view. 12 frames in one horizontal row, each frame exactly 128x128 pixels, total image 1536x128. Frames 1-2: bright white-yellow flash at the bottom center. Frames 3-6: orange-red explosion bursting upward with rock debris flying. Frames 7-10: explosion turns to rolling grey smoke. Frames 11-12: smoke fading away to nothing. Explosion is anchored at the bottom center of each frame. Flat cel-shaded cartoon style, transparent background, no text, no gaps between frames.
```

**7. `gem-blue.png`** — 8 frames × 64×64 = 512×64
```
2D cartoon game sprite sheet of a faceted blue crystal gem, glossy, standing upright. 8 frames in one horizontal row, each frame exactly 64x64 pixels, total image 512x64. Looping shine animation: a white light glint sweeps across the gem and a small star sparkle pops at the top. Gem stays the same size and position in every frame, its base touching the bottom edge. Flat cel-shaded cartoon style, transparent background, no text, no gaps between frames.
```

**8. `gem-red.png`** — 8 frames × 64×64 = 512×64
```
2D cartoon game sprite sheet of a faceted ruby-red crystal gem, glossy and slightly larger and more brilliant than a common gem, standing upright. 8 frames in one horizontal row, each frame exactly 64x64 pixels, total image 512x64. Looping shine animation: a white light glint sweeps across the gem and two star sparkles pop around it. Gem stays the same size and position in every frame, its base touching the bottom edge. Flat cel-shaded cartoon style, transparent background, no text, no gaps between frames.
```

**9. `gem-purple.png`** (rare, cave only) — 8 frames × 64×64 = 512×64
```
2D cartoon game sprite sheet of a rare faceted purple amethyst crystal gem with gold sparkles and a soft magical glow, standing upright. 8 frames in one horizontal row, each frame exactly 64x64 pixels, total image 512x64. Looping animation: glow pulses brighter and dimmer, gold sparkles twinkle around the gem. Gem stays the same size and position in every frame, its base touching the bottom edge. Flat cel-shaded cartoon style, transparent background, no text, no gaps between frames.
```

**10. `surface-ground.png`** — one tile, 512×100
```
2D cartoon game ground strip for a Mars surface, side view, matching the colors of the reference landscape. Orange-red rocky soil with a slightly lighter jagged top edge, small pebbles and cracks, darker layered rock underneath. Single image exactly 512x100 pixels, must tile seamlessly left to right (left and right edges match perfectly). Flat cel-shaded cartoon style, top edge transparent above the soil, no text.
```

**11. `cave-entrance.png`** — 6 frames × 512×256 = 3072×256
```
2D cartoon game sprite sheet of the Mars ground cracking open to reveal a cave entrance, side view. 6 frames in one horizontal row, each frame exactly 512x256 pixels, total image 3072x256. Frame 1: flat orange-red ground with a thin crack. Frames 2-3: crack widens with dust bursting out. Frames 4-5: ground collapses into a dark sloping tunnel opening with glowing purple and teal crystals inside. Frame 6: wide open cave entrance, dust settled. Ground surface level stays at the same height in every frame. Flat cel-shaded cartoon style matching the reference, transparent background above the ground, no text, no gaps between frames.
```

### Cave backgrounds and ground

**12. `cave-bg-far.png`** — one image, 2732×768
```
2D cartoon game background, far layer of a Mars cave interior, side view. Deep back wall of dark purple-blue rock with faint glowing teal and purple crystal veins, very dark and low contrast so foreground objects stand out. No floor, no ceiling stalactites. Single image exactly 2732x768 pixels, must tile seamlessly left to right (left and right edges match perfectly). Flat cel-shaded cartoon style matching the reference, no text, no characters.
```

**13. `cave-bg-mid.png`** — one image, 2732×768
```
2D cartoon game background, middle parallax layer of a Mars cave. Rock pillars and stalactites hanging from the top edge, rocky columns with small glowing purple and orange crystals, medium contrast, reddish-brown and purple tones. The middle and bottom areas are mostly empty and transparent. No floor. Single image exactly 2732x768 pixels, transparent background, must tile seamlessly left to right. Flat cel-shaded cartoon style matching the reference, no text.
```

**14. `cave-bg-near.png`** — one image, 2732×768
```
2D cartoon game background, near foreground layer of a Mars cave. Dark almost-black silhouettes of large stalactites hanging from the top edge only, with wide empty gaps between them. Everything below the top 20 percent of the image is fully transparent. Single image exactly 2732x768 pixels, transparent background, must tile seamlessly left to right. Flat cartoon style, no text.
```

**15. `cave-floor.png`** — one tile, 128×128
```
2D cartoon game ground tile for a Mars cave floor, side view. Flat walkable top surface in lighter reddish-brown rock, with darker cracked rock layers below and a few small pebbles. Single tile exactly 128x128 pixels, must tile seamlessly left to right. Top surface is a straight horizontal line near the top of the tile. Flat cel-shaded cartoon style matching the reference, no text.
```

**16. `cave-platform.png`** — 3 pieces × 128×64 = 384×64
```
2D cartoon game sprite sheet of a floating rock platform for a cave level, side view. 3 pieces in one horizontal row, each exactly 128x64 pixels, total image 384x64. Piece 1: left end with rounded rocky edge. Piece 2: middle section that tiles seamlessly with itself. Piece 3: right end with rounded rocky edge. Flat walkable top surface with small crystal flecks, rough dark rock hanging underneath. Flat cel-shaded cartoon style matching the reference, transparent background, no text, no gaps between pieces.
```

### Cave obstacles

**17. `stalactite.png`** — 4 frames × 64×160 = 256×160
```
2D cartoon game sprite sheet of a pointed rock stalactite hanging from a cave ceiling, attached at the top edge. 4 frames in one horizontal row, each frame exactly 64x160 pixels, total image 256x160. Frame 1: still. Frame 2: trembling slightly with small dust falling. Frame 3: cracks appear at the top. Frame 4: broken free with dust burst at the top. Purple-brown rock, sharp point at the bottom. Flat cel-shaded cartoon style matching the reference, transparent background, no text, no gaps between frames.
```

**18. `lava-pit.png`** — 8 frames × 256×96 = 2048×96
```
2D cartoon game sprite sheet of a bubbling lava pit in a cave floor, side view. A gap in dark rock filled with glowing orange-red lava, rock edges on the left and right sides. 8 frames in one horizontal row, each frame exactly 256x96 pixels, total image 2048x96. Looping animation: lava surface waves gently, bubbles rise and pop, small embers float up. Top of the rock edges at the same height in every frame. Flat cel-shaded cartoon style, transparent background above the lava, no text, no gaps between frames.
```

**19. `boulder.png`** — 8 frames × 128×128 = 1024×128
```
2D cartoon game sprite sheet of a round rolling cave boulder, grey-brown cracked rock with a few moss-like purple crystal spots. 8 frames in one horizontal row, each frame exactly 128x128 pixels, total image 1024x128. Looping animation showing one full rotation (45 degrees per frame), rolling to the left. Boulder stays centered and the same size in every frame, touching the bottom edge. Flat cel-shaded cartoon style matching the reference, transparent background, no text, no gaps between frames.
```

**20. `crystal-spikes.png`** — one image, 128×64
```
2D cartoon game sprite of a cluster of sharp purple crystal spikes growing up from the floor, dangerous looking with bright highlights. Single image exactly 128x64 pixels, spikes pointing up, base flat along the bottom edge. Flat cel-shaded cartoon style matching the reference, transparent background, no text.
```

### Cave enemies

**21. `crystal-bat.png`** — 6 frames × 128×96 = 768×96
```
2D cartoon game sprite sheet of a small cave bat enemy, cute but menacing, with purple crystal-like wings, round dark body and glowing yellow eyes, facing left. 6 frames in one horizontal row, each frame exactly 128x96 pixels, total image 768x96. Looping flying animation: wings flap fully up, mid, down, mid, with the body bobbing slightly. Body stays centered in every frame. Flat cel-shaded cartoon style matching the reference, transparent background, no text, no gaps between frames.
```

**22. `cave-crawler-walk.png`** — 6 frames × 128×96 = 768×96
```
2D cartoon game sprite sheet of a small armored cave crawler enemy, beetle-like with a rocky brown and purple shell, six short legs and small glowing red eyes, facing left. 6 frames in one horizontal row, each frame exactly 128x96 pixels, total image 768x96. Looping walking animation with legs stepping and the shell bobbing slightly. Feet touch the bottom edge in every frame. Flat cel-shaded cartoon style matching the reference, transparent background, no text, no gaps between frames.
```

**23. `cave-crawler-squashed.png`** — one image, 128×96
```
2D cartoon game sprite of the same armored cave crawler enemy, defeated: shell flattened, legs splayed out, eyes as dizzy X marks, small stars above it. Single image exactly 128x96 pixels, body flat along the bottom edge. Flat cel-shaded cartoon style matching the reference, transparent background, no text.
```

**24. `enemy-poof.png`** — 6 frames × 96×96 = 576×96
```
2D cartoon game sprite sheet of a "defeated enemy" puff effect. 6 frames in one horizontal row, each frame exactly 96x96 pixels, total image 576x96. Frame 1: small white star burst. Frames 2-4: round white and light purple smoke cloud expanding with tiny sparkles. Frames 5-6: cloud fading away to nothing. Centered in every frame. Flat cel-shaded cartoon style, transparent background, no text, no gaps between frames.
```

### Power-ups

**25. `powerup-shield.png`** — 4 frames × 96×96 = 384×96
```
2D cartoon game sprite sheet of a floating power-up orb: glossy blue bubble containing a white shield icon, with a soft blue glow. 4 frames in one horizontal row, each frame exactly 96x96 pixels, total image 384x96. Looping animation: glow gently pulses bigger and smaller, orb bobs up and down slightly. Centered in every frame. Flat cel-shaded cartoon style, transparent background, no text, no gaps between frames.
```

**26. `powerup-magnet.png`** — 4 frames × 96×96 = 384×96
```
2D cartoon game sprite sheet of a floating power-up orb: glossy red bubble containing a red and silver horseshoe magnet icon, with a soft red glow and small magnetic wave lines. 4 frames in one horizontal row, each frame exactly 96x96 pixels, total image 384x96. Looping animation: glow gently pulses, orb bobs slightly. Centered in every frame. Flat cel-shaded cartoon style, transparent background, no text, no gaps between frames.
```

**27. `powerup-speed.png`** — 4 frames × 96×96 = 384×96
```
2D cartoon game sprite sheet of a floating power-up orb: glossy yellow bubble containing an orange lightning bolt icon, with a soft yellow glow and small speed lines. 4 frames in one horizontal row, each frame exactly 96x96 pixels, total image 384x96. Looping animation: glow gently pulses, orb bobs slightly. Centered in every frame. Flat cel-shaded cartoon style, transparent background, no text, no gaps between frames.
```

**28. `shield-bubble.png`** (around the rover while shield is active) — 6 frames × 160×160 = 960×160
```
2D cartoon game sprite sheet of a protective energy shield bubble, a transparent light-blue sphere with a bright rim, soft hexagon pattern and shimmering highlights. The center is mostly see-through so a character inside stays visible. 6 frames in one horizontal row, each frame exactly 160x160 pixels, total image 960x160. Looping shimmer animation with the highlight rotating around the rim. Centered in every frame. Flat cartoon style, transparent background, no text, no gaps between frames.
```

### Screen icons and buttons

**29. `heart.png`** — 2 frames × 64×64 = 128×64
```
2D cartoon game UI sprite sheet of a health heart icon. 2 frames in one horizontal row, each frame exactly 64x64 pixels, total image 128x64. Frame 1: full glossy red heart with white shine highlight and dark outline. Frame 2: empty heart, same shape, dark grey inside with the same outline. Centered in every frame. Flat cel-shaded cartoon style, transparent background, no text, no gaps between frames.
```

**30. `btn-jump.png`** — 2 frames × 128×128 = 256×128
```
2D cartoon game UI sprite sheet of a round on-screen JUMP button with a bold white upward arrow, glossy blue sci-fi style with a light cyan glowing rim. 2 frames in one horizontal row, each frame exactly 128x128 pixels, total image 256x128. Frame 1: normal. Frame 2: pressed, slightly darker and smaller with a brighter glow. Centered in every frame. Flat cel-shaded cartoon style, transparent background, no text, no gaps between frames.
```

### Art checklist
| # | File | Status |
|---|---|---|
| — | Rover standing/driving (v2), night sky, day sky | ✅ in game |
| — | Cave background with floor baked in | not needed (replaced by #12–15) |
| 1 | rover-explode (+ left version) | ✅ in game |
| 2 | rover-jump-v2 | ✅ in game |
| 2b | rover-flip (optional) | ⬜ optional |
| 3 | rover-hurt | ✅ in game |
| 4 | rover-drive-hd (optional) | ⬜ optional |
| 5 | meteor | ✅ in game |
| 6 | meteor-impact | ✅ in game |
| 7 | gem-blue | ⬜ **not made yet** (old blue gem used) |
| 8 | gem-red | ⬜ **not made yet** (old red gem used) |
| 9–30 | gem-purple, surface-ground, cave-entrance, cave-bg-far/mid/near, cave-floor, cave-platform, stalactite, lava-pit, boulder, crystal-spikes, crystal-bat, cave-crawler-walk, cave-crawler-squashed, enemy-poof, powerup-shield/magnet/speed, shield-bubble, heart, btn-jump | ✅ all in game |

---

## 10. Suggested next steps (in order)
_(Updated 18 Dec 2026 — see §12 first.)_

0. **Finish the Microsoft Store test flight (§12), then submit the real update.**
0b. Switch surface gems to the Meshy gems (old `Sprites_BlueGem_42x50.png` / `redgem-sprite.png` still used on the surface); optional new Meshy `stalagmite-smash` to match the new stalagmite.
0c. Android build with Capacitor + AdMob; then iOS.

Older list:

1. ~~Phaser 4 port, new surface art~~ ✅
2. ~~Cave runner with all art + surface/cave loop~~ ✅ — **owner play-tests on a real phone** (jump feel, speed, difficulty) and reports what to tune.
3. Optional art: gem-blue (#7), gem-red (#8) so all gems match the new style; maybe a clearer magnet icon. New sounds would help (jump, stomp, hurt, power-up, cave ambience).
4. Fill in privacy email; bump `CACHE_NAME`; push.
5. Android packaging (§6), Microsoft Store, then iOS.

## 11. Notes for Claude when resuming
- Ask the owner to connect the folder `C:\Raj Kiran Singh\Games\PWA\MeteorTreasure2` (desktop app → Add folder) if it isn't connected; read files from there, write changes back there.
- Owner pushes to GitHub himself from VS Code. Claude has no GitHub API access, but **can edit files, commit and run Actions on GitHub through the owner's browser (Claude in Chrome)** — the owner asked for this on 18 Dec. Partner Center is also done through the browser.
- Claude's file-upload tool can't send files over 3.8 MB, so the owner drags the .msixbundle into Partner Center himself.
- `.github/` can't be written through the folder connection — change workflows on GitHub in the browser.
- Before writing changes, keep originals safe (backup copy) and test in a headless browser with all assets (serve from a sub-folder to mimic `/meteortreasure/`), including an offline reload check.
- Re-check the art checklist (§9) against the contents of `images/` and `New Art From Meshy/` and update this file's checklist and "Last updated" date at the end of each session.

---

## 12. Where we stopped (18 Dec 2026, 00:40 IST)

### Done 17 Dec 2026
- **Gameplay:** ram = speed burst (2.6× for 1.5 s, flash/shake/trail, smashes every stalagmite/boulder even mid-air; `ramspeed`/`ramduration` in index.html). Random day/night start. Surface 60 s (`surfacetimetocave`), cave 60 s (`caveduration`). New Meshy `stalagmite.png` in `images/` (old one: `_original-backup/stalagmite-old.png`).
- **HUD:** bigger gold/orange CAVE bar (Impact font, pulses at 80 %, "CAVE AHEAD!"). Ground Control radio panel (navy/cyan, typewriter text): crater message "Rover, do you copy? Big impact on our screens… you're OK? Great. Now get in that cave!" (`GROUND_CONTROL_MSGS`), first dust devil warning (`DUST_DEVIL_MSG`).
- **Monetization:** `js/licence.js` (see §1 table). Test in a browser: `index.html?platform=web|android|ios|windows&test=1` (test panel bottom-left). Players are never locked out unless the store can actually sell (Agni rule). `sw.js` and the install popup only run on the website; `sw.js` cache → `meteor-treasure-v13`.
- **Store app projects in `app/`:** Capacitor (Android/iOS), Tauri (Windows, `src-tauri/src/main.rs` reads the Store trial + opens purchase), `msix/AppxManifest.xml` + logos, `scripts/copy-game.js`, `scripts/make-msix.ps1`, `README.md`. The Windows code **compiled successfully** on GitHub Actions.

### Microsoft Store test flight — current state
- Partner Center → Meteor Treasure → **package flight "Version 2 test"** created, group **Testers** (`singh.rajkiran@hotmail.com`), ranked above the normal submission.
- Upload attempts rejected so far: 2.0.0.0 and 3.0.0.0 (already used by the 2016 app) → plain .msix (Store requires a bundle) → bundle 2026.1218.0.0 (clashed with the leftover .msix of the same number).
- The flight's Packages page still lists a leftover **MeteorTreasure.msix 2026.1218.0.0** marked "will be removed after you save" — it disappears when a valid bundle is uploaded and the page is saved.
- Last build started: GitHub Actions run **50133680864** (version **2026.1218.1.0**, produces `MeteorTreasure.msixbundle`).

### Next steps, in order
1. Open https://github.com/rudrasofttech/Meteor-Treasure/actions/runs/50133680864 → Artifacts → **MeteorTreasure-msix** → unzip → **MeteorTreasure.msixbundle** (delete all older downloads).
2. Partner Center → Meteor Treasure → flight **Version 2 test** → **Packages** → drag in the .msixbundle → wait for validation → **Save** (also removes the leftover .msix).
3. Give the **runFullTrust** justification when asked: "Meteor Treasure is a desktop game built with Tauri; full trust is needed to run its game window."
4. Flight overview → **Submit to the Store** → wait 1–3 days for certification → install from the Store with the tester account and play-test (window, sound, controls, cave, radio messages, game over).
5. Then **Start update** on the main listing: upload the same .msixbundle, remove the 2016 packages, Windows 10/11 Desktop only, set price + **Free trial 15 days**, age rating (in-app purchases: yes), new 1920×1080 screenshots, description with "Try free for 15 days", submit.
6. After it's live: test the trial with a Microsoft account that never had the game (badge, Buy Full Version, Trial Ended by moving the PC clock 16 days ahead).

### Git housekeeping (do first when resuming)
- Claude made commits **directly on GitHub** (branch `Version3`, and the workflow also on `main`): workflow file, version bumps to 2026.1218.1.0, bundle step in `make-msix.ps1`. → In VS Code on **Version3**: **Pull** before editing anything.
- Then delete the spare `app/windows-msix.yml` (real copy is `.github/workflows/windows-msix.yml`), commit, push.
- Branch `main` only has the workflow file; the game work is all on `Version3` — merge into `main` when ready.
- The Meshy art folder may have been renamed by the owner (was `New Art From Meshy`). Nothing in the game or build depends on its name.

---

## 13. Where we stopped (21 Dec 2026, 13:00 IST)

### Done 21 Dec 2026
- **Pre-release check:** all 74 files in `sw.js` ASSETS exist with exact names (7.6 MB). Full headless play-through at 1366×768 and 844×390 (surface → crater → cave → level 2 → game over → restart) and a real offline reload: no errors.
  - Testing tip: `sw.js` skips its cache on `localhost`/`127.0.0.1` (`LOCAL_DEV`), so offline tests must use another host name (e.g. Chrome `--host-resolver-rules=MAP meteor.test 127.0.0.1` + `--unsafely-treat-insecure-origin-as-secure`). The install popup covers the first click unless `mtInstallDismissed` = 1.
- **privacy.html** rewritten for ads (old one: `_original-backup/privacy-old-2026-12-10.html`).
- **Dust devils:** only one on screen at a time, then a 3–6 s calm gap (`updateDevils` in main.js).
- **Rover engine sound off** everywhere (setting `roverenginesound` in index.html; also the dust-devil catch sound).
- `sw.js` → `meteor-treasure-v14`. MSIX version → **2026.1221.1.0**. Backups of main.js / index.html / sw.js in `_original-backup/before-2026-12-21/`.
- Git: pulled GitHub's 18 Dec commits, committed and pushed `3b1d3dc` "Web release + Store build 2026.1221.1.0" on `Version3`.
- GitHub Actions run #6 (**50749621271**) built `MeteorTreasure.msixbundle` 2026.1221.1.0 → uploaded to flight **Version 2 test** (validated; old 2026.1218.0.0 .msix removed) → **submitted, in certification** (21 Dec 12:55 IST). The runFullTrust question was not asked.

### Next steps, in order
1. **Website:** upload by FTP to `/meteortreasure/`: `index.html`, `manifest.json`, `privacy.html`, `js/main.js`, `js/licence.js`, `js/phaser.min.js`, `images/`, `sound/`, and **`sw.js` last**. Leave out `app/`, `_original-backup/`, Meshy folder, `.git`, `.github`, notes/README, `js/phaser.js`. The live site was still the 2016 Phaser 2 game (cache `meteor-treasure-v2`) on 21 Dec. Then: apply for H5 Games Ads; turn on Google's EEA/UK consent message (AdSense → Privacy & messaging); after approval set `LICENCE_ADS.testMode = false`, bump `CACHE_NAME`, upload again.
2. **Windows flight:** wait for the certification email (hours – 3 days). Install from the Store as `singh.rajkiran@hotmail.com` and play-test (window, sound, controls, cave, radio messages, game over).
3. Then the public update (§12 step 5): Start update → same .msixbundle, remove 2016 packages, Windows 10/11 Desktop only, price + Free trial 15 days, age rating, new 1920×1080 screenshots, description with "Try free for 15 days".
4. Still open: delete spare `app/windows-msix.yml` if not done; merge `Version3` into `main` when ready; surface gems still old art.

