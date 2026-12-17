// Copies the game (one folder up) into app/www, leaving out website-only and work files.
// Run before every build:  npm run copy
const fs = require('fs');
const path = require('path');

const GAME = path.resolve(__dirname, '..', '..');
const OUT = path.resolve(__dirname, '..', 'www');
const INCLUDE = ['index.html', 'privacy.html', 'js', 'images', 'sound'];
const SKIP = new Set(['sw.js', 'manifest.json', 'phaser.js']);   // website-only / unminified Phaser

function copy(src, dst) {
    const st = fs.statSync(src);
    if (st.isDirectory()) {
        fs.mkdirSync(dst, { recursive: true });
        for (const f of fs.readdirSync(src)) { if (!SKIP.has(f)) { copy(path.join(src, f), path.join(dst, f)); } }
    } else {
        fs.copyFileSync(src, dst);
    }
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const item of INCLUDE) { copy(path.join(GAME, item), path.join(OUT, item)); }

// cordova-plugin-purchase is loaded by Capacitor's native bridge; nothing to copy for it.
console.log('Game copied to', OUT);
