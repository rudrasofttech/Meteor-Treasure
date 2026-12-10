# Meteor Treasure — Project Notes & Handover

_Last updated: 10 December 2026_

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

### Release targets
1. **Web link** — ✅ live
2. **Android (Google Play)** — next, via PWABuilder (Trusted Web Activity). Owner already has a Google Play developer account.
3. **Microsoft Store** — via PWABuilder (MSIX). Individual accounts are free.
4. **iOS (later)** — via Capacitor (bundles files inside the app; plain PWA wrappers tend to be rejected by Apple). Needs a Mac or cloud build service + Apple Developer Program ($99/yr).

---

## 2. File structure

```
MeteorTreasure2/
├── index.html          page, loader overlay, rotate-device overlay, install popup, game settings (speeds, timings, gem chances)
├── js/main.js          all game code (Phaser 4 scenes: InitScene 'init' = loading + splash, MainScene 'main' = gameplay)
├── js/phaser.min.js    Phaser 4.2.1 library (do not edit)
├── js/phaser.js        OLD Phaser 2 library — no longer used, safe to delete
├── manifest.json       PWA manifest (relative paths, icons 192/512/maskable)
├── sw.js               service worker: offline cache list (ASSETS) + CACHE_NAME
├── privacy.html        privacy policy (no data collected) — used for store listings
├── README.md
├── PROJECT_NOTES.md    this file
├── .gitignore          ignores _original-backup/, .vscode/, Thumbs.db, desktop.ini
├── .nojekyll
├── images/             current game art (old style) + new icons
├── sound/              6 mp3 files
├── New Art From Meshy/ new art in progress (not yet used by the game)
└── _original-backup/   original index.html, main.js, manifest.json, sw.js before fixes (git-ignored)
```

### Current asset sizes (frame sizes used in `this.load.spritesheet`)
| Key | File | Frame size |
|---|---|---|
| rover | images/rover.png (1330×240, new art) | 95×120 — row 1 right (0–1 stand, 2–13 drive), row 2 left (14–15 stand, 16–27 drive) |
| rover-explode-right / -left | images/rover-explode-right.png / rover-explode-left.png (1140×120) | 95×120, 12 frames |
| sky-day / sky-night | images/sky-day.jpg / sky-night.jpg | 1366×768; painted ground band from row 670 is hidden under the ground |
| explode | images/Efx_Explosion_v02.png | 50×76 |
| dai (blue gem) | images/Sprites_BlueGem_42x50.png | 42×50 |
| reddai (red gem) | images/redgem-sprite.png | 44×50 |
| bomb (meteor) | images/Meteor_Sprites.png | 48×95 |
| left / right buttons | images/left.png / right.png | 98×103 / 99×102 |
| pause / play | images/pause.png / play.png | 76×79 / 77×77 |
| fullvolume / novolume | images/fullvolume.png / novolume.png | 77×77 |
| ground | images/Ground_1366x768.png | stretched to width, height 100×scale |

---

## 3. How the current game works

- **Design resolution** 1366×768; everything scales by `sf = min(width/1366, height/768)` — sizes **and speeds** (since the Phaser 4 port, so the game feels the same on every screen size). Phaser scale mode RESIZE; `layout()` repositions everything when the screen size changes. Landscape only (portrait shows a "rotate device" overlay).
- **Scenes:** `init` (loads assets, creates all animations, splash screen, tap/any key to start) → `main` (gameplay) → game-over popup → tap / Space / Enter restarts `main` (after a 0.6 s delay so a held finger doesn't restart instantly).
- **Controls:** keyboard left/right arrows (or A/D); P or Esc pauses; touch = hold left or right half of the screen (touches that start on the top-right HUD are ignored). On touch devices (`runningdevice == "mobile"`) semi-transparent arrow guides are shown.
- **Settings in index.html:** `meteorspawnms` 350, `meteoracceleration` 200 (+`meteoraccincreaserate` 5 per meteor up to `maxmeteoracceleration` 2000), `meteorspeed` 50, `roverdefaultspeed` 300 + score capped at `rovermaxspeed` 450, `gemchance` 0.2, `redgemshare` 0.2 (so 16% blue = 1 pt, 4% red = 10 pts), `dayduration` / `nightduration` 30 s, `skyfadeduration` 6 s.
- **Day/night:** night sky underneath, day sky on top; a looping tween fades the day sky out and back in. Ground and rover are tinted slightly darker at night (`applyDayNight`). Starts in daytime.
- **Drawing order** is fixed with the `DEPTH` table at the top of main.js: sky 0, ground 1, gems 3, explosions 4, rover 5, meteors 6, dirt line 7 (in front, so things look like they sit in the soil), HUD 10+, game-over popup 20+.
- **Hit boxes** are a little smaller than the pictures (rover 70×96, meteor = rock only 34×44) so hits feel fair.
- **One meteor hit = game over.** Camera shake, rover plays `explode-right` / `explode-left` (new art, 12 frames at 10 fps), then the score popup.
- **Sound:** mute uses Phaser's global mute (`this.sound.mute`), saved as `localStorage.volume`.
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

### Pending small tasks
- [ ] **privacy.html still contains the placeholder `[your email address]`** — replace before any store submission.
- [ ] `https://www.rudrasofttech.com/.well-known/assetlinks.json` does not exist yet (created during Android packaging, see §6).

---

## 5. Release rules (must follow on every update)

1. **Every new file the game loads must be added to the `ASSETS` list in `sw.js`, spelled exactly as the real file name (capital letters matter).** One wrong or missing name breaks offline play completely.
2. **Change `CACHE_NAME` in `sw.js` on every upload** (`meteor-treasure-v2` → `v3` → `v4` …), otherwise players keep the old cached files.
3. **Spritesheet frame sizes must divide the image exactly** (image width = columns × frame width, height = rows × frame height), with no padding or gaps.
4. Prefer lowercase file names with hyphens and no spaces for all new assets.
5. Keep images small (frames near their on-screen size; compress PNGs). Current heavy files: Rover_Sprites.png 1 MB, Sci Fi theme 4.mp3 1.5 MB.
6. Push changes: `git add .` → `git commit -m "message"` → `git push`. The store apps load the website, so **web updates reach Android/Windows players automatically** — no new store upload is needed unless the manifest, app name or icons change.

---

## 6. Store release plan (next steps)

### Android (Google Play) — via PWABuilder
1. pwabuilder.com → enter `https://www.rudrasofttech.com/meteortreasure/` → Package for stores → Android → Generate.
2. Options: **Package ID** `com.rudrasofttech.meteortreasure` (permanent), **Host** `www.rudrasofttech.com` (keep www), **Start URL** `/meteortreasure/index.html`, Display fullscreen, Orientation landscape, Signing key: create new.
3. Download the zip: `.aab` (upload to Play), `assetlinks.json`, signing key + passwords. **Back up the signing key and passwords** — without them the app can never be updated.
4. Upload `assetlinks.json` to `https://www.rudrasofttech.com/.well-known/assetlinks.json` (domain root, not the game folder).
5. Play Console: create app, upload `.aab` to Closed testing (or Internal testing if no tester requirement).
6. Play Console → Test and release → App integrity → App signing: copy Google's **SHA-256 fingerprint** and add it to `assetlinks.json` alongside PWABuilder's (otherwise the app shows a browser address bar).
7. Listing: privacy URL `https://www.rudrasofttech.com/meteortreasure/privacy.html`; Data safety = no data collected/shared; Ads = none; content rating questionnaire; target audience 13+ recommended (under-13 triggers Families policy). Graphics: 512×512 icon (`images/icon-512.png`), 1024×500 feature graphic, 2+ screenshots.
8. **Unknown — owner to check:** whether the Play account is *personal created after 13 Nov 2023* (then a closed test with **12+ testers opted in for 14 continuous days** is required before production; aim for 15–20 active testers) or organization/older (no requirement). Check in Play Console → Settings → Developer account.
9. Claude offered to create the 1024×500 feature graphic and store screenshots.

### Microsoft Store
PWABuilder → Windows → MSIX package → upload in Partner Center. Free individual account; no tester requirement.

### iOS (later)
Wrap with Capacitor, bundling game files locally. Needs Mac/cloud build + Apple Developer Program.

**Decision noted:** owner chose to make game changes (new art + new gameplay) **before** packaging for stores. Alternative still open: publish the current version now and ship the cave update later as an automatic web update (this would start the 14-day Play test clock earlier).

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
- [ ] Exact trigger for opening the cave (time survived, number of gems, or number of meteor impacts) and cave run length.

---

## 8. New art inventory (`New Art From Meshy/`) — reviewed

| File | Size | Status |
|---|---|---|
| `Rover_Sprites-Standing-Driving-v2.png` | 1330×240 = 14 cols × 2 rows of **95×120** | ✅ Ready. Row 1 (frames 0–13) faces **right**, row 2 (frames 14–27) faces **left**. In each row: first 2 frames standing (red light), next 12 driving (green light, wheels turning). Same frame size as the old rover → drop-in. No explosion frames. Slightly soft at full zoom — optional 2× version (190×240) for crisp phone screens. |
| `Rover_Sprites-Idle.png` | 190×240 = 2×2 of 95×120 | Duplicate of the standing frames — not needed. |
| `rover-explode.png` | 1140×120 = 12 × 95×120 | ✅ In game as `images/rover-explode-right.png`. |
| `rover-explode-left.png` | 1140×120 = 12 × 95×120 | ✅ In game as `images/rover-explode-left.png` (extra left-facing version made by owner). |
| `rover-jump.png` | 570×120 = 6 × 95×120 | ✅ Checked, correct grid. Not used yet — for the cave runner. |
| `Meteor-Treasure-BG-Open-Sky.jpg` | 1366×768 | ✅ Ready. New night sky (Earth, stars, mesas). Blue-grey band at the bottom is covered by the ground. |
| `Meteor-Treasure-BG-Open-Sky-Daylight.jpg` | 1366×768 | ✅ Ready. Day sky; mountains line up with the night version → smooth crossfade possible. |
| `Meteor-Treasure-BG-Cave-Runner.jpg` | 1366×768 | ⚠️ Floor is painted into the image and the left/right edges don't match (visible seam when repeated). Usable as a static backdrop for the prototype; replace with floor-less seamless layers (#12–14) + separate floor tile (#15). |

### Next coding step
Surface game wiring is done (§4). Next: build the cave runner prototype with placeholder shapes.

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

**2. `rover-jump.png`** — 6 frames × 95×120 = 570×120
```
2D cartoon game sprite sheet of the same yellow Mars rover from the reference image, facing right, jumping. 6 frames in one horizontal row, each frame exactly 95x120 pixels, total image 570x120. Frame 1: crouch, body squashed down, treads compressed. Frame 2: launch, body stretched upward. Frame 3: rising, wheels tucked. Frame 4: peak of jump, happy excited eyes. Frame 5: falling, wheels reaching down. Frame 6: landing squash with small dust puff. Rover stays centered horizontally in every frame. Flat cel-shaded cartoon style matching the reference, transparent background, no text, no gaps between frames.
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
| — | Rover standing/driving (v2) | ✅ received |
| — | Night sky, day sky | ✅ received |
| — | Cave background (floor baked in) | ⚠️ received, replace with #12–15 |
| 1 | rover-explode (+ left version) | ✅ received, in game |
| 2 | rover-jump | ✅ received (for cave) |
| 3 | rover-hurt | ⬜ |
| 4 | rover-drive-hd (optional) | ⬜ |
| 5 | meteor | ⬜ |
| 6 | meteor-impact | ⬜ |
| 7 | gem-blue | ⬜ |
| 8 | gem-red | ⬜ |
| 9 | gem-purple | ⬜ |
| 10 | surface-ground | ⬜ |
| 11 | cave-entrance | ⬜ |
| 12 | cave-bg-far | ⬜ |
| 13 | cave-bg-mid | ⬜ |
| 14 | cave-bg-near | ⬜ |
| 15 | cave-floor | ⬜ |
| 16 | cave-platform | ⬜ |
| 17 | stalactite | ⬜ |
| 18 | lava-pit | ⬜ |
| 19 | boulder | ⬜ |
| 20 | crystal-spikes | ⬜ |
| 21 | crystal-bat | ⬜ |
| 22 | cave-crawler-walk | ⬜ |
| 23 | cave-crawler-squashed | ⬜ |
| 24 | enemy-poof | ⬜ |
| 25 | powerup-shield | ⬜ |
| 26 | powerup-magnet | ⬜ |
| 27 | powerup-speed | ⬜ |
| 28 | shield-bubble | ⬜ |
| 29 | heart | ⬜ |
| 30 | btn-jump | ⬜ |

---

## 10. Suggested next steps (in order)

1. ~~Decide Phaser version~~ ✅ Phaser 4.2.1.
2. ~~Wire new rover + day/night + explosion into the surface game~~ ✅ done — **owner tests locally on a phone and pushes.**
3. Claude builds the **cave runner prototype with placeholder shapes** (auto-run, jump, stalactites, gaps, gems, link from surface); owner tests feel on phone.
4. Generate Meshy art in priority order (#1, #10, then #12–16, then the rest); Claude checks each sheet and swaps it in.
5. Fill in privacy email; bump `CACHE_NAME`; push.
6. Android packaging (§6), Microsoft Store, then iOS.

## 11. Notes for Claude when resuming
- Ask the owner to connect the folder `C:\Raj Kiran Singh\Games\PWA\MeteorTreasure2` (desktop app → Add folder) if it isn't connected; read files from there, write changes back there.
- Owner pushes to GitHub himself from VS Code (GitHub is not linked to Claude). Give him the git commands when changes are ready.
- Before writing changes, keep originals safe (backup copy) and test in a headless browser with all assets (serve from a sub-folder to mimic `/meteortreasure/`), including an offline reload check.
- Re-check the art checklist (§9) against the contents of `images/` and `New Art From Meshy/` and update this file's checklist and "Last updated" date at the end of each session.
