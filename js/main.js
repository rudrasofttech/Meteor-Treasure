// Meteor Treasure — Phaser 4
// Scenes:
//   'init' = loading + splash screen
//   'main' = surface: dodge meteors, collect gems, day/night. After a while the ground cracks open into a cave.
//   'cave' = cave runner: rover drives on its own over a generated bumpy floor; player hops/jumps over stalagmites,
//            lava and boulders or RAMs through them while the cave collapses behind. Then back to the surface, one level harder.
//   'hud'  = buttons, score, hearts, messages and the game-over popup; runs on top of 'main' and 'cave'.
// Tunable values (speeds, timings, chances) live at the top of index.html.

var DESIGN_W = 1366;
var DESIGN_H = 768;
var SKY_GROUND_ROW = 670;   // row in the sky images where the painted ground band starts (kept hidden under the ground)
var GROUND_SOIL_ROW = 14;   // row in surface-ground.png where the soil starts (rows above are the jagged edge)
var CRATER_SCALE = 1.5;     // size of the bottomless crater on the surface (crater-open.png frames are 640x320)
var CRATER_GROUND = 96;     // row of the ground surface in crater-open.png / crater-front.png
var CRATER_PIT_X = 385;     // x of the bottom of the pit in those frames (the pit leans a little right)
var CRATER_RIM_L = 112, CRATER_RIM_R = 532;   // where the pit opening starts on the left and right

// Fixed drawing order (higher = drawn on top), so every browser stacks things the same way
// Messages relayed from Earth when the big meteor cracks the ground open (one is picked at random)
var GROUND_CONTROL_MSGS = [
    'Rover, do you copy? Big impact on our screens\u2026 you\'re OK? Great. Now get in that cave!'
];

// Weather warning from Earth the first time a dust devil shows up
var DUST_DEVIL_MSG = 'Rover, weather is getting worse up there. Dust devils spotted near you \u2014 steer clear, they\'ll spin you round and make you dizzy!';

var DEPTH = {
    sky: 0, ground: 1, entrance: 2, gem: 3, explosion: 4, rover: 5, meteor: 6, lip: 7, banner: 8,
    caveFar: -3, caveMid: -2, stalag: 0, lava: 0.5, floor: 1, boulder: 3, effect: 6, ceiling: 7, wall: 8, exitGlow: 9,
    hud: 10, hudText: 11, popup: 20, popupText: 21
};

// State of the current run (survives the switch between surface and cave)
var run = { score: 0, level: 0, hearts: 3, startHigh: 0, highscoreShown: false };
var music = null;

function isMuted() { return localStorage.volume == 0; }
function highScore() { return parseInt(localStorage.highscore, 10) || 0; }

function playMusic(scene) {
    if (!music) { music = scene.sound.add('gameplay', { loop: true, volume: 0.3 }); }
    if (music.isPaused) { music.resume(); } else if (!music.isPlaying) { music.play(); }
}
function pauseMusic() { if (music && music.isPlaying) { music.pause(); } }
function resumeMusic() { if (music && music.isPaused) { music.resume(); } }
function stopMusic() { if (music) { music.stop(); } }

function newRun() {
    run.score = 0;
    run.level = 0;
    run.hearts = cavehearts;
    run.startHigh = highScore();
    run.highscoreShown = false;
}

function addScore(n) {
    run.score += n;
    if (run.score > highScore()) {
        localStorage.highscore = run.score;
        if (!run.highscoreShown && run.startHigh > 0) {
            run.highscoreShown = true;
            game.events.emit('hud-notify', 'New Highscore!');
        }
    }
    game.events.emit('hud-score');
}

// Tell the HUD which scene is playing ('surface' or 'cave') so it shows the right buttons
function setHudMode(mode, sceneKey) {
    game.registry.set('hudMode', mode);
    game.registry.set('hudScene', sceneKey);
    game.events.emit('hud-mode');
}

// Screen area of the top-right buttons; touches that start there don't steer or jump
function inHudZone(p) {
    var z = game.registry.get('hudZone'), z2 = game.registry.get('hudZone2');
    return (z ? z.contains(p.downX, p.downY) : false) || (z2 ? z2.contains(p.downX, p.downY) : false);
}

// ---------------------------------------------------------------------------
// Splash / loading scene
// ---------------------------------------------------------------------------
class InitScene extends Phaser.Scene {
    constructor() { super('init'); }

    preload() {
        var L = this.load;
        var sheet = function (key, file, w, h) { L.spritesheet(key, 'images/' + file, { frameWidth: w, frameHeight: h }); };
        L.image('splashscreen', 'images/Splash-Screen.jpg');
        // Surface
        L.image('sky-day', 'images/sky-day.jpg');
        L.image('sky-night', 'images/sky-night.jpg');
        L.image('surface-ground', 'images/surface-ground.png');
        L.image('surface-ground-lip', 'images/surface-ground-lip.png');
        L.spritesheet('crater-open', 'images/crater-open.png', { frameWidth: 640, frameHeight: 320, spacing: 4 });   // 4 px gaps stop frame edges bleeding
        L.image('crater-front', 'images/crater-front.png');
        sheet('blast-fireball', 'blast-fireball.png', 256, 256);
        sheet('blast-smoke', 'blast-smoke.png', 192, 192);
        sheet('blast-column', 'blast-column.png', 128, 384);
        sheet('blast-shockwave', 'blast-shockwave.png', 512, 128);
        sheet('dust-devil', 'dust-devil.png', 128, 256);
        sheet('particles', 'particles.png', 32, 32);
        sheet('meteor', 'meteor.png', 64, 128);
        sheet('meteor-impact', 'meteor-impact.png', 128, 128);
        sheet('dai', 'Sprites_BlueGem_42x50.png', 42, 50);
        sheet('reddai', 'redgem-sprite.png', 44, 50);
        // Rover
        sheet('rover', 'rover.png', 95, 120);
        sheet('rover-explode-right', 'rover-explode-right.png', 95, 120);
        sheet('rover-explode-left', 'rover-explode-left.png', 95, 120);
        sheet('rover-hurt', 'rover-hurt.png', 95, 120);
        sheet('rover-jump', 'rover-jump.png', 95, 120);
        sheet('rover-ram', 'rover-ram.png', 140, 120);
        // Cave
        L.image('cave-bg-far', 'images/cave-bg-far.jpg');
        L.image('cave-bg-mid', 'images/cave-bg-mid.png');
        L.image('cave-ceiling', 'images/cave-ceiling.png');
        L.image('cave-ground-fill', 'images/cave-ground-fill.png');
        L.image('cave-ground-crust', 'images/cave-ground-crust.png');
        sheet('stalagmite', 'stalagmite.png', 96, 192);
        sheet('stalagmite-smash', 'stalagmite-smash.png', 192, 192);
        sheet('stalagmite-root', 'stalagmite-root.png', 192, 96);
        sheet('lava-surface', 'lava-surface.png', 256, 128);
        sheet('collapse-wall', 'collapse-wall.png', 384, 768);
        sheet('boulder', 'boulder.png', 128, 128);
        sheet('gem-blue', 'gem-blue.png', 64, 64);
        sheet('gem-red', 'gem-red.png', 64, 64);
        sheet('gem-purple', 'gem-purple.png', 64, 64);
        sheet('gem-burst', 'gem-burst.png', 96, 96);
        sheet('dust-cloud', 'dust-cloud.png', 128, 128);
        sheet('rock-chunks', 'rock-chunks.png', 48, 48);
        sheet('lava-splash', 'lava-splash.png', 128, 192);
        sheet('lava-bubble', 'lava-bubble.png', 64, 64);
        sheet('rover-crushed', 'rover-crushed.png', 160, 160);
        sheet('btn-ram', 'btn-ram.png', 128, 128);
        sheet('collapse-icons', 'collapse-icons.png', 64, 64);
        // HUD
        sheet('heart', 'heart.png', 64, 64);
        sheet('btn-jump', 'btn-jump.png', 128, 128);
        L.image('scorepanel', 'images/score-panel.png');
        L.image('scorepopup', 'images/Popup.png');
        L.image('left', 'images/left.png');
        L.image('right', 'images/right.png');
        L.image('pause', 'images/pause.png');
        L.image('play', 'images/play.png');
        L.image('fullvolume', 'images/fullvolume.png');
        L.image('novolume', 'images/novolume.png');
        // Sound
        L.audio('rovermoving', 'sound/Rover moving new 3.mp3');
        L.audio('gameplay', 'sound/Sci Fi theme 4.mp3');
        L.audio('gameend', 'sound/Game ending.mp3');
        L.audio('collectinggem', 'sound/Gem Collecting 3.mp3');
        L.audio('explosionsound', 'sound/Explosion 2.mp3');
        L.audio('startbutton', 'sound/Start button.mp3');

        L.on('progress', function (value) {
            var el = document.getElementById('loader-progress');
            if (el) { el.textContent = Math.round(value * 100) + '%'; }
        });
    }

    create() {
        var loader = document.getElementById('loader');
        if (loader) { loader.style.display = 'none'; }

        this.sound.mute = isMuted();
        this.createAnimations();
        this.makeParticleTextures();

        this.splash = this.add.image(0, 0, 'splashscreen').setOrigin(0.5);
        var hint = runningdevice == 'mobile'
            ? 'Tap LEFT or RIGHT side of screen to move Rover.'
            : 'Use LEFT & RIGHT arrow keys to move Rover.';
        this.hint = this.add.text(0, 0, hint, {
            fontFamily: 'Arial', fontStyle: 'bold', color: '#ffffff', align: 'center'
        }).setOrigin(0.5).setAlpha(0);

        this.layout();
        this.scale.on('resize', this.layout, this);
        this.events.once('shutdown', function () { this.scale.off('resize', this.layout, this); }, this);

        var started = false;
        Licence.menuShown(true);
        var start = function () {
            if (started) { return; }
            started = true;
            Licence.menuShown(false);
            Licence.beforePlay(begin.bind(this));
        };
        var begin = function () {
            this.sound.play('startbutton');
            this.tweens.add({
                targets: this.hint, alpha: 1, duration: 3000,
                onComplete: function () {
                    newRun();
                    this.scene.launch('hud');
                    this.scene.start('main', { level: 0 });
                }, callbackScope: this
            });
        };
        this.input.once('pointerdown', start, this);
        this.input.keyboard.once('keydown', start, this);
    }

    layout() {
        var w = this.scale.width, h = this.scale.height;
        var ratio = splashscreenwidth / splashscreenheight;
        var sw = (w / h > ratio) ? h * ratio : w;
        this.splash.setPosition(w / 2, h / 2).setDisplaySize(sw, sw / ratio);
        var fontSize = Math.round(Math.min(w / 28, 45));
        this.hint.setFontSize(fontSize).setWordWrapWidth(w * 0.9).setPosition(w / 2, Math.round(h * 0.06));
    }

    // Animations are global in Phaser, so they are created once here
    createAnimations() {
        var a = this.anims;
        var make = function (key, sheet, from, to, rate, repeat) {
            a.create({ key: key, frames: a.generateFrameNumbers(sheet, { start: from, end: to }), frameRate: rate, repeat: repeat });
        };
        // Rover sheet: row 1 faces right (0-1 standing, 2-13 driving), row 2 faces left (14-15 standing, 16-27 driving)
        make('stand-right', 'rover', 0, 1, 2, -1);
        make('drive-right', 'rover', 2, 13, 18, -1);
        make('stand-left', 'rover', 14, 15, 2, -1);
        make('drive-left', 'rover', 16, 27, 18, -1);
        make('explode-right', 'rover-explode-right', 0, 11, 10, 0);
        make('explode-left', 'rover-explode-left', 0, 11, 10, 0);
        make('hurt', 'rover-hurt', 0, 3, 12, 0);
        make('jump-rise', 'rover-jump', 0, 1, 8, -1);
        make('jump-fall', 'rover-jump', 2, 3, 8, -1);
        make('land', 'rover-jump', 4, 5, 14, 0);
        // Surface
        make('meteor-fall', 'meteor', 0, 5, 12, -1);
        make('meteor-impact', 'meteor-impact', 0, 11, 24, 0);
        make('crater-open', 'crater-open', 0, 5, 7, 0);
        make('blast-fireball', 'blast-fireball', 0, 7, 9, 0);
        make('blast-smoke', 'blast-smoke', 0, 7, 2.6, 0);
        make('blast-column', 'blast-column', 0, 5, 12, -1);
        make('blast-shockwave', 'blast-shockwave', 0, 5, 10, 0);
        make('dust-devil', 'dust-devil', 0, 7, 14, -1);
        make('sparkle', 'dai', 1, 23, 12, -1);
        make('redsparkle', 'reddai', 1, 17, 12, -1);
        // Cave
        make('ram-start', 'rover-ram', 0, 1, 14, 0);
        make('ram-loop', 'rover-ram', 2, 5, 16, -1);
        make('gem-blue-spin', 'gem-blue', 0, 7, 10, -1);
        make('gem-red-spin', 'gem-red', 0, 7, 10, -1);
        make('gem-burst', 'gem-burst', 0, 5, 18, 0);
        make('dust-puff', 'dust-cloud', 0, 5, 14, 0);
        make('lava-splash', 'lava-splash', 0, 7, 16, 0);
        make('lava-bubble', 'lava-bubble', 0, 5, 10, 0);
        make('rover-crushed', 'rover-crushed', 0, 9, 11, 0);
        make('purplesparkle', 'gem-purple', 0, 7, 10, -1);
        make('boulder-roll', 'boulder', 0, 7, 14, -1);
        make('stal-smash', 'stalagmite-smash', 0, 7, 18, 0);
        make('collapse', 'collapse-wall', 0, 5, 10, -1);
    }

    // Small particle shapes drawn in code (to be replaced by Meshy particles.png later)
    makeParticleTextures() {
        if (this.textures.exists('particles')) {
            // particles.png: 0 glow dot, 1 sparkle, 2 spark streak, 3 ember, 4 lava drop, 5 dust, 6 pebble, 7 crystal shard
            var src = this.textures.get('particles').getSourceImage(), tx = this.textures;
            var cut = function (key, frame, sx, sy, sw, sh, w, h) {
                if (tx.exists(key)) { tx.remove(key); }
                var t = tx.createCanvas(key, w, h);
                t.getContext().drawImage(src, frame * 32 + sx, sy, sw, sh, 0, 0, w, h);
                t.refresh();
            };
            cut('p-dot', 0, 0, 0, 32, 32, 32, 32);
            cut('p-sparkle', 1, 0, 0, 32, 32, 24, 24);
            cut('p-spark', 2, 2, 12, 28, 8, 24, 6);
            cut('p-ember', 3, 4, 4, 24, 24, 16, 16);
            cut('p-drop', 4, 4, 2, 24, 28, 14, 16);
            cut('p-dust', 5, 0, 0, 32, 32, 48, 48);
            cut('p-pebble', 6, 2, 4, 28, 24, 16, 14);
            cut('p-shard', 7, 6, 3, 20, 26, 12, 16);
            return;
        }
        var g = this.add.graphics();
        var make = function (key, w, h, draw) { g.clear(); draw(g); g.generateTexture(key, w, h); };
        make('p-dot', 32, 32, function (g) {
            for (var r = 16; r > 0; r -= 1) { g.fillStyle(0xffffff, 0.06 + 0.5 * Math.pow(1 - r / 16, 2)); g.fillCircle(16, 16, r); }
        });
        make('p-spark', 24, 6, function (g) { g.fillStyle(0xffffff, 0.5); g.fillRoundedRect(0, 0, 24, 6, 3); g.fillStyle(0xffffff, 1); g.fillRoundedRect(4, 1.5, 16, 3, 1.5); });
        make('p-sparkle', 24, 24, function (g) {
            g.fillStyle(0xffffff, 1);
            g.fillTriangle(12, 0, 14.5, 12, 9.5, 12); g.fillTriangle(12, 24, 14.5, 12, 9.5, 12);
            g.fillTriangle(0, 12, 12, 9.5, 12, 14.5); g.fillTriangle(24, 12, 12, 9.5, 12, 14.5);
            g.fillCircle(12, 12, 3);
        });
        make('p-ember', 16, 16, function (g) {
            g.fillStyle(0xff7a1a, 0.35); g.fillCircle(8, 8, 8); g.fillStyle(0xffb030, 0.8); g.fillCircle(8, 8, 4.5); g.fillStyle(0xfff0a0, 1); g.fillCircle(8, 8, 2.2);
        });
        make('p-drop', 16, 16, function (g) {
            g.fillStyle(0x2b1b33, 1); g.fillCircle(8, 8, 7); g.fillStyle(0xff7a1a, 1); g.fillCircle(8, 8, 5.3); g.fillStyle(0xffd23f, 1); g.fillCircle(6.5, 6.5, 2.2);
        });
        make('p-dust', 48, 48, function (g) {
            for (var r = 24; r > 0; r -= 2) { g.fillStyle(0xffffff, 0.05 + 0.25 * (1 - r / 24)); g.fillCircle(24, 24, r); }
        });
        make('p-pebble', 16, 16, function (g) {
            g.fillStyle(0x2b1b33, 1); g.fillPoints([{ x: 3, y: 5 }, { x: 8, y: 1 }, { x: 14, y: 4 }, { x: 15, y: 11 }, { x: 9, y: 15 }, { x: 2, y: 12 }], true);
            g.fillStyle(0xb5654a, 1); g.fillPoints([{ x: 5, y: 5.5 }, { x: 8, y: 3 }, { x: 12.5, y: 5 }, { x: 13, y: 10.5 }, { x: 9, y: 13 }, { x: 4, y: 11 }], true);
            g.fillStyle(0xd98c5f, 1); g.fillRect(6, 5, 3, 2);
        });
        make('p-shard', 12, 16, function (g) { g.fillStyle(0xffffff, 1); g.fillTriangle(6, 0, 11, 8, 6, 16); g.fillTriangle(6, 0, 1, 8, 6, 16); });
        g.destroy();
    }
}

// ---------------------------------------------------------------------------
// HUD: score, hearts, pause, volume, touch guides, messages, game-over popup
// ---------------------------------------------------------------------------
class HudScene extends Phaser.Scene {
    constructor() { super('hud'); }

    create() {
        this.paused = false;
        this.gameOver = false;

        this.hearts = [0, 1, 2].map(function () { return this.add.image(0, 0, 'heart', 0).setOrigin(0, 0).setDepth(DEPTH.hud); }, this);
        this.scorepanel = this.add.image(0, 0, 'scorepanel').setOrigin(0, 0).setDepth(DEPTH.hud);
        this.labelScore = this.add.text(0, 0, '', { fontFamily: 'Trebuchet MS, Verdana, Comic Sans MS', color: '#ffffff' }).setDepth(DEPTH.hudText);
        this.pauseBtn = this.add.image(0, 0, 'pause').setOrigin(0, 0).setDepth(DEPTH.hud).setInteractive({ useHandCursor: true });
        this.playBtn = this.add.image(0, 0, 'play').setOrigin(0, 0).setDepth(DEPTH.hud).setVisible(false);
        this.volOnBtn = this.add.image(0, 0, 'fullvolume').setOrigin(0, 0).setDepth(DEPTH.hud).setInteractive({ useHandCursor: true });
        this.volOffBtn = this.add.image(0, 0, 'novolume').setOrigin(0, 0).setDepth(DEPTH.hud).setInteractive({ useHandCursor: true });
        this.notify = this.add.text(0, 0, '', { fontFamily: 'Arial', fontStyle: 'bold', color: '#ffffff', align: 'center' })
            .setOrigin(0.5).setAlpha(0).setDepth(DEPTH.hudText);
        this.banner = this.add.text(0, 0, '', {
            fontFamily: 'Trebuchet MS, Arial', fontStyle: 'bold', color: '#ffe066', align: 'center',
            stroke: '#3a1a00', strokeThickness: 8
        }).setOrigin(0.5).setAlpha(0).setDepth(DEPTH.hudText);
        this.pausedText = this.add.text(0, 0, 'PAUSED\nTap or press P to continue', {
            fontFamily: 'Arial', fontStyle: 'bold', color: '#ffffff', align: 'center', stroke: '#000000', strokeThickness: 6
        }).setOrigin(0.5).setVisible(false).setDepth(DEPTH.hudText);
        // "CAVE" bar (surface only): fills up until the cave opens
        this.caveBarBg = this.add.rectangle(0, 0, 10, 10, 0x1a0800, 0.85).setOrigin(0, 0).setStrokeStyle(4, 0xffd23f).setDepth(DEPTH.hud);
        this.caveBarFill = this.add.rectangle(0, 0, 10, 10, 0xff8c00).setOrigin(0, 0).setDepth(DEPTH.hud);
        this.caveBarText = this.add.text(0, 0, 'CAVE', {
            fontFamily: 'Impact, "Arial Black", Arial', fontStyle: 'bold', color: '#fff36b',
            stroke: '#3a1200', strokeThickness: 6
        }).setOrigin(0.5).setShadow(2, 3, '#000000', 4, true, true).setDepth(DEPTH.hudText);
        this.caveProgress = 0;
        // Collapse meter (cave only): how close the cave-in is behind the rover
        this.collBg = this.add.rectangle(0, 0, 10, 10, 0x140a10, 0.75).setOrigin(0, 0).setStrokeStyle(2, 0xff9a4a).setDepth(DEPTH.hud);
        this.collFill = this.add.rectangle(0, 0, 10, 10, 0xff7a1a).setOrigin(0, 0).setDepth(DEPTH.hud);
        this.collText = this.add.text(0, 0, 'COLLAPSE', { fontFamily: 'Arial', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setDepth(DEPTH.hudText);
        this.danger = 0;
        this.dangerHits = 0;
        // Ram button (cave only): tap it, swipe right, or press -> / SHIFT; ring shows the recharge
        this.ramImg = this.add.image(0, 0, 'btn-ram', 0).setDepth(DEPTH.hud);
        this.ramGfx = this.add.graphics().setDepth(DEPTH.hud + 0.5);
        this.collIconRock = this.add.image(0, 0, 'collapse-icons', 1).setDepth(DEPTH.hudText);
        this.collIconRover = this.add.image(0, 0, 'collapse-icons', 0).setDepth(DEPTH.hudText);
        this.ramLabel = this.add.text(0, 0, runningdevice == 'mobile' ? 'SWIPE \u2192' : '\u2192 / SHIFT', {
            fontFamily: 'Arial', fontStyle: 'bold', color: '#ffffff', stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5, 0).setDepth(DEPTH.hudText);
        this.ramZone = this.add.zone(0, 0, 10, 10).setOrigin(0.5).setDepth(DEPTH.hud).setInteractive({ useHandCursor: true });
        this.ramZone.on('pointerdown', function () { if (!this.paused && this.mode === 'cave') { game.events.emit('cave-ram'); } }, this);
        this.ramState = 'ready';
        this.ramP = 1;
        this.popup = this.add.image(0, 0, 'scorepopup').setOrigin(0.5).setDepth(DEPTH.popup).setVisible(false);
        this.popupText = this.add.text(0, 0, '0', { fontFamily: 'Trebuchet MS, Impact, Arial', color: '#ffffff', align: 'center' })
            .setOrigin(0.5).setDepth(DEPTH.popupText).setVisible(false);

        if (runningdevice == 'mobile') {
            // Visual guides only: on the surface hold the left/right half; in the cave tap anywhere to jump
            this.leftGuide = this.add.image(0, 0, 'left').setOrigin(0, 1).setAlpha(0.5).setDepth(DEPTH.hud);
            this.rightGuide = this.add.image(0, 0, 'right').setOrigin(1, 1).setAlpha(0.5).setDepth(DEPTH.hud);
            this.jumpGuide = this.add.image(0, 0, 'btn-jump', 0).setOrigin(1, 1).setAlpha(0.7).setDepth(DEPTH.hud);
        }

        this.pauseBtn.on('pointerup', function () { if (!this.paused) { this.setPaused(true); } }, this);
        this.volOnBtn.on('pointerup', function () { this.setMuted(true); }, this);
        this.volOffBtn.on('pointerup', function () { this.setMuted(false); }, this);
        // Any tap resumes (the pause button acts on pointer-up, so the same tap can't resume)
        this.input.on('pointerdown', function () { if (this.paused) { this.setPaused(false); } }, this);
        this.input.keyboard.on('keydown-P', function () { this.setPaused(!this.paused); }, this);
        this.input.keyboard.on('keydown-ESC', function () { this.setPaused(!this.paused); }, this);

        var ge = game.events;
        ge.on('hud-mode', this.applyMode, this);
        ge.on('hud-score', this.updateScore, this);
        ge.on('hud-hearts', this.updateHearts, this);
        ge.on('hud-notify', this.showNotify, this);
        ge.on('hud-banner', this.showBanner, this);
        ge.on('hud-jump', this.setJumpPressed, this);
        ge.on('hud-gameover', this.showGameOver, this);
        ge.on('hud-cave', this.setCaveProgress, this);
        ge.on('hud-collapse', this.setCollapse, this);
        ge.on('hud-ram', this.setRam, this);
        ge.on('hud-radio', this.showRadio, this);
        this.events.once('shutdown', function () {
            ['hud-mode', 'hud-score', 'hud-hearts', 'hud-notify', 'hud-banner', 'hud-jump', 'hud-gameover', 'hud-cave', 'hud-collapse', 'hud-ram', 'hud-radio'].forEach(function (e) { ge.off(e, null, this); }, this);
            this.scale.off('resize', this.layout, this);
        }, this);

        this.scale.on('resize', this.layout, this);
        this.applyMode();
    }

    applyMode() {
        this.mode = game.registry.get('hudMode') || 'surface';
        this.sceneKey = game.registry.get('hudScene') || 'main';
        this.gameOver = false;
        this.paused = false;
        this.popup.setVisible(false);
        this.popupText.setVisible(false);
        this.pausedText.setVisible(false);
        this.scorepanel.setVisible(true);
        this.labelScore.setVisible(true);
        this.pauseBtn.setVisible(true);
        this.playBtn.setVisible(false);
        this.updateVolumeButtons();
        if (this.leftGuide) {
            this.leftGuide.setVisible(this.mode === 'surface');
            this.rightGuide.setVisible(this.mode === 'surface');
            this.jumpGuide.setVisible(this.mode === 'cave');
        }
        this.caveProgress = 0;
        this.danger = 0;
        this.dangerHits = 0;
        this.ramState = 'ready';
        this.ramP = 1;
        this.updateScore();
        this.updateHearts();
        this.layout();
    }

    caveUiVisible() { return this.mode === 'cave' && !this.gameOver; }

    setCollapse(danger, hits) {
        this.danger = danger;
        this.dangerHits = hits;
        this.drawCollapse();
    }

    drawCollapse() {
        var show = this.caveUiVisible() && !!this.collBar;
        this.collBg.setVisible(show);
        this.collFill.setVisible(show && this.danger > 0.01);
        this.collText.setVisible(show);
        this.collIconRock.setVisible(show);
        this.collIconRover.setVisible(show);
        if (!show) { return; }
        var b = this.collBar;
        this.collFill.setSize(Math.max(1, (b.w - 4) * this.danger), b.h - 4);
        var hot = this.dangerHits > 0;
        var pulse = hot ? 0.6 + 0.4 * Math.abs(Math.sin(this.time.now / 140)) : 1;
        this.collFill.setFillStyle(hot ? 0xff3030 : (this.danger > 0.6 ? 0xff5a1a : 0xff9a3a), pulse);
        this.collText.setText(hot ? 'DANGER!' : 'COLLAPSE');
    }

    setRam(state, p) {
        if (state === this.ramState && Math.abs(p - this.ramP) < 0.01) { return; }
        this.ramState = state;
        this.ramP = p;
        this.drawRam();
    }

    drawRam() {
        var g = this.ramGfx, show = this.caveUiVisible() && !!this.ramBtn;
        g.clear();
        g.setVisible(show);
        this.ramImg.setVisible(show);
        this.ramLabel.setVisible(show);
        if (!show) { return; }
        var b = this.ramBtn, x = b.x, y = b.y, r = b.r, st = this.ramState;
        // btn-ram.png: 0 ready, 1 pressed (used while ramming), 2 charging; art circle is ~98 of 128 px
        this.ramImg.setFrame(st === 'ready' ? 0 : (st === 'active' ? 1 : 2)).setPosition(x, y).setDisplaySize(r * 2.6, r * 2.6);
        if (st !== 'ready') {
            g.lineStyle(Math.max(3, r * 0.16), st === 'active' ? 0x9ff0ff : 0xffd23f, 1);
            g.beginPath();
            g.arc(x, y, r * 1.08, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.ramP, false);
            g.strokePath();
        }
    }

    update() { if (this.caveUiVisible() && this.dangerHits > 0) { this.drawCollapse(); } }

    setCaveProgress(p) { this.caveProgress = Phaser.Math.Clamp(p, 0, 1); this.drawCaveBar(); }

    drawCaveBar() {
        var show = this.mode === 'surface' && !this.gameOver && !surfacehearts;
        this.caveBarBg.setVisible(show);
        this.caveBarFill.setVisible(show && this.caveProgress > 0);
        this.caveBarText.setVisible(show);
        if (!show || !this.caveBar) { return; }
        var b = this.caveBar;
        this.caveBarFill.setSize(Math.max(1, (b.w - 4) * this.caveProgress), b.h - 4);
        this.caveBarText.setText(this.caveProgress >= 1 ? 'CAVE AHEAD!' : 'CAVE');
        // fill heats up from orange to fiery red as the cave gets closer
        var c = Phaser.Display.Color.Interpolate.ColorWithColor(
            Phaser.Display.Color.ValueToColor(0xffa000), Phaser.Display.Color.ValueToColor(0xff2a00), 100, Math.round(this.caveProgress * 100));
        this.caveBarFill.setFillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
        // pulse loudly once it's nearly full
        if (this.caveProgress >= 0.8 && !this.caveBarPulse) {
            this.caveBarPulse = this.tweens.add({ targets: this.caveBarText, scale: 1.25, duration: 280, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        } else if (this.caveProgress < 0.8 && this.caveBarPulse) {
            this.caveBarPulse.remove(); this.caveBarPulse = null; this.caveBarText.setScale(1);
        }
    }

    layout() {
        var w = this.scale.width, h = this.scale.height;
        var sf = Math.min(w / DESIGN_W, h / DESIGN_H);
        this.sf = sf;
        var btn = Math.round(77 * sf), top = 10;
        this.pauseBtn.setDisplaySize(btn, btn).setPosition(w - btn, top);
        this.playBtn.setDisplaySize(btn, btn).setPosition(w - btn, top);
        this.volOnBtn.setDisplaySize(btn, btn).setPosition(w - 2 * btn, top);
        this.volOffBtn.setDisplaySize(btn, btn).setPosition(w - 2 * btn, top);
        var pw = Math.round(339 * sf), ph = Math.round(83 * sf);
        this.scorepanel.setDisplaySize(pw, ph).setPosition(w - (pw + 2 * btn + 10), top);
        this.labelScore.setFontSize(Math.round(40 * sf)).setPosition(this.scorepanel.x + 15 * sf, top + Math.round(15 * sf));
        game.registry.set('hudZone', new Phaser.Geom.Rectangle(this.scorepanel.x, 0, w - this.scorepanel.x, top + btn + 10));

        // cave bar sits top-left, where the hearts are in the cave
        this.caveBar = { x: 10, y: top + 8, w: Math.round(340 * sf), h: Math.round(54 * sf) };
        var cb = this.caveBar;
        this.caveBarBg.setPosition(cb.x, cb.y).setSize(cb.w, cb.h);
        this.caveBarFill.setPosition(cb.x + 2, cb.y + 2);
        this.caveBarText.setFontSize(Math.round(36 * sf)).setPosition(cb.x + cb.w / 2, cb.y + cb.h / 2);
        this.drawCaveBar();

        // collapse meter top-left (cave), ram button bottom-left (cave)
        this.collBar = { x: 10 + Math.round(46 * sf), y: top + 8, w: Math.round(260 * sf), h: Math.round(34 * sf) };
        var cl = this.collBar;
        this.collBg.setPosition(cl.x, cl.y).setSize(cl.w, cl.h);
        this.collFill.setPosition(cl.x + 2, cl.y + 2);
        this.collText.setFontSize(Math.round(20 * sf)).setPosition(cl.x + cl.w / 2, cl.y + cl.h / 2);
        this.collIconRock.setDisplaySize(cl.h * 1.5, cl.h * 1.5).setPosition(cl.x - cl.h * 0.7, cl.y + cl.h / 2);
        this.collIconRover.setDisplaySize(cl.h * 1.5, cl.h * 1.5).setPosition(cl.x + cl.w + cl.h * 0.6, cl.y + cl.h / 2);
        var rr = Math.round(54 * sf);
        this.ramBtn = { x: 22 * sf + rr, y: h - 46 * sf - rr, r: rr };
        this.ramZone.setPosition(this.ramBtn.x, this.ramBtn.y).setSize(rr * 2.4, rr * 2.4);
        if (this.ramZone.input) { this.ramZone.input.hitArea.setSize(rr * 2.4, rr * 2.4); }
        this.ramLabel.setFontSize(Math.round(18 * sf)).setPosition(this.ramBtn.x, this.ramBtn.y + rr + 6 * sf);
        game.registry.set('hudZone2', this.mode === 'cave'
            ? new Phaser.Geom.Rectangle(this.ramBtn.x - rr * 1.3, this.ramBtn.y - rr * 1.3, rr * 2.6, rr * 2.6 + 30 * sf) : null);
        this.drawCollapse();
        this.drawRam();
        this.ramZone.setVisible(this.mode === 'cave');
        if (this.ramZone.input) { this.ramZone.input.enabled = this.mode === 'cave'; }

        var hs = Math.round(56 * sf);
        this.hearts.forEach(function (hrt, i) { hrt.setDisplaySize(hs, hs).setPosition(10 + i * (hs + 4), top + 4); });

        this.notify.setFontSize(Math.round(30 * sf)).setPosition(w / 2, top + btn + Math.round(30 * sf));
        this.banner.setFontSize(Math.round(64 * sf)).setStroke('#3a1a00', Math.max(3, Math.round(8 * sf))).setPosition(w / 2, h * 0.36);
        this.pausedText.setFontSize(Math.round(40 * sf)).setPosition(w / 2, h / 2);
        this.popup.setDisplaySize(Math.round(747 * sf), Math.round(375 * sf)).setPosition(w / 2, h / 2);
        this.popupText.setFontSize(Math.round(100 * sf)).setPosition(w / 2, h / 2 + 25 * sf);

        if (this.leftGuide) {
            this.leftGuide.setScale(sf).setPosition(5, h - 5);
            this.rightGuide.setScale(sf).setPosition(w - 5, h - 5);
            this.jumpGuide.setScale(sf * 1.1).setPosition(w - 15 * sf, h - 15 * sf);
        }
    }

    updateScore() {
        var s = run.score, hs = run.startHigh, t;
        if (s === 0) { t = hs > 0 ? 'Beat ' + hs : '0'; }
        else { t = hs > s ? s + ' / ' + hs : String(s); }
        this.labelScore.setText(t);
    }

    updateHearts() {
        var show = this.mode === 'surface' && surfacehearts;
        this.hearts.forEach(function (hrt, i) {
            hrt.setVisible(show && !this.gameOver);
            hrt.setFrame(i < run.hearts ? 0 : 1);
        }, this);
    }

    showNotify(text) {
        this.tweens.killTweensOf(this.notify);
        this.notify.setText(text).setAlpha(1);
        this.tweens.add({ targets: this.notify, alpha: 0, delay: 1200, duration: 1800 });
    }

    showBanner(text, ms) {
        this.tweens.killTweensOf(this.banner);
        this.banner.setText(text).setAlpha(0).setScale(0.6);
        this.tweens.add({ targets: this.banner, alpha: 1, scale: 1, duration: 300, ease: 'Back.easeOut' });
        this.tweens.add({ targets: this.banner, alpha: 0, delay: ms || 1800, duration: 500 });
    }

    // Radio message from Ground Control: panel slides in, text types out with a crackle, then fades away
    showRadio(text) {
        if (this.radio) { this.radio.destroy(); this.radio = null; }
        if (this.radioTimer) { this.radioTimer.remove(); }
        var msg = text || Phaser.Utils.Array.GetRandom(GROUND_CONTROL_MSGS);
        var w = this.scale.width, h = this.scale.height, sf = this.sf || Math.min(w / DESIGN_W, h / DESIGN_H);
        var pw = Math.min(w - 20, Math.round(820 * sf)), ph = Math.round(150 * sf);
        var c = this.add.container(w / 2, Math.round(h * 0.30)).setDepth(DEPTH.popup).setAlpha(0);
        var bg = this.add.rectangle(0, 0, pw, ph, 0x0a1e3c, 0.9).setStrokeStyle(Math.max(2, Math.round(3 * sf)), 0x2ee6ff);
        var scan = this.add.rectangle(0, -ph / 2, pw - 6, Math.max(2, Math.round(3 * sf)), 0x2ee6ff, 0.2);
        var dot = this.add.circle(-pw / 2 + 22 * sf, -ph / 2 + 24 * sf, 7 * sf, 0xff3030);
        var head = this.add.text(-pw / 2 + 38 * sf, -ph / 2 + 24 * sf, '\u25B6 INCOMING TRANSMISSION \u2014 GROUND CONTROL, EARTH', {
            fontFamily: 'Trebuchet MS, Verdana, sans-serif', fontStyle: 'bold', fontSize: Math.round(20 * sf) + 'px', color: '#2ee6ff'
        }).setOrigin(0, 0.5);
        var body = this.add.text(-pw / 2 + 22 * sf, -ph / 2 + 50 * sf, '', {
            fontFamily: 'Trebuchet MS, Verdana, sans-serif', fontSize: Math.round(27 * sf) + 'px', color: '#ffffff',
            wordWrap: { width: pw - 44 * sf }, lineSpacing: 4 * sf
        }).setOrigin(0, 0).setShadow(0, 0, '#2ee6ff', 6, false, true);
        c.add([bg, scan, dot, head, body]);
        this.radio = c;
        this.tweens.add({ targets: c, alpha: 1, duration: 250 });
        this.tweens.add({ targets: c, alpha: { from: 1, to: 0.75 }, duration: 60, yoyo: true, repeat: 3 });   // static flicker
        this.tweens.add({ targets: dot, alpha: 0.2, duration: 400, yoyo: true, repeat: -1 });
        this.tweens.add({ targets: scan, y: ph / 2, duration: 1400, repeat: -1 });
        this.sound.play('startbutton', { volume: 0.25, rate: 2.2 });
        var i = 0;
        this.radioTimer = this.time.addEvent({
            delay: 38, repeat: msg.length - 1, callbackScope: this,
            callback: function () {
                i++; body.setText(msg.slice(0, i) + (i < msg.length ? '_' : ''));
                if (i === msg.length) {
                    this.radioTimer = this.time.delayedCall(3200, function () {
                        this.tweens.add({ targets: c, alpha: 0, duration: 500, onComplete: function () { c.destroy(); if (this.radio === c) { this.radio = null; } }, callbackScope: this });
                    }, [], this);
                }
            }
        });
    }

    setJumpPressed(down) { if (this.jumpGuide) { this.jumpGuide.setFrame(down ? 1 : 0); } }

    updateVolumeButtons() {
        var muted = isMuted();
        this.volOnBtn.setVisible(!muted && !this.gameOver);
        this.volOffBtn.setVisible(muted && !this.gameOver);
    }

    setMuted(muted) {
        localStorage.volume = muted ? 0 : 1;
        this.sound.mute = muted;
        this.updateVolumeButtons();
    }

    setPaused(pause) {
        if (this.gameOver || pause === this.paused) { return; }
        var key = this.sceneKey;
        if (pause && !this.scene.isActive(key)) { return; }
        this.paused = pause;
        if (pause) { this.scene.pause(key); pauseMusic(); }
        else { this.scene.resume(key); resumeMusic(); }
        this.pauseBtn.setVisible(!pause);
        this.playBtn.setVisible(pause);
        this.pausedText.setVisible(pause);
    }

    showGameOver() {
        this.gameOver = true;
        stopMusic();
        this.sound.play('gameend');
        this.popupText.setText(String(run.score));
        this.popup.setVisible(true);
        this.popupText.setVisible(true);
        this.scorepanel.setVisible(false);
        this.labelScore.setVisible(false);
        this.pauseBtn.setVisible(false);
        this.updateVolumeButtons();
        this.updateHearts();
        this.drawCaveBar();
        this.drawCollapse();
        this.drawRam();
        if (this.ramZone.input) { this.ramZone.input.enabled = false; }
        if (this.leftGuide) { this.leftGuide.setVisible(false); this.rightGuide.setVisible(false); this.jumpGuide.setVisible(false); }

        // Short delay so a finger still held down from playing doesn't restart instantly
        var done = false;
        var restart = function () {
            if (done) { return; }
            done = true;
            this.input.off('pointerdown', restart, this);
            this.input.keyboard.off('keydown-SPACE', restart, this);
            this.input.keyboard.off('keydown-ENTER', restart, this);
            this.sound.stopByKey('gameend');
            Licence.menuShown(false);
            Licence.beforePlay(function () {
                newRun();
                if (this.sceneKey !== 'main') { this.scene.stop(this.sceneKey); }
                this.scene.launch('main', { level: 0 });
            }.bind(this));
        };
        // maybe an ad first (web / android), then allow restarting
        this.time.delayedCall(600, function () {
            Licence.afterDeath(function () {
                Licence.menuShown(true);
                this.input.on('pointerdown', restart, this);
                this.input.keyboard.on('keydown-SPACE', restart, this);
                this.input.keyboard.on('keydown-ENTER', restart, this);
            }.bind(this));
        }, [], this);
    }
}

// ---------------------------------------------------------------------------
// Surface gameplay scene
// ---------------------------------------------------------------------------
class MainScene extends Phaser.Scene {
    constructor() { super('main'); }

    create(data) {
        this.level = (data && data.level) || 0;
        run.level = this.level;
        if (surfacehearts && this.level === 0) { run.hearts = cavehearts; }
        this.die = false;
        this.caveTriggered = false;
        this.leaving = false;
        this.sinking = false;
        this.entrance = null;
        this.craterFront = null;
        this.surfaceTime = 0;
        // dust devils
        this.devils = [];
        this.devilFx = null;      // the scene object is reused on restart, so drop effects from the last run
        this.devilDust = null;
        this.spinPhase = 0;
        this.nextDevil = Phaser.Math.Between(4000, 8000);
        this.confuseUntil = 0;
        this.spinUntil = 0;
        this.pushV = 0;
        this.devilWarned = false;
        this.lastProgress = -1;
        this.invincibleUntil = 0;
        this.hurting = false;
        this.playerface = 'right';
        // Each loop is harder: meteors come faster and fall faster
        this.spawnMs = Math.max(160, meteorspawnms * Math.pow(0.87, this.level));
        this.meteoracc = meteoracceleration + 200 * this.level;

        setHudMode('surface', 'main');
        this.sound.mute = isMuted();
        playMusic(this);
        this.engine = this.sound.add('rovermoving', { loop: true, volume: 0 });
        if (roverenginesound) { this.engine.play(); }

        // ---- Sky: night underneath, day on top; day fades out and back in ----
        this.skyNight = this.add.image(0, 0, 'sky-night').setOrigin(0.5, 0).setDepth(DEPTH.sky);
        this.skyDay = this.add.image(0, 0, 'sky-day').setOrigin(0.5, 0).setDepth(DEPTH.sky);

        // ---- Ground (tiles across the screen) and its front lip, drawn in front so things sit in the soil ----
        this.ground = this.add.tileSprite(0, 0, 512, 100, 'surface-ground').setOrigin(0, 0).setDepth(DEPTH.ground);
        this.lip = this.add.tileSprite(0, 0, 512, 24, 'surface-ground-lip').setOrigin(0, 0).setDepth(DEPTH.lip);

        // ---- Groups ----
        this.gems = this.physics.add.group({ allowGravity: false, immovable: true });
        this.bombs = this.physics.add.group();

        // ---- Rover ----
        this.player = this.physics.add.sprite(0, 0, 'rover', 0).setOrigin(0.5, 1).setDepth(DEPTH.rover);
        this.player.body.setAllowGravity(false);
        this.player.body.setCollideWorldBounds(true);
        this.player.body.setSize(70, 96).setOffset(12, 22);   // a little smaller than the frame: fairer hits
        this.player.play('stand-right');

        // ---- Day / night cycle (0 = day, 1 = night) ----
        // each game randomly starts in day or night, then keeps cycling
        var startNight = Math.random() < 0.5;
        this.night = { v: startNight ? 1 : 0 };
        this.tweens.add({
            targets: this.night, v: startNight ? 0 : 1,
            delay: startNight ? nightduration : dayduration, duration: skyfadeduration,
            hold: startNight ? dayduration : nightduration,
            yoyo: true, repeat: -1, repeatDelay: startNight ? nightduration : dayduration,
            ease: 'Sine.easeInOut',
            onUpdate: this.applyDayNight, callbackScope: this
        });
        this.applyDayNight();

        // ---- Input ----
        this.input.addPointer(1);   // allow two fingers
        this.cursor = this.input.keyboard.createCursorKeys();
        this.keyA = this.input.keyboard.addKey('A');
        this.keyD = this.input.keyboard.addKey('D');

        // ---- Collisions ----
        this.physics.add.overlap(this.player, this.gems, function (p, g) { this.playerCollisionWithGem(p, g); }, null, this);
        this.physics.add.overlap(this.player, this.bombs, function (p, b) { this.bombCollisionWithPlayer(p, b); }, null, this);

        // ---- Meteor spawner ----
        this.spawner = this.time.addEvent({ delay: this.spawnMs, loop: true, callback: this.createBomb, callbackScope: this });

        this.layout();
        this.scale.on('resize', this.layout, this);
        this.events.on('pause', function () { this.engine.setVolume(0); }, this);
        this.events.once('shutdown', function () {
            this.scale.off('resize', this.layout, this);
            this.engine.stop();
            this.engine.destroy();
        }, this);

        if (this.level > 0) {
            this.cameras.main.fadeIn(600, 0, 0, 0);
            game.events.emit('hud-banner', 'Back to the surface!\nLevel ' + (this.level + 1), 2200);
        }
        game.events.emit('hud-hearts');
    }

    // Position and size everything for the current screen size (also called on rotate / resize)
    layout() {
        var w = this.scale.width, h = this.scale.height;
        var sf = Math.min(w / DESIGN_W, h / DESIGN_H);
        this.sf = sf;
        this.groundLine = h - Math.round((100 - GROUND_SOIL_ROW) * sf);   // where the soil starts: rover, meteors and gems sit here
        var groundTileTop = this.groundLine - GROUND_SOIL_ROW * sf;
        this.physics.world.setBounds(0, 0, w, h);

        // Sky covers the screen, with its painted ground band hidden under our ground strip
        var skyScale = Math.max(w / DESIGN_W, this.groundLine / SKY_GROUND_ROW);
        var skyY = this.groundLine + 2 * sf - SKY_GROUND_ROW * skyScale;
        this.skyNight.setScale(skyScale).setPosition(w / 2, skyY);
        this.skyDay.setScale(skyScale).setPosition(w / 2, skyY);

        this.ground.setPosition(0, groundTileTop).setSize(w / sf, 100).setScale(sf);
        this.lip.setPosition(0, groundTileTop).setSize(w / sf, 24).setScale(sf);

        this.player.setScale(sf);
        this.player.y = this.groundLine + Math.round(3 * sf);
        if (this.player.x === 0) { this.player.x = w / 2; }
        this.player.x = Phaser.Math.Clamp(this.player.x, 0, w);

        this.gems.getChildren().forEach(function (g) { g.setScale(sf); g.y = this.groundLine; }, this);
        if (this.entrance) { this.entrance.setScale(CRATER_SCALE * sf).setY(this.groundLine); }
        if (this.craterFront) { this.craterFront.setScale(CRATER_SCALE * sf).setY(this.groundLine); }
        this.devils.forEach(function (d) { d.spr.setScale(d.size * sf).setY(this.groundLine + 4 * sf); }, this);
    }

    applyDayNight() {
        var n = this.night.v;
        this.skyDay.setAlpha(1 - n);
        // Darken the ground and rover a little at night so they match the night sky
        var c = function (from, to) { return Math.round(from + (to - from) * n); };
        var groundTint = Phaser.Display.Color.GetColor(c(255, 150), c(255, 140), c(255, 190));
        var roverTint = Phaser.Display.Color.GetColor(c(255, 205), c(255, 200), c(255, 230));
        this.ground.setTint(groundTint);
        this.lip.setTint(groundTint);
        if (this.entrance) { this.entrance.setTint(groundTint); }
        if (this.craterFront) { this.craterFront.setTint(groundTint); }
        if (!this.die) { this.player.setTint(roverTint); }
    }

    // Which way does the player want to go? Keyboard first, then the most recent touch outside the HUD.
    readDirection() {
        if (this.cursor.left.isDown || this.keyA.isDown) { return 'left'; }
        if (this.cursor.right.isDown || this.keyD.isDown) { return 'right'; }
        var best = null;
        var pointers = this.input.manager.pointers;
        for (var i = 0; i < pointers.length; i++) {
            var p = pointers[i];
            if (!p.isDown || inHudZone(p)) { continue; }
            if (!best || p.downTime > best.downTime) { best = p; }
        }
        if (!best) { return ''; }
        return best.x < this.scale.width / 2 ? 'left' : 'right';
    }

    update(time, delta) {
        // Meteors that reach the ground explode there
        var line = this.groundLine;
        this.bombs.getChildren().slice().forEach(function (bomb) {
            if (bomb.y >= line + 6 * this.sf) { this.bombHitGround(bomb); }
        }, this);

        if (this.die) {
            this.player.body.setVelocity(0, 0);
            this.engine.setVolume(0);
            return;
        }

        if (this.leaving) { this.driveIntoCave(); return; }

        this.surfaceTime += delta;
        var progress = Math.min(1, this.surfaceTime / (surfacetimetocave * 1000));
        if (Math.floor(progress * 100) !== this.lastProgress) {
            this.lastProgress = Math.floor(progress * 100);
            game.events.emit('hud-cave', progress);
        }
        if (!this.caveTriggered && progress >= 1) { this.triggerCave(); }

        this.updateDevils(delta);
        if (this.hurting) { this.player.body.setVelocityX(0); this.engine.setVolume(0); return; }

        var now = this.time.now, dt = delta / 1000;
        var dir = this.readDirection();
        // a dust devil scrambles the controls for a while: left and right swap
        if (now < this.confuseUntil && (dir === 'left' || dir === 'right')) { dir = dir === 'left' ? 'right' : 'left'; }
        var speed = Math.min(roverdefaultspeed + run.score, rovermaxspeed) * this.sf;
        var vx = 0;
        var spinning = now < this.spinUntil;
        if (dir === 'left' || dir === 'right') {
            if (!spinning) { this.playerface = dir; }
            vx = dir === 'left' ? -speed : speed;
            this.engine.setVolume(0.5);
        } else {
            this.engine.setVolume(0);
        }
        if (spinning) {
            // turning round and round on the spot: squeeze to edge-on, flip to the other side, open up again
            this.spinPhase += dt * 7;
            var face = Math.floor(this.spinPhase) % 2 === 0 ? 'right' : 'left';
            var open = Math.max(0.12, Math.abs(Math.cos(this.spinPhase * Math.PI)));
            this.player.anims.play('drive-' + face, true);
            this.player.setScale(this.sf * open, this.sf);
            this.player.y = this.groundLine + Math.round(3 * this.sf) - Math.abs(Math.sin(this.spinPhase * Math.PI)) * 10 * this.sf;
        } else {
            if (this.player.scaleX !== this.sf) {
                this.player.setScale(this.sf);
                this.player.y = this.groundLine + Math.round(3 * this.sf);
            }
            this.player.anims.play((dir === 'left' || dir === 'right' ? 'drive-' : 'stand-') + this.playerface, true);
        }
        // the whirlwind's push fades out over about a second
        this.pushV *= Math.pow(0.15, dt);
        this.player.body.setVelocityX(vx + this.pushV);
        if (this.devilFx && now < this.confuseUntil && Math.random() < 0.25) {
            this.devilFx.emitParticleAt(this.player.x + Phaser.Math.Between(-20, 20) * this.sf, this.player.y - 110 * this.sf, 1);
        }
    }

    // ---- Dust devils: wander across the open ground; touching one spins the rover, scrambles the controls
    //      and, if it is a strong one, flings the rover along and turns it round ----
    updateDevils(delta) {
        var dt = delta / 1000, sf = this.sf, w = this.scale.width, now = this.time.now;
        if (!this.devilFx) {
            this.devilDust = this.add.particles(0, 0, 'p-dust', {
                emitting: false, lifespan: { min: 600, max: 1200 }, speedX: { min: -110, max: 110 }, speedY: { min: -170, max: -40 },
                scale: { start: 0.5, end: 1.6 }, alpha: { start: 0.65, end: 0 }, tint: 0xc98a5a
            }).setDepth(DEPTH.meteor - 0.3);
            this.devilFx = this.add.particles(0, 0, 'p-sparkle', {
                emitting: false, lifespan: 500, speed: { min: 20, max: 60 }, scale: { start: 0.8, end: 0 }, tint: 0xfff0a0, blendMode: 'ADD'
            }).setDepth(DEPTH.meteor);
        }
        // only one dust devil on screen at a time
        if (!this.caveTriggered && this.devils.length === 0 && this.surfaceTime >= this.nextDevil) {
            this.nextDevil = this.surfaceTime + Phaser.Math.Between(7000, 13000) * Math.max(0.6, 1 - 0.08 * this.level);
            var power = Phaser.Math.FloatBetween(0.6, 1.5) + 0.08 * this.level;
            var fromLeft = Math.random() < 0.5;
            var d = { power: power, size: 0.75 + 0.45 * power, phase: Math.random() * 6, caught: false, dying: false };
            d.vx = (fromLeft ? 1 : -1) * Phaser.Math.Between(80, 160);
            d.spr = this.add.sprite(fromLeft ? -60 * sf : w + 60 * sf, this.groundLine + 4 * sf, 'dust-devil', 0)
                .setOrigin(0.5, 1).setScale(d.size * sf).setDepth(DEPTH.meteor - 0.2).setAlpha(0).play('dust-devil');
            this.tweens.add({ targets: d.spr, alpha: 1, duration: 700 });
            d.core = this.add.sprite(d.spr.x, d.spr.y, 'dust-devil', 3).setOrigin(0.5, 1).setScale(d.size * sf * 0.8, d.size * sf)
                .setDepth(DEPTH.meteor - 0.25).setAlpha(0).setTint(0xb07a50).play('dust-devil');
            this.tweens.add({ targets: d.core, alpha: 0.7, duration: 700 });
            this.devils.push(d);
            if (!this.devilWarned) { this.devilWarned = true; game.events.emit('hud-radio', DUST_DEVIL_MSG); }
        }
        for (var i = this.devils.length - 1; i >= 0; i--) {
            var dv = this.devils[i], sp = dv.spr;
            sp.x += (dv.vx + Math.sin(now / 400 + dv.phase) * 60) * sf * dt;
            if (dv.core) { dv.core.x = sp.x + Math.sin(now / 160) * 4 * sf; dv.core.y = sp.y; }
            if (Math.random() < 0.9) { this.devilDust.emitParticleAt(sp.x + Phaser.Math.Between(-25, 25) * sf * dv.size, this.groundLine - 6 * sf, 1); }
            if (!dv.dying && !this.die && !this.leaving && !dv.caught && Math.abs(sp.x - this.player.x) < 42 * sf * dv.size) {
                dv.caught = true;
                var p = dv.power;
                this.confuseUntil = now + 1200 + 1300 * p;
                this.spinUntil = now + 700 + 700 * p;
                this.spinPhase = 0;
                var push = dv.vx > 0 ? 1 : -1;
                this.pushV = push * (p > 1.05 ? 300 + 220 * p : 120 + 80 * p) * sf;
                if (p > 1.05) { this.playerface = push > 0 ? 'right' : 'left'; }
                this.cameras.main.shake(250, 0.004 * p);
                if (roverenginesound) { this.sound.play('rovermoving', { volume: 0.4, rate: 0.6 }); }
                game.events.emit('hud-notify', p > 1.05 ? 'Caught in a dust devil!' : 'Dizzy! Controls swapped!');
            }
            var off = sp.x < -120 * sf || sp.x > w + 120 * sf;
            if ((off || this.caveTriggered) && !dv.dying) {
                dv.dying = true;
                this.tweens.add({ targets: sp, alpha: 0, duration: off ? 100 : 600, onComplete: function () { this.destroy(); }, callbackScope: sp });
                if (dv.core) { this.tweens.add({ targets: dv.core, alpha: 0, duration: off ? 100 : 600, onComplete: function () { this.destroy(); }, callbackScope: dv.core }); }
            }
            if (dv.dying && !sp.active) {
                this.devils.splice(i, 1);
                // short calm spell before the next one appears
                this.nextDevil = Math.max(this.nextDevil, this.surfaceTime + Phaser.Math.Between(3000, 6000));
            }
        }
    }

    createBomb() {
        if (this.die || this.caveTriggered) { return; }
        var x = Phaser.Math.Between(1, this.scale.width);
        // origin at the bottom so bomb.y is the bottom of the rock
        var bomb = this.bombs.create(x, -10, 'meteor', 0);
        bomb.isSmall = true;
        bomb.setOrigin(0.5, 1).setScale(0.8 * this.sf).setDepth(DEPTH.meteor);
        bomb.body.setSize(44, 40).setOffset(10, 86);   // the rock, not the flame trail
        if (maxmeteoracceleration > this.meteoracc) { this.meteoracc += meteoraccincreaserate; }
        bomb.body.setGravityY(meteorspeed * this.sf);
        bomb.body.setAccelerationY(this.meteoracc * this.sf);
        bomb.play('meteor-fall');
    }

    bombHitGround(bomb) {
        var x = bomb.x;
        var big = bomb.isBig;
        bomb.destroy();
        if (big) { return; }   // the big one gets its own explosion (openCave)
        var xpl = this.add.sprite(x, this.groundLine + 4 * this.sf, 'meteor-impact', 0)
            .setOrigin(0.5, 1).setScale(0.9 * this.sf).setDepth(DEPTH.explosion);
        xpl.play('meteor-impact');
        xpl.once('animationcomplete', function () {
            xpl.destroy();
            if (this.die || this.leaving || this.caveTriggered) { return; }
            if (Math.random() < gemchance) {
                var red = Math.random() < redgemshare;
                var gem = this.gems.create(x, this.groundLine, red ? 'reddai' : 'dai', 1);
                gem.setOrigin(0.5, 1).setScale(this.sf).setDepth(DEPTH.gem);
                gem.score = red ? 10 : 1;
                gem.play(red ? 'redsparkle' : 'sparkle');
            }
        }, this);
    }

    playerCollisionWithGem(player, gem) {
        if (this.die || !gem.active) { return; }
        this.sound.play('collectinggem', { volume: 0.5 });
        addScore(gem.score);
        gem.destroy();
    }

    bombCollisionWithPlayer(player, bomb) {
        if (bomb.isBig) { return; }
        bomb.destroy();
        if (this.die || this.leaving) { return; }
        if (this.time.now < this.invincibleUntil) { return; }
        if (surfacehearts && run.hearts > 1) { this.hurt(); return; }
        if (surfacehearts) { run.hearts = 0; game.events.emit('hud-hearts'); }
        this.die = true;
        stopMusic();
        this.engine.setVolume(0);
        this.sound.play('explosionsound', { volume: 0.5 });
        this.player.body.setVelocity(0, 0);
        this.player.clearTint();
        this.player.setAlpha(1);
        this.cameras.main.shake(350, 0.012);
        this.player.play('explode-' + this.playerface);
        this.player.once('animationcomplete', function () {
            this.time.delayedCall(400, function () { game.events.emit('hud-gameover'); });
        }, this);
    }

    // Only used when surfacehearts = true in index.html
    hurt() {
        run.hearts--;
        game.events.emit('hud-hearts');
        this.sound.play('explosionsound', { volume: 0.3 });
        this.cameras.main.shake(200, 0.008);
        this.invincibleUntil = this.time.now + 1500;
        this.hurting = true;
        this.player.setFlipX(this.playerface === 'left');
        this.player.play('hurt');
        this.player.once('animationcomplete', function () { this.hurting = false; this.player.setFlipX(false); }, this);
        this.tweens.add({ targets: this.player, alpha: 0.3, duration: 100, yoyo: true, repeat: 7, onComplete: function () { this.player.setAlpha(1); }, callbackScope: this });
    }

    // ---- Surface -> cave: a big meteor cracks the ground open, the rover drives in ----
    triggerCave() {
        this.caveTriggered = true;
        this.spawner.remove();
        var w = this.scale.width;
        this.caveX = this.player.x < w / 2 ? w * 0.72 : w * 0.28;
        game.events.emit('hud-banner', 'INCOMING!', 1400);
        this.cameras.main.shake(1500, 0.003);
        this.time.delayedCall(1500, function () {
            if (this.die) { return; }
            var big = this.bombs.create(this.caveX, -60, 'meteor', 0);
            big.isBig = true;
            big.setOrigin(0.5, 1).setScale(2.8 * this.sf).setDepth(DEPTH.meteor);
            big.body.setSize(44, 40).setOffset(10, 86);
            big.body.setAccelerationY(2600 * this.sf);
            big.play('meteor-fall');
            // red-hot glow around it while it falls
            var glow = this.add.image(big.x, big.y, 'p-dot').setDepth(DEPTH.meteor - 0.1).setBlendMode('ADD').setTint(0xff6a20).setScale(9 * this.sf).setAlpha(0.8);
            big.glow = glow;
            this.cameras.main.shake(1200, 0.006);
            big.once('destroy', function () { glow.destroy(); this.openCave(); }, this);
        }, [], this);
    }

    openCave() {
        if (this.die || !this.sys.isActive()) { return; }
        var sf = this.sf, x = this.caveX, gy = this.groundLine, w = this.scale.width, h = this.scale.height;
        this.invincibleUntil = this.time.now + 99999;   // nothing can hurt the rover now
        this.bombs.getChildren().slice().forEach(function (b) { b.destroy(); });
        this.sound.play('explosionsound', { volume: 1, rate: 0.6 });
        this.sound.play('explosionsound', { volume: 0.8, rate: 0.85 });
        this.cameras.main.shake(1400, 0.035);
        this.time.delayedCall(900, function () { game.events.emit('hud-radio'); });

        // 1. blinding white flash over everything
        var flash = this.add.rectangle(0, 0, w, h, 0xffffff).setOrigin(0, 0).setDepth(DEPTH.banner - 0.1);
        this.tweens.add({ targets: flash, alpha: 0, duration: 900, delay: 120, ease: 'Quad.easeOut', onComplete: function () { flash.destroy(); } });

        // 2. fireball bursting out of the ground
        var glowBall = this.add.image(x, gy - 60 * sf, 'p-dot').setDepth(DEPTH.meteor + 0.05).setBlendMode('ADD').setTint(0xffb040).setScale(4 * sf);
        this.tweens.add({ targets: glowBall, scale: 34 * sf, alpha: 0, duration: 1600, ease: 'Cubic.easeOut', onComplete: function () { glowBall.destroy(); } });
        var fireball = this.add.sprite(x, gy + 14 * sf, 'blast-fireball', 0).setOrigin(0.5, 1).setScale(3.6 * sf).setDepth(DEPTH.meteor + 0.2);
        fireball.play('blast-fireball');
        fireball.once('animationcomplete', function () { fireball.destroy(); });

        // 3. shockwave racing along the ground both ways
        var wave = this.add.sprite(x, gy + 8 * sf, 'blast-shockwave', 0).setOrigin(0.5, 1).setDepth(DEPTH.lip + 0.2)
            .setScale(w * 1.6 / 512, 2.4 * sf);
        wave.play('blast-shockwave');
        wave.once('animationcomplete', function () { wave.destroy(); });

        // 4. mushroom cloud: a growing fire column + dozens of smoke billows that cool from fire to grey
        var capY = Math.max(h * 0.1, gy - 540 * sf);
        var stemH = gy - capY + 30 * sf;
        var column = this.add.sprite(x, gy + 10 * sf, 'blast-column', 0).setOrigin(0.5, 1).setDepth(DEPTH.meteor + 0.12)
            .setScale(1.9 * sf, 0.05);
        column.play('blast-column');
        this.tweens.add({ targets: column, scaleY: stemH / 384, duration: 1100, delay: 200, ease: 'Cubic.easeOut' });
        this.tweens.add({ targets: column, alpha: 0, duration: 1400, delay: 2800, onComplete: function () { column.destroy(); } });
        var puff = function (fromX, fromY, toX, toY, scale, delay, dur, depth) {
            var p = this.add.sprite(fromX, fromY, 'blast-smoke', 0).setDepth(depth || DEPTH.meteor + 0.15)
                .setScale(0.35 * sf).setAngle(Phaser.Math.Between(-30, 30)).setVisible(false);
            this.time.delayedCall(delay, function () {
                p.setVisible(true).play('blast-smoke');
                this.tweens.add({ targets: p, x: toX, y: toY, scale: scale * sf, angle: p.angle + Phaser.Math.Between(-25, 25), duration: dur, ease: 'Cubic.easeOut' });
                this.tweens.add({ targets: p, y: toY - 40 * sf, alpha: 0, duration: 1600, delay: dur + 1500, onComplete: function () { p.destroy(); } });
            }, [], this);
        }.bind(this);
        var i;
        for (i = 0; i < 7; i++) {   // thicken the stem
            var sy = gy - (i / 6) * (stemH - 60 * sf);
            puff(x, gy, x + Phaser.Math.Between(-18, 18) * sf, sy, 1.0 + 0.08 * i, 150 + i * 80, 1100, DEPTH.meteor + 0.13);
        }
        for (i = 0; i < 18; i++) {  // the cap: a wide rolling ring of billows
            var ang = (i / 18) * Math.PI * 2;
            puff(x, gy - 80 * sf, x + Math.cos(ang) * 250 * sf, capY + Math.sin(ang) * 70 * sf, Phaser.Math.FloatBetween(1.6, 2.2), 380 + i * 30, 1500);
        }
        for (i = 0; i < 6; i++) {   // the cap's dome
            puff(x, gy - 80 * sf, x + (i - 2.5) * 80 * sf, capY - 70 * sf + Phaser.Math.Between(-15, 15) * sf, 2.0, 500 + i * 40, 1600, DEPTH.meteor + 0.16);
        }
        for (i = 0; i < 10; i++) {  // a ring of dust billows rolling out along the ground
            var side = i % 2 ? 1 : -1;
            puff(x, gy - 20 * sf, x + side * (120 + i * 45) * sf, gy - Phaser.Math.Between(20, 70) * sf, 1.1, 120 + i * 40, 1300, DEPTH.lip + 0.15);
        }

        // 5. debris, embers and a dust wall rolling out along the ground
        var rocks = this.add.particles(0, 0, 'rock-chunks', {
            frame: [0, 1, 2, 3, 4, 5], emitting: false, lifespan: 1800, speed: { min: 500 * sf, max: 1300 * sf }, angle: { min: 200, max: 340 },
            gravityY: 1500 * sf, rotate: { min: 0, max: 360 }, scale: { min: 0.5 * sf, max: 1.2 * sf }
        }).setDepth(DEPTH.meteor + 0.3);
        rocks.explode(40, x, gy - 20 * sf);
        var embers = this.add.particles(0, 0, 'p-ember', {
            emitting: false, lifespan: { min: 900, max: 2200 }, speed: { min: 200 * sf, max: 900 * sf }, angle: { min: 190, max: 350 },
            gravityY: 500 * sf, scale: { start: 1.6 * sf, end: 0 }, blendMode: 'ADD'
        }).setDepth(DEPTH.meteor + 0.3);
        embers.explode(70, x, gy - 30 * sf);
        var skirt = this.add.particles(0, 0, 'dust-cloud', {
            frame: [2, 3], emitting: false, lifespan: { min: 900, max: 1600 }, speedX: { min: -900 * sf, max: 900 * sf }, speedY: { min: -60 * sf, max: 0 },
            scale: { start: 0.6 * sf, end: 1.8 * sf }, alpha: { start: 0.8, end: 0 }, tint: 0xc89a80
        }).setDepth(DEPTH.lip + 0.2);
        skirt.explode(40, x, gy - 10 * sf);
        this.time.delayedCall(4000, function () { rocks.destroy(); embers.destroy(); skirt.destroy(); });

        // 6. a huge bottomless pit opens in the ground (drawn over the ground strip and its dirt lip)
        var cs = CRATER_SCALE * sf;
        this.pitX = x + (CRATER_PIT_X - 320) * cs;
        this.entrance = this.add.sprite(x, gy, 'crater-open', 0).setOrigin(0.5, CRATER_GROUND / 320).setScale(cs).setDepth(DEPTH.lip + 0.05);
        this.craterFront = this.add.image(x, gy, 'crater-front').setOrigin(0.5, CRATER_GROUND / 320).setScale(cs).setDepth(DEPTH.lip + 0.3).setVisible(false);
        this.applyDayNight();
        this.time.delayedCall(150, function () { if (this.entrance) { this.entrance.play('crater-open'); } }, [], this);
        this.entrance.once('animationcomplete', function () { if (this.craterFront) { this.craterFront.setVisible(true); } }, this);
        this.pitDark = this.add.image(this.pitX, gy + 40 * sf, 'p-dot').setDepth(DEPTH.lip + 0.1).setTint(0x000000).setAlpha(0)
            .setScale(9 * sf, 7 * sf);
        this.tweens.add({ targets: this.pitDark, alpha: 0.85, duration: 900, delay: 700 });
        this.pitRocks = this.add.particles(0, 0, 'rock-chunks', {
            frame: [0, 1, 2, 3, 4, 5], lifespan: 1400, x: { min: this.pitX - 140 * sf, max: this.pitX + 140 * sf }, y: gy - 4 * sf,
            speedX: { min: -30 * sf, max: 30 * sf }, speedY: { min: 0, max: 60 * sf }, gravityY: 900 * sf, rotate: { min: 0, max: 360 },
            scale: { start: 0.35 * sf, end: 0.1 * sf }, alpha: { start: 1, end: 0.2 }, frequency: 120
        }).setDepth(DEPTH.lip + 0.12);
        this.craterSmoke = this.add.particles(0, 0, 'dust-cloud', {
            frame: [2, 3], lifespan: { min: 1800, max: 2800 }, x: { min: this.pitX - 90 * sf, max: this.pitX + 90 * sf }, y: gy + 30 * sf,
            speedX: { min: -20 * sf, max: 20 * sf }, speedY: { min: -110 * sf, max: -50 * sf },
            scale: { start: 0.4 * sf, end: 1.5 * sf }, alpha: { start: 0.45, end: 0 }, tint: 0x5a4a4a, frequency: 160
        }).setDepth(DEPTH.lip + 0.25);

        this.time.delayedCall(1300, function () { game.events.emit('hud-banner', 'Explore the cave!', 2000); });
        this.time.delayedCall(2600, function () { if (!this.die) { this.leaving = true; } }, [], this);
    }

    driveIntoCave() {
        if (this.sinking) { return; }
        var cs = CRATER_SCALE * this.sf;
        // stop at the edge of the pit on the side the rover comes from
        var rimL = this.caveX + (CRATER_RIM_L - 320) * cs, rimR = this.caveX + (CRATER_RIM_R - 320) * cs;
        var target = this.player.x < this.pitX ? rimL + 10 * this.sf : rimR - 10 * this.sf;
        var dx = target - this.player.x;
        this.pushV = 0;
        this.player.angle = 0;
        if (this.player.scaleX !== this.sf) { this.player.setScale(this.sf); this.player.y = this.groundLine + Math.round(3 * this.sf); }
        if (Math.abs(dx) < 8 * this.sf) {
            this.sinking = true;
            this.player.body.setVelocityX(0);
            this.player.body.enable = false;
            this.engine.setVolume(0);
            var dir = this.pitX > this.player.x ? 1 : -1;
            this.player.setDepth(DEPTH.lip + 0.2);   // between the pit and its front walls
            this.player.anims.play('drive-' + (dir > 0 ? 'right' : 'left'), true);
            this.tweens.add({ targets: this.player, angle: 65 * dir, duration: 500, ease: 'Quad.easeIn' });
            this.tweens.add({ targets: this.player, x: this.pitX, duration: 900, ease: 'Sine.easeOut' });
            this.tweens.add({ targets: this.player, y: this.player.y + this.scale.height * 0.9, duration: 1300, delay: 120, ease: 'Quad.easeIn' });
            this.tweens.addCounter({
                from: 255, to: 30, duration: 1100, delay: 300,
                onUpdate: function (tw) { var v = Math.round(tw.getValue()); this.player.setTint(Phaser.Display.Color.GetColor(v, v, v)); }, callbackScope: this
            });
            this.cameras.main.fadeOut(1400, 0, 0, 0);
            this.cameras.main.once('camerafadeoutcomplete', function () {
                this.scene.start('cave', { level: this.level });
            }, this);
            return;
        }
        var d2 = dx < 0 ? 'left' : 'right';
        this.playerface = d2;
        this.player.body.setVelocityX((dx < 0 ? -1 : 1) * 320 * this.sf);
        this.player.anims.play('drive-' + d2, true);
        this.engine.setVolume(0.5);
    }
}

// ---------------------------------------------------------------------------
// Cave runner scene (redesigned 14 Dec 2026)
// The rover stays at a fixed x and the cave scrolls past it. The floor is generated as it goes
// (bumpy, never the same twice). Stalagmites grow out of mounds in the floor: jump them (tap = hop,
// hold = big jump) or RAM through them (swipe right / -> / SHIFT, then it recharges). A few hide a gem.
// The cave collapses behind the rover: a hit (stalagmite, boulder, lava) lets the collapse catch up;
// a second hit before getting away = crushed.
// Everything here is in design pixels (1366x768); the camera zooms to fit the screen.
// ---------------------------------------------------------------------------
var ROVER_X = 400;        // rover position from the left edge of the view
var CAVE_BASE = 600;      // average floor height
var PIT = 5000;           // "height" of a lava pit (no floor)
var SAMPLE = 8;           // floor height is stored every 8 px
var CHUNK_W = 512;        // the floor is painted in 512 px wide pieces
var CH_TOP = 470;         // top of each painted floor piece
var CH_H = 620;           // height of each painted floor piece
var GAP_FAR = 300;        // collapse distance behind the rover when safe (wall still rumbling at the left edge)
var GAP_NEAR = 110;       // collapse distance after one hit (right behind the rover)
var STAL_SINK = 26;       // how deep stalagmites sit in the floor
var MOUND_H = 22;         // floor rises this much around a stalagmite ...
var MOUND_R = 96;         // ... over this distance each side
// stalagmite.png variants: visible height in the frame and half width of the base
var STAL = [{ top: 100, half: 40 }, { top: 141, half: 36 }, { top: 185, half: 34 }];
var GEMS = {
    blue: { key: 'gem-blue', anim: 'gem-blue-spin', value: 1, scale: 0.8, tint: 0x6ec8ff },
    red: { key: 'gem-red', anim: 'gem-red-spin', value: 10, scale: 0.85, tint: 0xff5a78 },
    purple: { key: 'gem-purple', anim: 'purplesparkle', value: 25, scale: 0.9, tint: 0xc08cff }
};

// small seeded random numbers, so a floor piece always gets the same pebbles
function seeded(n) {
    var s = (n * 9301 + 49297) % 233280;
    if (s < 0) { s += 233280; }
    return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

class CaveScene extends Phaser.Scene {
    constructor() { super('cave'); }

    create(data) {
        this.level = (data && data.level) || 0;
        run.level = this.level;
        this.t = 0;                 // own clock (seconds) so pausing freezes everything
        this.caveTime = 0;
        this.dist = 0;              // how far the cave has scrolled (world px)
        this.dead = false;
        this.finished = false;
        this.exiting = false;
        this.baseSpeed = cavespeed * (1 + 0.1 * this.level);
        this.speed = this.baseSpeed;

        // collapse + hits
        this.hits = 0;
        this.recoverAt = 0;
        this.invUntil = 0;
        this.slowStart = -99;
        this.gap = 90;
        this.nextShake = 0;

        // ram
        this.ramUntil = -1;
        this.ramReadyAt = 1.5;
        this.ramWas = false;

        // rover state
        this.vy = 0;
        this.onGround = true;
        this.lastGround = 0;
        this.airStart = 0;
        this.jumpState = null;
        this.jumpStartY = 0;
        this.jumpStartT = 0;
        this.jumpByPtr = false;
        this.jumpBuffer = -1;
        this.gScale = 1;
        this.roverAngle = 0;
        this.hurting = false;
        this.landing = false;
        this.lavaBounce = false;
        this.pending = null;
        this.swipe = null;
        this.ptrJump = null;
        this.nextDust = 0;
        // a finger still held from the surface shouldn't count as a jump
        this.lastPointerDown = this.input.manager.pointers.reduce(function (m, p) { return Math.max(m, p.downTime || 0); }, 0);

        // floor + things in it
        this.hs = [];
        this.hsBase = 0;
        this.curH = CAVE_BASE;
        this.lastFeature = '';
        this.prevFeature = '';
        this.stals = [];
        this.boulders = [];
        this.lakes = [];
        this.chunks = {};
        this.chunkPool = [];
        this.chunkSlots = [];
        this.stalId = 0;
        this.stalCount = 0;

        setHudMode('cave', 'cave');
        this.sound.mute = isMuted();
        playMusic(this);
        this.engine = this.sound.add('rovermoving', { loop: true, volume: 0.3 });
        if (roverenginesound) { this.engine.play(); }

        this.cameras.main.setBackgroundColor('#1a1426');

        // ---- Backgrounds (fixed in place; their texture scrolls) ----
        this.bgFar = this.add.tileSprite(0, 0, DESIGN_W, DESIGN_H, 'cave-bg-far').setOrigin(0, 0).setDepth(DEPTH.caveFar);
        this.bgMid = this.add.tileSprite(0, 0, DESIGN_W, DESIGN_H, 'cave-bg-mid').setOrigin(0, 0).setDepth(DEPTH.caveMid);
        this.ceiling = this.add.tileSprite(0, -6, DESIGN_W, 428, 'cave-ceiling').setOrigin(0, 0).setDepth(DEPTH.ceiling);

        // ---- Collapse wall ----
        this.wallFill = this.add.rectangle(0, -300, 10, DESIGN_H + 600, 0x2a1820).setOrigin(1, 0).setDepth(DEPTH.wall - 0.02);
        this.wallBack = [1, 2].map(function (i) {
            var w = this.add.sprite(0, 0, 'collapse-wall', 0).setOrigin(1, 0).setDepth(DEPTH.wall - 0.01).setFlipY(i === 1).play('collapse');
            w.anims.setProgress(i * 0.33);
            return w;
        }, this);
        this.wall = this.add.sprite(0, 0, 'collapse-wall', 0).setOrigin(1, 0).setDepth(DEPTH.wall).play('collapse');

        // ---- Rover ----
        this.player = this.add.sprite(ROVER_X, CAVE_BASE, 'rover', 2).setOrigin(0.5, 1).setDepth(DEPTH.rover);
        this.player.play('drive-right');

        this.fxSprites = [];
        this.makeEmitters();

        // ---- Input ----
        this.input.addPointer(1);
        var kb = this.input.keyboard;
        this.jumpKeys = [kb.addKey('SPACE'), kb.addKey('UP'), kb.addKey('W')];
        this.ramKeys = [kb.addKey('RIGHT'), kb.addKey('D'), kb.addKey('SHIFT')];
        this.input.on('pointerdown', this.onPointerDown, this);
        this.input.on('pointermove', this.onPointerMove, this);
        this.input.on('pointerup', this.onPointerUp, this);
        game.events.on('cave-ram', this.tryRam, this);

        this.layout();
        this.scale.on('resize', this.layout, this);
        this.events.on('pause', function () { this.engine.setVolume(0); }, this);
        this.events.on('resume', function () { if (!this.dead) { this.engine.setVolume(0.3); } }, this);
        this.events.once('shutdown', function () {
            this.scale.off('resize', this.layout, this);
            game.events.off('cave-ram', this.tryRam, this);
            this.engine.stop();
            this.engine.destroy();
            game.events.emit('hud-jump', false);
            this.chunkSlots.forEach(function (s) { s.img.destroy(); this.textures.remove(s.key); }, this);
            this.chunkSlots = [];
        }, this);

        // ---- First stretch of floor: gentle, nothing in the way ----
        this.legTo(CAVE_BASE, 1100);
        this.ry = this.H(ROVER_X);
        this.player.y = this.ry;
        this.extend(this.viewW + 1400);
        this.ensureChunks();
        this.emitHud(true);

        this.cameras.main.fadeIn(600, 0, 0, 0);
        var mobile = runningdevice == 'mobile';
        if (this.level === 0) {
            game.events.emit('hud-banner', 'The cave is collapsing!\nKeep moving!', 1800);
            this.time.delayedCall(2600, function () {
                game.events.emit('hud-banner', mobile ? 'Tap = hop   Hold = big jump' : 'SPACE = hop   Hold = big jump', 2200);
            });
            this.time.delayedCall(5600, function () {
                game.events.emit('hud-banner', mobile ? 'Swipe → to RAM through rock!' : '→ or SHIFT to RAM through rock!', 2200);
            });
        } else {
            game.events.emit('hud-banner', 'Deeper cave!\nThe cave is collapsing!', 1800);
        }
    }

    layout() {
        var w = this.scale.width, h = this.scale.height;
        this.sf = Math.min(w / DESIGN_W, h / DESIGN_H);
        this.viewW = w / this.sf;
        this.viewH = h / this.sf;
        var cam = this.cameras.main;
        cam.setZoom(this.sf);
        cam.centerOn(this.viewW / 2, DESIGN_H / 2);
        this.viewTop = DESIGN_H / 2 - this.viewH / 2;
        this.bgFar.setSize(this.viewW, DESIGN_H);
        this.bgMid.setSize(this.viewW, DESIGN_H);
        this.ceiling.setSize(this.viewW, 428);
        if (this.hs.length) { this.extend(this.dist + this.viewW + 1400); this.ensureChunks(); }
    }

    // ======================================================================
    // Floor height
    // ======================================================================
    genEndX() { return (this.hsBase + this.hs.length) * SAMPLE; }

    sampleAt(i) {
        var k = i - this.hsBase;
        if (k < 0) { k = 0; }
        if (k >= this.hs.length) { return this.curH; }
        return this.hs[k];
    }

    // floor height (y of the surface) at world x; PIT over lava
    H(x) {
        var f = x / SAMPLE, i = Math.floor(f), t = f - i;
        var a = this.sampleAt(i), b = this.sampleAt(i + 1);
        if (a >= PIT || b >= PIT) {
            var n = t < 0.5 ? a : b;
            return n >= PIT ? PIT : n;
        }
        return a + (b - a) * t;
    }

    micro(x) { return 5 * Math.sin(x * 0.058) + 3.5 * Math.sin(x * 0.16 + 1.7) + 2.2 * Math.sin(x * 0.39 + 0.6) + 1.2 * Math.sin(x * 0.83); }

    // smooth slope from the current height to a new one over L px
    legTo(target, L) {
        var h0 = this.curH, n = Math.max(1, Math.round(L / SAMPLE));
        for (var i = 1; i <= n; i++) {
            var e = (1 - Math.cos(i / n * Math.PI)) / 2;
            this.hs.push(h0 + (target - h0) * e + this.micro(this.genEndX()));
        }
        this.curH = target;
    }

    amp() { return Math.min(85, 56 + 8 * this.level); }

    genRun(len, amp) {
        var end = this.genEndX() + len;
        while (this.genEndX() < end) {
            var L = Phaser.Math.Between(150, 380);
            var d = Math.min(amp, L * 0.32);
            var target = Phaser.Math.Clamp(this.curH + Phaser.Math.FloatBetween(-d, d), CAVE_BASE - amp, CAVE_BASE + amp * 0.6);
            this.legTo(target, L);
        }
    }

    // speed the rover is expected to have when it reaches the part being generated now
    planSpeed() { return this.baseSpeed * (1 + 0.3 * Math.min(1, (this.caveTime + 3) / caveduration)); }

    // floor rises into a mound around a stalagmite so it looks rooted
    mound(cx) {
        for (var x = cx - MOUND_R; x <= cx + MOUND_R; x += SAMPLE) {
            var k = Math.round(x / SAMPLE) - this.hsBase;
            if (k < 0 || k >= this.hs.length || this.hs[k] >= PIT) { continue; }
            var d = Math.abs(x - cx) / MOUND_R;
            this.hs[k] -= MOUND_H * (0.5 + 0.5 * Math.cos(d * Math.PI));
        }
    }

    addStal(cx) {
        this.stalCount++;
        var r = Math.random(), v = r < 0.45 ? 0 : (r < 0.8 ? 1 : 2);
        if (this.level === 0 && this.stalCount <= 2) { v = 0; }
        var gem = null;
        if (Math.random() < stalagmitegemchance) {
            var g = Math.random();
            gem = g < gemsharepurple ? 'purple' : (g < gemsharepurple + gemsharered ? 'red' : 'blue');
        }
        this.mound(cx);
        this.stals.push({ id: ++this.stalId, cx: cx, v: v, gem: gem, smashed: false, spr: null });
    }

    addLake() {
        var B = Phaser.Math.Clamp(this.curH, CAVE_BASE - 30, CAVE_BASE + 30);
        this.legTo(B, 96);
        var reach = this.planSpeed() * 0.85;   // roughly how far a big jump carries
        var W = Phaser.Math.Between(170, Math.round(Math.max(200, Math.min(340, reach * 0.8))));
        var x0 = this.genEndX();
        for (var i = 0; i < Math.round(W / SAMPLE); i++) { this.hs.push(PIT); }
        var x1 = this.genEndX();
        this.curH = B;
        this.legTo(B + Phaser.Math.Between(-8, 8), 96);
        this.lakes.push({ x0: x0, x1: x1, lavaY: B + 34, spr: null, glow: null, nextSplash: 0 });
    }

    genFeature() {
        var opts = [['stal', 40], ['boulder', 13], ['lava', 20]];
        if (this.caveTime > 5 || this.level > 0) { opts.push(['stal2', 14]); }
        if (this.caveTime > 12 || this.level > 0) { opts.push(['lavastal', 10]); }
        if (this.level > 0) { opts.push(['boulderstal', 8]); }
        var pick;
        for (var tries = 0; tries < 4; tries++) {
            var total = 0, i;
            for (i = 0; i < opts.length; i++) { total += opts[i][1]; }
            var r = Math.random() * total;
            for (i = 0; i < opts.length; i++) { r -= opts[i][1]; if (r <= 0) { pick = opts[i][0]; break; } }
            if (!(pick === this.lastFeature && pick === this.prevFeature)) { break; }
        }
        this.prevFeature = this.lastFeature;
        this.lastFeature = pick;
        var j = function () { return Phaser.Math.Between(-10, 10); };
        if (pick === 'stal' || pick === 'boulderstal') {
            this.legTo(this.curH + j(), 120);
            var cx = this.genEndX();
            this.legTo(this.curH + j(), 120);
            this.addStal(cx);
            if (pick === 'boulderstal') { this.boulders.push({ wx: cx + 700, spr: null }); }
        } else if (pick === 'stal2') {
            this.legTo(this.curH + j(), 120);
            var a = this.genEndX();
            this.legTo(this.curH + j(), Phaser.Math.Between(150, 230));
            var b = this.genEndX();
            this.legTo(this.curH + j(), 120);
            this.addStal(a);
            this.addStal(b);
        } else if (pick === 'boulder') {
            this.genRun(200, this.amp() * 0.5);
            this.boulders.push({ wx: this.genEndX() + 300, spr: null });
        } else if (pick === 'lava') {
            this.addLake();
        } else if (pick === 'lavastal') {
            this.addLake();
            this.legTo(this.curH + j(), Phaser.Math.Between(150, 220));
            var c = this.genEndX();
            this.legTo(this.curH + j(), 120);
            this.addStal(c);
        }
    }

    extend(toX) {
        while (this.genEndX() < toX) {
            if (this.exiting || this.genEndX() < 900) {
                this.genRun(300, this.exiting ? 14 : 20);
            } else {
                this.genFeature();
                var len = this.planSpeed() * Phaser.Math.FloatBetween(0.55, 1.6) * Math.max(0.7, 1 - 0.06 * this.level);
                this.genRun(Math.max(220, len), this.amp());
            }
        }
    }

    // ======================================================================
    // Painting the floor (one canvas per 512 px piece)
    // ======================================================================
    ensureChunks() {
        var first = Math.floor((this.dist - 64) / CHUNK_W);
        var last = Math.floor((this.dist + this.viewW + 64) / CHUNK_W);
        this.extend((last + 1) * CHUNK_W + 300);
        for (var k in this.chunks) {
            var ci = +k;
            if (ci < first) {
                this.chunks[k].img.setVisible(false);
                this.chunkPool.push(this.chunks[k]);
                delete this.chunks[k];
            }
        }
        for (var c = first; c <= last; c++) {
            if (!this.chunks[c]) {
                var slot = this.chunkPool.pop() || this.newChunkSlot();
                this.drawChunk(slot, c);
                slot.img.setVisible(true);
                this.chunks[c] = slot;
            }
            this.chunks[c].img.x = c * CHUNK_W - this.dist;
        }
        this.drawnEnd = (last + 1) * CHUNK_W;
    }

    newChunkSlot() {
        var key = 'cavechunk' + this.chunkSlots.length;
        if (this.textures.exists(key)) { this.textures.remove(key); }
        var tex = this.textures.createCanvas(key, CHUNK_W, CH_H);
        var img = this.add.image(0, CH_TOP, key).setOrigin(0, 0).setDepth(DEPTH.floor);
        var slot = { key: key, tex: tex, img: img };
        this.chunkSlots.push(slot);
        return slot;
    }

    drawChunk(slot, ci) {
        var ctx = slot.tex.getContext();
        var x0 = ci * CHUNK_W, px, h, i;
        ctx.clearRect(0, 0, CHUNK_W, CH_H);
        var hts = [];
        for (px = 0; px <= CHUNK_W; px += 4) { hts.push(this.H(x0 + px)); }

        // rock fill
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, CH_H);
        for (i = 0; i < hts.length; i++) { ctx.lineTo(i * 4, hts[i] >= PIT ? CH_H + 20 : hts[i] - CH_TOP); }
        ctx.lineTo(CHUNK_W, CH_H);
        ctx.closePath();
        ctx.fillStyle = ctx.createPattern(this.textures.get('cave-ground-fill').getSourceImage(), 'repeat');
        ctx.fill();
        ctx.clip();
        var grad = ctx.createLinearGradient(0, 60, 0, CH_H);
        grad.addColorStop(0, 'rgba(24,12,32,0)');
        grad.addColorStop(1, 'rgba(24,12,32,0.6)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, CHUNK_W, CH_H);
        ctx.restore();

        // cliff edges at lava pits
        for (i = 0; i < hts.length - 1; i++) {
            var a = hts[i] >= PIT, b = hts[i + 1] >= PIT;
            if (a !== b) {
                var ex = i * 4 + 2, eh = (a ? hts[i + 1] : hts[i]) - CH_TOP;
                var g2 = ctx.createLinearGradient(ex + (a ? 0 : 0), 0, ex + (a ? 14 : -14), 0);
                g2.addColorStop(0, 'rgba(30,16,32,0.85)');
                g2.addColorStop(1, 'rgba(30,16,32,0)');
                ctx.fillStyle = g2;
                ctx.fillRect(a ? ex : ex - 14, eh, 14, CH_H);
                ctx.fillStyle = '#2B1B33';
                ctx.fillRect(ex - 2, eh - 2, 4, CH_H);
            }
        }

        // crust (the walkable top skin), bent along the floor
        var crust = this.textures.get('cave-ground-crust').getSourceImage();
        for (px = 0; px < CHUNK_W; px += 2) {
            h = this.H(x0 + px + 1);
            if (h >= PIT) { continue; }
            ctx.drawImage(crust, (x0 + px) % 256, 0, 2, 64, px, h - 16 - CH_TOP, 2, 64);
        }

        // small crystal clusters here and there
        var rnd = seeded(ci * 7919 + 13);
        var n = rnd() < 0.6 ? 1 : 0;
        if (rnd() < 0.35) { n++; }
        for (i = 0; i < n; i++) {
            var cx = 30 + rnd() * (CHUNK_W - 60), ch = this.H(x0 + cx);
            if (ch >= PIT || this.nearStal(x0 + cx, 120)) { continue; }
            this.drawCrystals(ctx, cx, ch - CH_TOP + 3, rnd);
        }

        // rubble around the stalagmite roots (drawn over the floor, so it overlaps their base)
        for (i = 0; i < this.stals.length; i++) {
            var s = this.stals[i];
            if (s.cx < x0 - 110 || s.cx > x0 + CHUNK_W + 110) { continue; }
            var sr = seeded(s.id * 104729 + 7);
            for (var k = 0; k < 5; k++) {
                var side = sr() < 0.5 ? -1 : 1;
                var dx = side * (55 + sr() * 45);
                var size = 3 + sr() * 4;
                var ph = this.H(s.cx + dx);
                if (ph >= PIT) { continue; }
                this.drawPebble(ctx, s.cx + dx - x0, ph - CH_TOP - size * 0.35, size, sr);
            }
        }
        slot.tex.refresh();
    }

    nearStal(x, r) {
        for (var i = 0; i < this.stals.length; i++) { if (Math.abs(this.stals[i].cx - x) < r) { return true; } }
        return false;
    }

    drawPebble(ctx, x, y, r, rnd) {
        var pts = 6, cols = ['#B5654A', '#8A4B3A', '#A65A44'];
        ctx.beginPath();
        for (var i = 0; i < pts; i++) {
            var ang = i / pts * Math.PI * 2 + rnd() * 0.5;
            var rr = r * (0.75 + rnd() * 0.35);
            var px = x + Math.cos(ang) * rr, py = y + Math.sin(ang) * rr * 0.75;
            if (i === 0) { ctx.moveTo(px, py); } else { ctx.lineTo(px, py); }
        }
        ctx.closePath();
        ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
        ctx.fill();
        ctx.lineWidth = r > 6 ? 2.5 : 2;
        ctx.strokeStyle = '#2B1B33';
        ctx.stroke();
        ctx.fillStyle = 'rgba(217,140,95,0.9)';
        ctx.fillRect(x - r * 0.4, y - r * 0.45, Math.max(1.5, r * 0.45), Math.max(1.5, r * 0.25));
    }

    drawCrystals(ctx, x, y, rnd) {
        var col = rnd() < 0.5 ? '#3FD6C6' : '#A66BFF';
        ctx.save();
        ctx.shadowColor = col;
        ctx.shadowBlur = 10;
        for (var i = 0; i < 3; i++) {
            var hgt = 9 + rnd() * 10, wid = 4 + rnd() * 3, bx = x + (i - 1) * 7, lean = (i - 1) * 4;
            ctx.beginPath();
            ctx.moveTo(bx - wid, y);
            ctx.lineTo(bx + lean, y - hgt);
            ctx.lineTo(bx + wid, y);
            ctx.closePath();
            ctx.fillStyle = col;
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = '#2B1B33';
            ctx.stroke();
        }
        ctx.restore();
    }

    // ======================================================================
    // Particles
    // ======================================================================
    makeEmitters() {
        var P = this;
        var add = function (key, cfg, depth) {
            cfg.emitting = cfg.emitting || false;
            return P.add.particles(0, 0, key, cfg).setDepth(depth);
        };
        var E = DEPTH.effect;
        this.fx = {
            dust: add('p-dust', { lifespan: { min: 350, max: 750 }, speedX: { min: -170, max: -40 }, speedY: { min: -70, max: -10 },
                scale: { start: 0.35, end: 1.0 }, alpha: { start: 0.5, end: 0 }, tint: 0xc9a08c }, E),
            bigDust: add('dust-cloud', { frame: [2, 3], lifespan: { min: 500, max: 1000 }, speed: { min: 40, max: 160 }, angle: { min: 180, max: 360 },
                scale: { start: 0.35, end: 0.9 }, alpha: { start: 0.85, end: 0 } }, E),
            pebble: add('rock-chunks', { frame: [0, 1, 2, 3, 4, 5], lifespan: { min: 700, max: 1200 }, speed: { min: 150, max: 420 }, angle: { min: 200, max: 340 },
                gravityY: 1500, rotate: { min: 0, max: 360 }, scale: { min: 0.22, max: 0.45 } }, E),
            spark: add('p-spark', { lifespan: { min: 150, max: 320 }, speed: { min: 200, max: 520 }, angle: { min: 0, max: 360 },
                scale: { start: 0.9, end: 0 }, tint: 0xffe6a0, blendMode: 'ADD' }, E),
            ember: add('p-ember', { lifespan: { min: 1100, max: 2200 }, speedX: { min: -30, max: 30 }, speedY: { min: -90, max: -25 },
                scale: { start: 0.7, end: 0.1 }, alpha: { start: 1, end: 0 }, blendMode: 'ADD' }, DEPTH.lava + 0.2),
            drop: add('p-drop', { lifespan: { min: 800, max: 1300 }, speed: { min: 160, max: 430 }, angle: { min: 235, max: 305 },
                gravityY: 1400, scale: { min: 0.5, max: 1.1 } }, E),
            smoke: add('p-dust', { lifespan: { min: 700, max: 1300 }, speedX: { min: -40, max: 40 }, speedY: { min: -120, max: -40 },
                scale: { start: 0.6, end: 1.8 }, alpha: { start: 0.55, end: 0 }, tint: 0x3a2a34 }, E),
            trail: add('p-dot', { lifespan: { min: 200, max: 380 }, speedX: { min: -320, max: -120 }, speedY: { min: -30, max: 30 },
                scale: { start: 0.55, end: 0 }, alpha: { start: 0.9, end: 0 }, tint: 0x3fd6ff, blendMode: 'ADD' }, DEPTH.rover - 0.1),
            sparkle: add('p-sparkle', { lifespan: { min: 300, max: 600 }, speed: { min: 60, max: 240 }, angle: { min: 0, max: 360 },
                scale: { start: 0.9, end: 0 }, blendMode: 'ADD' }, E + 0.1),
            rocks: add('rock-chunks', { frame: [0, 1, 2, 3, 4, 5], lifespan: { min: 900, max: 1400 }, speedX: { min: -40, max: 90 }, speedY: { min: 0, max: 220 },
                gravityY: 1600, rotate: { min: 0, max: 360 }, scale: { min: 0.45, max: 1.15 } }, DEPTH.wall + 0.5),
            wallDust: add('dust-cloud', { frame: [2, 3, 4], lifespan: { min: 700, max: 1300 }, speedX: { min: 30, max: 170 }, speedY: { min: -40, max: 40 },
                scale: { start: 0.6, end: 1.4 }, alpha: { start: 0.6, end: 0 } }, DEPTH.wall + 0.4)
        };
        // ambient: dust motes in the air, drifting crystal spores, drips from the ceiling
        this.add.particles(0, 0, 'p-dot', {
            x: { min: 0, max: 2200 }, y: { min: 160, max: 600 }, lifespan: { min: 4000, max: 7000 },
            speedX: { min: -70, max: -20 }, speedY: { min: -14, max: 14 }, scale: { min: 0.06, max: 0.16 },
            alpha: { start: 0.45, end: 0 }, tint: 0xffe2b8, blendMode: 'ADD', frequency: 110
        }).setDepth(DEPTH.caveMid + 0.5);
        this.add.particles(0, 0, 'p-shard', {
            x: { min: 0, max: 2200 }, y: { min: 200, max: 560 }, lifespan: { min: 3000, max: 5000 },
            speedX: { min: -90, max: -40 }, speedY: { min: -20, max: 10 }, scale: { min: 0.4, max: 0.8 }, rotate: { min: 0, max: 360 },
            alpha: { start: 0.8, end: 0 }, tint: [0x3fd6c6, 0xa66bff], blendMode: 'ADD', frequency: 420
        }).setDepth(DEPTH.caveMid + 0.6);
        this.add.particles(0, 0, 'p-drop', {
            x: { min: 0, max: 2200 }, y: { min: 120, max: 170 }, lifespan: 900, gravityY: 900,
            speedX: { min: -30, max: -10 }, scale: 0.3, tint: 0x9fd8ff, alpha: { start: 0.8, end: 0.3 }, frequency: 650
        }).setDepth(DEPTH.caveMid + 0.7);
    }

    burst(name, x, y, n) { this.fx[name].emitParticleAt(x, y, n); }

    // one-shot animated effect sprite that scrolls with the cave and removes itself
    effect(key, anim, x, y, opts) {
        opts = opts || {};
        var e = this.add.sprite(x, y, key, 0).setOrigin(0.5, opts.oy !== undefined ? opts.oy : 0.5)
            .setDepth(opts.depth || DEPTH.effect).setScale(opts.scale || 1);
        if (opts.tint) { e.setTint(opts.tint); }
        e.scrolls = opts.scrolls !== false;
        e.play(anim);
        e.once('animationcomplete', function () { e.destroy(); });
        if (e.scrolls) { this.fxSprites.push(e); }
        return e;
    }

    // ======================================================================
    // Input
    // ======================================================================
    onPointerDown(p) {
        if (this.dead || inHudZone(p) || p.downTime <= this.lastPointerDown) { return; }
        this.swipe = { id: p.id, x: p.x, y: p.y, used: false };
        this.pending = { p: p, id: p.id, t: this.t };
    }

    onPointerMove(p) {
        var s = this.swipe;
        if (!s || s.used || s.id !== p.id || !p.isDown) { return; }
        var dx = p.x - s.x, dy = p.y - s.y, thr = 30 * Math.max(1, this.sf);
        if (dx > thr && Math.abs(dy) < dx * 0.8) {
            s.used = true;
            if (this.pending && this.pending.id === p.id) { this.pending = null; }
            this.tryRam();
        }
    }

    onPointerUp(p) {
        if (this.pending && this.pending.id === p.id) {
            this.pending = null;
            this.ptrJump = null;
            this.jumpPress(true);
        }
        if (this.swipe && this.swipe.id === p.id) { this.swipe = null; }
    }

    jumpHeld() {
        if (this.jumpByPtr) { return !!(this.ptrJump && this.ptrJump.isDown); }
        return this.jumpKeys.some(function (k) { return k.isDown; });
    }

    jumpPress(byPtr) {
        this.jumpByPtr = !!byPtr;
        if (this.canJump()) { this.doJump(); } else { this.jumpBuffer = this.t + 0.13; }
    }

    canJump() {
        if (this.dead) { return false; }
        return this.onGround || (this.jumpState === null && this.t - this.lastGround < 0.1);
    }

    doJump() {
        this.vy = -Math.sqrt(2 * cavegravity * cavesmalljump);
        this.jumpState = 'small';
        this.jumpStartY = this.ry;
        this.jumpStartT = this.t;
        this.onGround = false;
        this.airStart = this.t;
        this.jumpBuffer = -1;
        this.gScale = 1;
        this.landing = false;
        this.burst('dust', ROVER_X - 20, this.ry - 4, 5);
        game.events.emit('hud-jump', true);
        this.time.delayedCall(140, function () { game.events.emit('hud-jump', false); });
    }

    isRamming() { return this.t < this.ramUntil; }

    tryRam() {
        if (this.dead || this.finished || this.t < this.ramReadyAt) { return; }
        this.ramUntil = this.t + ramduration;
        this.ramReadyAt = this.ramUntil + ramcooldown;
        this.burst('sparkle', ROVER_X + 40, this.ry - 60, 25);
        this.burst('spark', ROVER_X - 20, this.ry - 50, 15);
        this.sound.play('startbutton', { volume: 0.6, rate: 1.6 });
        this.sound.play('explosionsound', { volume: 0.25, rate: 1.5 });
        var cam = this.cameras.main;
        cam.shake(250, 0.012);
        cam.flash(150, 255, 200, 80);
    }

    // ======================================================================
    // Update
    // ======================================================================
    update(time, delta) {
        var dt = Math.min(delta, 50) / 1000;
        this.t += dt;
        if (!this.dead && !this.finished) { this.caveTime += dt; }

        if (!this.dead) { this.handleKeys(); }

        // world speed
        var factor = 1;
        var k = (this.t - this.slowStart) / 0.8;
        if (k < 1 && !this.lavaBounce) { factor = 0.35 + 0.65 * k; }
        var ramming = this.isRamming();
        var progress = Math.min(1, this.caveTime / caveduration);
        this.speed = this.dead ? 0 : this.baseSpeed * (1 + 0.3 * progress) * factor * (ramming ? ramspeed : 1);
        this.dist += this.speed * dt;

        // trim old floor samples
        var keepFrom = Math.floor((this.dist - 700) / SAMPLE);
        if (keepFrom > this.hsBase + 200) {
            this.hs.splice(0, keepFrom - this.hsBase);
            this.hsBase = keepFrom;
        }
        this.ensureChunks();

        this.bgFar.tilePositionX = this.dist * 0.15;
        this.bgMid.tilePositionX = this.dist * 0.4;
        this.ceiling.tilePositionX = this.dist;

        // effect sprites move with the cave
        var dd = this.speed * dt;
        this.fxSprites = this.fxSprites.filter(function (e) { if (!e.active) { return false; } e.x -= dd; return true; });
        if (!this.dead) { this.updateRover(dt); }
        this.updateStals();
        this.updateBoulders(dt);
        this.updateLakes();
        this.updateCollapse(dt, k < 1);
        if (!this.dead && !this.finished) { this.checkHits(); }

        // exit
        if (!this.exiting && !this.dead && this.caveTime >= caveduration) { this.startExit(); }
        if (this.exiting && !this.finished && !this.dead && this.t >= this.exitT) { this.finishCave(); }

        this.emitHud(false);
    }

    handleKeys() {
        var JD = Phaser.Input.Keyboard.JustDown;
        for (var i = 0; i < this.jumpKeys.length; i++) {
            if (JD(this.jumpKeys[i])) { this.ptrJump = null; this.jumpPress(false); }
        }
        for (i = 0; i < this.ramKeys.length; i++) {
            if (JD(this.ramKeys[i])) { this.tryRam(); }
        }
        // a touch becomes a jump after 70 ms unless it turned into a swipe
        if (this.pending && this.t - this.pending.t >= 0.07) {
            this.ptrJump = this.pending.p;
            this.pending = null;
            this.jumpPress(true);
        }
        if (this.jumpBuffer > 0 && this.t < this.jumpBuffer && this.canJump()) { this.doJump(); }
    }

    support(x) {
        var best = PIT;
        for (var o = -26; o <= 26; o += 26) {
            var h = this.H(x + o);
            if (h < best) { best = h; }
        }
        return best;
    }

    lakeAt(x) {
        for (var i = 0; i < this.lakes.length; i++) {
            var L = this.lakes[i];
            if (x >= L.x0 - 30 && x <= L.x1 + 30) { return L; }
        }
        return null;
    }

    updateRover(dt) {
        var rx = this.dist + ROVER_X;
        var hold = (cavelongholdms - (this.jumpByPtr ? 70 : 0)) / 1000;
        if (this.jumpState === 'small' && this.vy < 0 && this.t - this.jumpStartT >= hold && this.jumpHeld()) {
            var risen = this.jumpStartY - this.ry;
            this.gScale = 0.8;
            this.vy = -Math.sqrt(2 * cavegravity * this.gScale * Math.max(20, cavelongjump - risen));
            this.jumpState = 'long';
        }

        this.vy += cavegravity * this.gScale * dt;
        this.ry += this.vy * dt;
        var sup = this.support(rx);
        if (sup < PIT && this.ry >= sup && this.vy >= 0) {
            if (!this.onGround) { this.land(); }
            this.ry = sup;
            this.vy = 0;
            this.onGround = true;
            this.lastGround = this.t;
        } else if (sup < PIT && this.onGround && this.vy >= 0 && sup - this.ry < 20) {
            this.ry = sup;          // follow the floor downhill
            this.vy = 0;
            this.lastGround = this.t;
        } else if (this.onGround) {
            this.onGround = false;
            this.airStart = this.t;
        }

        // lava
        if (!this.onGround && sup >= PIT) {
            var lake = this.lakeAt(rx);
            if (lake && this.ry > lake.lavaY + 12) { this.lavaHit(lake); }
        }

        // tilt with the floor, lean in the air
        var target;
        if (this.onGround) {
            var a = this.H(rx - 30), b = this.H(rx + 30);
            target = (a < PIT && b < PIT) ? Phaser.Math.RadToDeg(Math.atan2(b - a, 60)) : 0;
            target = Phaser.Math.Clamp(target, -30, 30);
        } else {
            target = this.vy < 0 ? -9 : 7;
        }
        this.roverAngle += (target - this.roverAngle) * Math.min(1, dt * 12);

        var ramming = this.isRamming();
        var pl = this.player;
        pl.setPosition(ROVER_X, this.ry + 3).setAngle(this.roverAngle);
        if (ramming) {
            if (!this.ramWas) { pl.setOrigin(0.66, 1); pl.play('ram-start'); pl.chain('ram-loop'); this.hurting = false; this.landing = false; }
            // speed burst: long fiery trail, sparks off the nose, steady rumble
            this.burst('trail', ROVER_X - 30, this.ry - 50 + Phaser.Math.Between(-30, 30), 5);
            this.burst('trail', ROVER_X - 80, this.ry - 40 + Phaser.Math.Between(-20, 20), 3);
            if (Math.random() < 0.6) { this.burst('spark', ROVER_X + 55, this.ry - 60 + Phaser.Math.Between(-15, 15), 2); }
            this.cameras.main.shake(40, 0.003);
        } else {
            if (this.ramWas) { pl.setOrigin(0.5, 1); pl.chain(); }
            if (!this.hurting && !this.landing) {
                if (this.onGround) { pl.play('drive-right', true); }
                else { pl.play(this.vy < 0 ? 'jump-rise' : 'jump-fall', true); }
            }
        }
        this.ramWas = ramming;

        // dust from the wheels
        if (this.onGround && this.t >= this.nextDust) {
            this.nextDust = this.t + 0.05;
            this.burst('dust', ROVER_X - 30 + Phaser.Math.Between(-8, 8), this.ry - 3, 1);
        }
    }

    land() {
        var air = this.t - this.airStart;
        this.jumpStateWas = this.jumpState;
        this.jumpState = null;
        this.gScale = 1;
        this.lavaBounce = false;
        if (air > 0.25) {
            var n = this.jumpStateWas === 'long' ? 10 : 6;
            this.burst('dust', ROVER_X - 10, this.ry - 2, n);
            this.burst('dust', ROVER_X + 20, this.ry - 2, n / 2);
            this.burst('pebble', ROVER_X, this.ry - 4, air > 0.6 ? 5 : 2);
            if (air > 0.6) { this.effect('dust-cloud', 'dust-puff', ROVER_X - 10, this.ry - 20, { scale: 0.8 }); }
            if (!this.isRamming() && !this.hurting) {
                this.landing = true;
                this.player.play('land');
                this.player.once('animationcomplete', function () { this.landing = false; }, this);
            }
        }
    }

    // ======================================================================
    // Stalagmites, boulders, lava
    // ======================================================================
    updateStals() {
        var right = this.viewW + 150;
        for (var i = this.stals.length - 1; i >= 0; i--) {
            var s = this.stals[i], sx = s.cx - this.dist;
            if (!s.spr && sx < right && this.H(s.cx) < PIT) {
                s.gy = this.H(s.cx);
                s.apex = s.gy + STAL_SINK - STAL[s.v].top;
                s.half = STAL[s.v].half;
                s.spr = this.add.image(sx, s.gy + STAL_SINK, 'stalagmite', s.v).setOrigin(0.5, 1).setDepth(DEPTH.stalag)
                    .setTint(0xffffff, 0xffffff, 0xa07a80, 0xa07a80);
                // rocky root collar in front of the base, so it grows out of the floor
                // drawn just behind the floor: only its rocky top pokes out around the base
                s.root = this.add.image(sx, s.gy + 34, 'stalagmite-root', s.v).setOrigin(0.5, 1).setDepth(DEPTH.stalag + 0.01)
                    .setScale(0.8 + 0.08 * s.v, 0.95);
            }
            if (s.spr) { s.spr.x = sx; }
            if (s.root) { s.root.x = sx; }
            if (s.smashSpr) { s.smashSpr.x = sx; }
            if (sx < -200) {
                if (s.spr) { s.spr.destroy(); }
                if (s.smashSpr) { s.smashSpr.destroy(); }
                if (s.root) { s.root.destroy(); }
                this.stals.splice(i, 1);
            }
        }
    }

    smash(s, byRam) {
        if (s.smashed) { return; }
        s.smashed = true;
        var sx = s.cx - this.dist;
        if (s.spr) { s.spr.setVisible(false); }
        s.smashSpr = this.add.sprite(sx, s.gy + STAL_SINK, 'stalagmite-smash', 0).setOrigin(0.5, 1).setDepth(DEPTH.stalag)
            .setScale(STAL[s.v].top / 141).setTint(0xffffff, 0xffffff, 0xa07a80, 0xa07a80);
        s.smashSpr.play('stal-smash');
        var my = s.gy - STAL[s.v].top * 0.4;
        this.burst('pebble', sx, my, 14);
        this.burst('bigDust', sx, s.gy - 20, 4);
        this.effect('dust-cloud', 'dust-puff', sx, s.gy - 40, { scale: 1.3 });
        this.burst('spark', sx - 20, my, 8);
        this.sound.play('explosionsound', { volume: 0.22, rate: 1.5 });
        if (byRam) {
            addScore(2);
            if (s.gem) { this.popGem(s); }
        }
    }

    popGem(s) {
        var g = GEMS[s.gem], sx = s.cx - this.dist, y0 = s.apex + 40;
        var spr = this.add.sprite(sx, y0, g.key, 0).setDepth(DEPTH.effect + 0.2).setScale(g.scale).play(g.anim);
        this.fx.sparkle.setParticleTint(g.tint);
        this.burst('sparkle', sx, y0, 16);
        this.effect('gem-burst', 'gem-burst', sx, y0, { tint: g.tint, scale: 1.3 });
        var tx = this.viewW - 330, ty = this.viewTop + 50;
        var scene = this;
        this.tweens.add({
            targets: spr, y: y0 - 90, duration: 320, ease: 'Quad.easeOut',
            onComplete: function () {
                scene.tweens.add({
                    targets: spr, x: tx, y: ty, scale: g.scale * 0.6, duration: 480, ease: 'Quad.easeIn',
                    onUpdate: function () { if (Math.random() < 0.5) { scene.fx.sparkle.setParticleTint(g.tint); scene.burst('sparkle', spr.x, spr.y, 1); } },
                    onComplete: function () {
                        scene.fx.sparkle.setParticleTint(g.tint);
                        scene.burst('sparkle', tx, ty, 10);
                        scene.effect('gem-burst', 'gem-burst', tx, ty, { tint: g.tint, scrolls: false, depth: DEPTH.exitGlow });
                        spr.destroy();
                        if (!scene.dead) { addScore(g.value); }
                        scene.sound.play('collectinggem', { volume: 0.5 });
                    }
                });
            }
        });
        if (s.gem === 'purple') { game.events.emit('hud-notify', 'Rare purple gem! +25'); }
        else if (s.gem === 'red') { game.events.emit('hud-notify', 'Red gem! +10'); }
    }

    updateBoulders(dt) {
        for (var i = this.boulders.length - 1; i >= 0; i--) {
            var b = this.boulders[i];
            if (!b.spr) {
                if (b.wx - this.dist > this.viewW + 120) { continue; }
                b.spr = this.add.sprite(0, 0, 'boulder', 0).setOrigin(0.5, 1).setDepth(DEPTH.boulder).setScale(0.72).play('boulder-roll');
                b.extra = Phaser.Math.Between(140, 220);
                b.r = 43;
                b.sinking = false;
                b.nextDust = 0;
            }
            if (!b.sinking) { b.wx -= b.extra * dt; }
            var h = this.H(b.wx), bx = b.wx - this.dist;
            if (!b.sinking && h >= PIT) {
                var lake = this.lakeAt(b.wx);
                b.sinking = true;
                b.by = lake ? lake.lavaY : b.spr.y;
                this.splash(bx, b.by, 14);
                this.effect('lava-splash', 'lava-splash', bx, b.by + 6, { oy: 1, depth: DEPTH.boulder + 0.1 });
                this.tweens.add({ targets: b.spr, y: b.by + 110, alpha: 0, duration: 600, ease: 'Quad.easeIn' });
            }
            if (!b.sinking) {
                b.spr.setPosition(bx, h + 4);
                if (this.t >= b.nextDust) { b.nextDust = this.t + 0.08; this.burst('dust', bx + 30, h - 2, 1); }
                // boulders crush stalagmites in their way
                for (var j = 0; j < this.stals.length; j++) {
                    var s = this.stals[j];
                    if (s.spr && !s.smashed && Math.abs(s.cx - b.wx) < s.half + 30) { this.smash(s, false); }
                }
            } else {
                b.spr.x = bx;
            }
            if (bx < -200 || (b.sinking && b.spr.alpha <= 0.01)) {
                b.spr.destroy();
                this.boulders.splice(i, 1);
            }
        }
    }

    smashBoulder(b) {
        var bx = b.spr.x, by = b.spr.y - b.r;
        this.burst('pebble', bx, by, 18);
        this.burst('bigDust', bx, by + 20, 5);
        this.effect('dust-cloud', 'dust-puff', bx, by, { scale: 1.4 });
        this.burst('spark', bx - 20, by, 10);
        this.sound.play('explosionsound', { volume: 0.3, rate: 1.2 });
        b.spr.destroy();
        this.boulders.splice(this.boulders.indexOf(b), 1);
    }

    updateLakes() {
        for (var i = this.lakes.length - 1; i >= 0; i--) {
            var L = this.lakes[i], lx = L.x0 - this.dist;
            if (!L.spr && lx < this.viewW + 300) {
                var W = L.x1 - L.x0 + 48;
                L.spr = this.add.tileSprite(lx - 24, L.lavaY - 30, W, 128, 'lava-surface', 0).setOrigin(0, 0).setDepth(DEPTH.lava);
                L.spr.tilePositionX = L.x0 % 256;
                L.deep = this.add.rectangle(lx - 24, L.lavaY + 96, W, 700, 0x7a1d18).setOrigin(0, 0).setDepth(DEPTH.lava);
                L.glow = this.add.image(lx + W / 2 - 24, L.lavaY - 10, 'p-dot').setDepth(DEPTH.lava - 0.1)
                    .setScale(W / 14, 7).setTint(0xff7a1a).setAlpha(0.35).setBlendMode('ADD');
            }
            if (!L.spr) { continue; }
            L.spr.x = lx - 24;
            L.deep.x = lx - 24;
            L.spr.setFrame(Math.floor(this.t * 8) % 8);
            L.glow.x = lx + (L.x1 - L.x0) / 2;
            L.glow.setAlpha(0.3 + 0.08 * Math.sin(this.t * 3 + i));
            var W2 = L.x1 - L.x0;
            if (lx < this.viewW && lx + W2 > 0) {
                if (Math.random() < 0.35) { this.burst('ember', lx + Math.random() * W2, L.lavaY - 4, 1); }
                if (this.t >= L.nextSplash) {
                    L.nextSplash = this.t + Phaser.Math.FloatBetween(0.35, 1.0);
                    var sxp = lx + 24 + Math.random() * (W2 - 48);
                    if (Math.random() < 0.6) {
                        this.effect('lava-bubble', 'lava-bubble', sxp, L.lavaY + 4, { oy: 1, depth: DEPTH.lava + 0.1, scale: Phaser.Math.FloatBetween(0.7, 1.1) });
                    } else if (Math.random() < 0.5) {
                        this.effect('lava-splash', 'lava-splash', sxp, L.lavaY + 6, { oy: 1, depth: DEPTH.lava + 0.1, scale: 0.55 });
                    }
                    this.burst('drop', sxp, L.lavaY - 6, Phaser.Math.Between(2, 5));
                    this.burst('ember', sxp, L.lavaY - 6, 3);
                }
            }
            if (L.x1 - this.dist < -150) {
                L.spr.destroy();
                L.glow.destroy();
                L.deep.destroy();
                this.lakes.splice(i, 1);
            }
        }
    }

    splash(x, y, n) {
        this.burst('drop', x, y - 6, n);
        this.burst('ember', x, y - 6, Math.round(n * 0.7));
        this.burst('smoke', x, y - 10, Math.round(n * 0.35));
    }

    lavaHit(lake) {
        if (this.hits >= 1 && this.t >= this.invUntil && !this.finished) { this.lavaDeath(lake); return; }
        var lavaX = ROVER_X;
        this.splash(lavaX, lake.lavaY, 30);
        this.effect('lava-splash', 'lava-splash', lavaX, lake.lavaY + 8, { oy: 1, depth: DEPTH.rover + 0.1, scale: 1.2 });
        this.cameras.main.shake(220, 0.012);
        this.ry = lake.lavaY + 12;
        // bounce out far enough to clear the rest of the lake
        var rx = this.dist + ROVER_X;
        var d = Math.max(0, lake.x1 - rx) + 90;
        var tAir = d / (this.baseSpeed * (1 + 0.3 * Math.min(1, this.caveTime / caveduration)));
        this.vy = -Phaser.Math.Clamp(cavegravity * tAir / 2, 900, 1700);
        this.gScale = 1;
        this.jumpState = 'bounce';
        this.lavaBounce = true;
        this.onGround = false;
        this.airStart = this.t;
        this.hit('lava');
    }

    checkHits() {
        var rx = this.dist + ROVER_X, ramming = this.isRamming();
        var left = rx - 30, right = rx + 38, bottom = this.ry - 6;
        var i;
        for (i = 0; i < this.stals.length; i++) {
            var s = this.stals[i];
            if (!s.spr || s.smashed || Math.abs(s.cx - rx) > s.half + 50) { continue; }
            var nx = Phaser.Math.Clamp(s.cx, left, right), dx = Math.abs(nx - s.cx);
            if (dx > s.half) { continue; }
            var topY = s.apex + (dx / s.half) * (s.gy + 10 - s.apex);
            if (ramming) { this.smash(s, true); continue; }   // burst flattens anything in its path, even mid-air
            if (bottom > topY + 6) {
                if (ramming) { this.smash(s, true); }
                else { this.smash(s, false); this.hit('rock'); }
            }
        }
        for (i = this.boulders.length - 1; i >= 0; i--) {
            var b = this.boulders[i];
            if (!b.spr || b.sinking) { continue; }
            var cx = b.spr.x, cy = b.spr.y - b.r;
            var qx = Phaser.Math.Clamp(cx, ROVER_X - 30, ROVER_X + 38), qy = Phaser.Math.Clamp(cy, this.ry - 80, this.ry - 4);
            var ddx = cx - qx, ddy = cy - qy;
            if (ddx * ddx + ddy * ddy < (b.r - 6) * (b.r - 6)) {
                if (ramming) { addScore(5); this.smashBoulder(b); }
                else { this.smashBoulder(b); this.hit('rock'); }
            }
        }
    }

    hit(kind) {
        if (window.MT_DEBUG) { console.log('HIT', kind, this.t.toFixed(2), 'ry', Math.round(this.ry), 'dist', Math.round(this.dist)); }
        if (this.dead || this.finished || this.t < this.invUntil) { return; }
        if (kind !== 'lava' && this.isRamming()) { return; }
        this.hits++;
        if (this.hits >= 2) { this.crush(); return; }   // (a 2nd hit by lava is handled in lavaDeath)
        this.recoverAt = this.t + caverecover;
        this.invUntil = this.t + 1.3;
        if (kind !== 'lava') { this.slowStart = this.t; }
        this.cameras.main.shake(220, 0.01);
        this.sound.play('explosionsound', { volume: 0.35 });
        this.burst('spark', ROVER_X + 30, this.ry - 50, 10);
        this.tweens.add({ targets: this.player, alpha: 0.35, duration: 90, yoyo: true, repeat: 6, onComplete: function () { this.player.setAlpha(1); }, callbackScope: this });
        if (kind !== 'lava') {
            this.hurting = true;
            this.player.play('hurt');
            this.player.once('animationcomplete', function () { this.hurting = false; }, this);
        }
        game.events.emit('hud-notify', 'The collapse is catching up!');
    }

    // ======================================================================
    // Collapse
    // ======================================================================
    updateCollapse(dt, slowed) {
        if (!this.dead) {
            if (this.hits === 1 && this.t >= this.recoverAt) {
                this.hits = 0;
                game.events.emit('hud-notify', 'You got away!');
            }
            var target = this.hits === 0 ? GAP_FAR : GAP_NEAR;
            if (slowed) { target = GAP_NEAR * 0.55; }
            if (this.exiting) { target = GAP_FAR + 350; }
            var rate = target < this.gap ? 3 : 0.6;
            this.gap += (target - this.gap) * Math.min(1, dt * rate);
        }
        var edge = ROVER_X - 48 - this.gap;
        this.wall.x = edge;
        this.wallBack[0].x = edge - 250;
        this.wallBack[1].x = edge - 500;
        var fillX = edge - 800;
        this.wallFill.x = fillX;
        this.wallFill.setSize(Math.max(1, fillX + 200), DESIGN_H + 600);
        this.wallFill.setVisible(fillX > -200);
        var danger = Phaser.Math.Clamp(1 - this.gap / GAP_FAR, 0, 1);
        this.danger = danger;

        // falling rocks and dust at the edge of the collapse
        if (edge > -150) {
            if (Math.random() < 0.45 + danger) {
                this.burst('rocks', edge + Phaser.Math.Between(-40, Math.round(60 + 160 * danger)), Phaser.Math.Between(60, 160), 1);
            }
            if (Math.random() < 0.7) { this.burst('wallDust', edge + Phaser.Math.Between(-30, 30), Phaser.Math.Between(180, 700), 1); }
        }
        if (danger > 0.55 && this.t >= this.nextShake && !this.dead) {
            this.nextShake = this.t + 0.35;
            this.cameras.main.shake(160, 0.0025 * danger);
        }
    }

    // second hit is a lava fall: the rover sinks out of sight instead of being crushed
    lavaDeath(lake) {
        this.dead = true;
        this.hits = 2;
        this.engine.setVolume(0);
        stopMusic();
        this.sound.play('explosionsound', { volume: 0.5, rate: 0.7 });
        var pl = this.player, ly = lake.lavaY;
        this.tweens.killTweensOf(pl);
        pl.chain();
        pl.setAlpha(1).setOrigin(0.5, 1).setPosition(ROVER_X, ly + 8);
        pl.play('hurt');
        this.splash(ROVER_X, ly, 34);
        this.effect('lava-splash', 'lava-splash', ROVER_X, ly + 8, { oy: 1, depth: DEPTH.rover + 0.1, scale: 1.4 });
        this.cameras.main.shake(300, 0.012);
        // drawn behind the lava so it disappears below the surface as it sinks
        pl.setDepth(DEPTH.lava - 0.05);
        this.tweens.add({ targets: pl, y: ly + 260, angle: 18, duration: 2200, ease: 'Sine.easeIn' });
        this.tweens.addCounter({
            from: 0, to: 1, duration: 1500,
            onUpdate: function (tw) {
                var v = tw.getValue();
                pl.setTint(Phaser.Display.Color.GetColor(255, Math.round(255 - 140 * v), Math.round(255 - 200 * v)));
            }
        });
        var bubbles = this.time.addEvent({
            delay: 120, repeat: 16, callback: function () {
                this.burst('smoke', ROVER_X + Phaser.Math.Between(-30, 30), ly - 6, 1);
                this.burst('ember', ROVER_X + Phaser.Math.Between(-40, 40), ly - 4, 2);
                if (Math.random() < 0.35) { this.effect('lava-bubble', 'lava-bubble', ROVER_X + Phaser.Math.Between(-40, 40), ly + 4, { oy: 1, depth: DEPTH.lava + 0.1 }); }
            }, callbackScope: this
        });
        this.time.delayedCall(2300, function () { this.endRun(); }, [], this);
    }

    // show the score and freeze the cave behind it
    endRun() {
        game.events.emit('hud-gameover');
        this.time.delayedCall(60, function () { if (this.sys.isActive()) { this.scene.pause(); } }, [], this);
    }

    crush() {
        if (!this.onGround) {
            var rx = this.dist + ROVER_X, sup = this.support(rx);
            if (sup >= PIT) {
                var lake = this.lakeAt(rx);
                if (lake) { this.lavaDeath(lake); return; }
            } else if (sup - this.ry > 4) {
                // fall to the floor first, then the cave comes down on it
                this.dead = true;
                this.engine.setVolume(0);
                stopMusic();
                var fall = Math.sqrt(2 * (sup - this.ry) / cavegravity) * 1000;
                this.tweens.killTweensOf(this.player);
                this.player.setAlpha(1).setOrigin(0.5, 1).chain();
                this.player.play('jump-fall', true);
                this.tweens.add({ targets: this.player, y: sup + 3, angle: 0, duration: Math.max(120, fall), ease: 'Quad.easeIn',
                    onComplete: function () {
                        this.ry = sup;
                        this.onGround = true;
                        this.burst('dust', ROVER_X, sup - 4, 8);
                        this.dead = false;
                        this.crush();
                    }, callbackScope: this });
                return;
            }
        }
        this.dead = true;
        this.hits = 2;
        this.engine.setVolume(0);
        stopMusic();
        this.sound.play('explosionsound', { volume: 0.6 });
        this.tweens.killTweensOf(this.player);
        this.player.setAlpha(1).setAngle(0).setOrigin(0.5, 1).setPosition(ROVER_X, this.ry + 3);
        this.player.chain();
        this.player.play('rover-crushed');
        this.tweens.add({ targets: this, gap: 10, duration: 600, ease: 'Quad.easeIn' });
        this.cameras.main.shake(800, 0.02);
        this.time.delayedCall(250, function () {
            this.burst('rocks', ROVER_X, this.viewTop + 120, 18);
            this.burst('pebble', ROVER_X, this.ry - 60, 16);
        }, [], this);
        this.time.delayedCall(450, function () {
            this.effect('dust-cloud', 'dust-puff', ROVER_X, this.ry - 50, { scale: 2.2, scrolls: false });
            this.burst('bigDust', ROVER_X, this.ry - 40, 12);
        }, [], this);
        this.time.delayedCall(2000, function () { this.endRun(); }, [], this);
    }

    // ======================================================================
    // Exit
    // ======================================================================
    startExit() {
        this.exiting = true;
        game.events.emit('hud-banner', 'Exit ahead!', 1500);
        // nothing new beyond the floor already painted (finish a lake if the cut lands in one)
        var cut = this.drawnEnd + CHUNK_W;
        var self = this;
        this.lakes.forEach(function (L) { if (L.x0 < cut && L.x1 + 100 > cut) { cut = L.x1 + 100; } });
        var keep = Math.max(1, Math.ceil(cut / SAMPLE) - this.hsBase);
        if (keep < this.hs.length) {
            this.hs.length = keep;
            var last = this.hs[this.hs.length - 1];
            this.curH = last >= PIT ? CAVE_BASE : last;
        }
        this.stals = this.stals.filter(function (s) { return s.spr || s.cx < cut - 100; });
        this.boulders = this.boulders.filter(function (b) { return b.spr; });
        this.lakes = this.lakes.filter(function (L) { return L.spr || L.x0 < cut; });
        this.exitT = this.t + 3.4;
        this.exitGlow = this.add.image(this.viewW + 80, 430, 'p-dot').setDepth(DEPTH.exitGlow).setBlendMode('ADD')
            .setTint(0xfff1d0).setAlpha(0).setScale(3);
        this.tweens.add({ targets: this.exitGlow, scale: 34, alpha: 0.95, duration: 3400, ease: 'Quad.easeIn' });
    }

    finishCave() {
        this.finished = true;
        game.events.emit('hud-banner', 'Back to the surface!', 1500);
        this.cameras.main.fadeOut(900, 255, 255, 255);
        this.cameras.main.once('camerafadeoutcomplete', function () {
            this.scene.start('main', { level: this.level + 1 });
        }, this);
    }

    // ======================================================================
    // HUD
    // ======================================================================
    emitHud(force) {
        var state, p = 1;
        if (this.isRamming()) { state = 'active'; p = (this.ramUntil - this.t) / ramduration; }
        else if (this.t < this.ramReadyAt) { state = 'charging'; p = 1 - (this.ramReadyAt - this.t) / (this.ramReadyAt - Math.max(0, this.ramUntil)); }
        else { state = 'ready'; }
        if (state === 'ready' && this.lastRamState === 'charging' && !this.dead) {
            this.fx.sparkle.setParticleTint(0xffd23f);
            this.burst('sparkle', ROVER_X, this.ry - 60, 10);
        }
        this.lastRamState = state;
        game.events.emit('hud-ram', state, Phaser.Math.Clamp(p, 0, 1));
        game.events.emit('hud-collapse', this.danger || 0, this.hits);
    }
}

var game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'gameDiv',
    backgroundColor: '#000000',
    scale: {
        mode: Phaser.Scale.RESIZE,
        width: window.innerWidth,
        height: window.innerHeight
    },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
    input: { activePointers: 2 },
    // Windows app (Tauri/WebView2): requestAnimationFrame only fires ~1x a second there, so drive the loop with timers (21 Dec 2026)
    fps: { target: 60, forceSetTimeOut: Licence.platform === 'windows' },
    scene: [InitScene, MainScene, CaveScene, HudScene]
});
