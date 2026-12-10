// Meteor Treasure — Phaser 4 version
// Scenes: 'init' = loading + splash screen, 'main' = surface gameplay.
// Tunable values (speeds, timings, chances) live at the top of index.html.

var DESIGN_W = 1366;
var DESIGN_H = 768;
var SKY_GROUND_ROW = 670;   // row in the sky images where the painted ground band starts (kept hidden under the ground)

var score = 0;

// Fixed drawing order (higher = drawn on top), so every browser stacks things the same way
var DEPTH = { sky: 0, ground: 1, gem: 3, explosion: 4, rover: 5, meteor: 6, dirt: 7, hud: 10, hudText: 11, popup: 20, popupText: 21 };

function isMuted() { return localStorage.volume == 0; }
function highScore() { return parseInt(localStorage.highscore, 10) || 0; }

// ---------------------------------------------------------------------------
// Splash / loading scene
// ---------------------------------------------------------------------------
class InitScene extends Phaser.Scene {
    constructor() { super('init'); }

    preload() {
        this.load.image('splashscreen', 'images/Splash-Screen.jpg');
        this.load.image('sky-day', 'images/sky-day.jpg');
        this.load.image('sky-night', 'images/sky-night.jpg');
        this.load.spritesheet('rover', 'images/rover.png', { frameWidth: 95, frameHeight: 120 });
        this.load.spritesheet('rover-explode-right', 'images/rover-explode-right.png', { frameWidth: 95, frameHeight: 120 });
        this.load.spritesheet('rover-explode-left', 'images/rover-explode-left.png', { frameWidth: 95, frameHeight: 120 });
        this.load.spritesheet('explode', 'images/Efx_Explosion_v02.png', { frameWidth: 50, frameHeight: 76 });
        this.load.spritesheet('dai', 'images/Sprites_BlueGem_42x50.png', { frameWidth: 42, frameHeight: 50 });
        this.load.spritesheet('reddai', 'images/redgem-sprite.png', { frameWidth: 44, frameHeight: 50 });
        this.load.spritesheet('bomb', 'images/Meteor_Sprites.png', { frameWidth: 48, frameHeight: 95 });
        this.load.image('ground', 'images/Ground_1366x768.png');
        this.load.image('dirt', 'images/dirtlayer.png');
        this.load.image('scorepanel', 'images/score-panel.png');
        this.load.image('scorepopup', 'images/Popup.png');
        this.load.image('left', 'images/left.png');
        this.load.image('right', 'images/right.png');
        this.load.image('pause', 'images/pause.png');
        this.load.image('play', 'images/play.png');
        this.load.image('fullvolume', 'images/fullvolume.png');
        this.load.image('novolume', 'images/novolume.png');

        this.load.audio('rovermoving', 'sound/Rover moving new 3.mp3');
        this.load.audio('gameplay', 'sound/Sci Fi theme 4.mp3');
        this.load.audio('gameend', 'sound/Game ending.mp3');
        this.load.audio('collectinggem', 'sound/Gem Collecting 3.mp3');
        this.load.audio('explosionsound', 'sound/Explosion 2.mp3');
        this.load.audio('startbutton', 'sound/Start button.mp3');

        this.load.on('progress', function (value) {
            var el = document.getElementById('loader-progress');
            if (el) { el.textContent = Math.round(value * 100) + '%'; }
        });
    }

    create() {
        var loader = document.getElementById('loader');
        if (loader) { loader.style.display = 'none'; }

        this.sound.mute = isMuted();
        this.createAnimations();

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
        var start = function () {
            if (started) { return; }
            started = true;
            this.sound.play('startbutton');
            this.tweens.add({
                targets: this.hint, alpha: 1, duration: 3000,
                onComplete: function () { this.scene.start('main'); }, callbackScope: this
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
        var range = function (key, from, to) { return a.generateFrameNumbers(key, { start: from, end: to }); };
        // New rover sheet: row 1 faces right (0-1 standing, 2-13 driving), row 2 faces left (14-15 standing, 16-27 driving)
        a.create({ key: 'stand-right', frames: range('rover', 0, 1), frameRate: 2, repeat: -1 });
        a.create({ key: 'drive-right', frames: range('rover', 2, 13), frameRate: 18, repeat: -1 });
        a.create({ key: 'stand-left', frames: range('rover', 14, 15), frameRate: 2, repeat: -1 });
        a.create({ key: 'drive-left', frames: range('rover', 16, 27), frameRate: 18, repeat: -1 });
        a.create({ key: 'explode-right', frames: range('rover-explode-right', 0, 11), frameRate: 10, repeat: 0 });
        a.create({ key: 'explode-left', frames: range('rover-explode-left', 0, 11), frameRate: 10, repeat: 0 });
        a.create({ key: 'burning', frames: range('bomb', 1, 4), frameRate: 12, repeat: -1 });
        a.create({ key: 'xplode', frames: range('explode', 1, 17), frameRate: 24, repeat: 0 });
        a.create({ key: 'sparkle', frames: range('dai', 1, 23), frameRate: 12, repeat: -1 });
        a.create({ key: 'redsparkle', frames: range('reddai', 1, 17), frameRate: 12, repeat: -1 });
    }
}

// ---------------------------------------------------------------------------
// Surface gameplay scene
// ---------------------------------------------------------------------------
class MainScene extends Phaser.Scene {
    constructor() { super('main'); }

    create() {
        this.die = false;
        this.paused = false;
        this.gameOver = false;
        this.restarting = false;
        this.popup = null;
        this.showhighscorenotification = true;
        this.meteoracc = meteoracceleration;
        this.playerface = 'right';
        score = 0;

        this.sound.mute = isMuted();
        this.music = this.sound.add('gameplay', { loop: true, volume: 0.3 });
        this.music.play();
        this.engine = this.sound.add('rovermoving', { loop: true, volume: 0 });
        this.engine.play();
        this.gameend = this.sound.add('gameend');

        // ---- Sky: night underneath, day on top; day fades out and back in ----
        this.skyNight = this.add.image(0, 0, 'sky-night').setOrigin(0.5, 0).setDepth(DEPTH.sky);
        this.skyDay = this.add.image(0, 0, 'sky-day').setOrigin(0.5, 0).setDepth(DEPTH.sky);

        // ---- Ground ----
        this.ground = this.add.image(0, 0, 'ground').setOrigin(0, 0).setDepth(DEPTH.ground);
        this.dirt = this.add.image(0, 0, 'dirt').setOrigin(0, 0).setDepth(DEPTH.dirt);

        // ---- Groups ----
        this.gems = this.physics.add.group({ allowGravity: false, immovable: true });
        this.explosions = this.add.group();
        this.bombs = this.physics.add.group();

        // ---- Rover ----
        this.player = this.physics.add.sprite(0, 0, 'rover', 0).setOrigin(0.5, 1).setDepth(DEPTH.rover);
        this.player.body.setAllowGravity(false);
        this.player.body.setCollideWorldBounds(true);
        this.player.body.setSize(70, 96).setOffset(12, 22);   // a little smaller than the frame: fairer hits
        this.player.play('stand-right');

        // ---- Day / night cycle (0 = day, 1 = night) ----
        this.night = { v: 0 };
        this.tweens.add({
            targets: this.night, v: 1,
            delay: dayduration, duration: skyfadeduration, hold: nightduration,
            yoyo: true, repeat: -1, repeatDelay: dayduration,
            ease: 'Sine.easeInOut',
            onUpdate: this.applyDayNight, callbackScope: this
        });

        // ---- HUD ----
        this.pauseBtn = this.add.image(0, 0, 'pause').setOrigin(0, 0).setInteractive({ useHandCursor: true });
        this.playBtn = this.add.image(0, 0, 'play').setOrigin(0, 0).setVisible(false);
        this.volOnBtn = this.add.image(0, 0, 'fullvolume').setOrigin(0, 0).setInteractive({ useHandCursor: true });
        this.volOffBtn = this.add.image(0, 0, 'novolume').setOrigin(0, 0).setInteractive({ useHandCursor: true });
        this.scorepanel = this.add.image(0, 0, 'scorepanel').setOrigin(0, 0);
        this.labelScore = this.add.text(0, 0, highScore() > 0 ? 'Beat ' + highScore() : '0', {
            fontFamily: 'Trebuchet MS, Verdana, Comic Sans MS', color: '#ffffff'
        });
        this.notifypopup = this.add.text(0, 0, '', {
            fontFamily: 'Arial', fontStyle: 'bold', color: '#ffffff', align: 'center'
        }).setOrigin(0.5).setAlpha(0);
        [this.pauseBtn, this.playBtn, this.volOnBtn, this.volOffBtn, this.scorepanel].forEach(function (o) { o.setDepth(DEPTH.hud); });
        this.labelScore.setDepth(DEPTH.hudText);
        this.notifypopup.setDepth(DEPTH.hudText);
        this.updateVolumeButtons();

        this.pauseBtn.on('pointerup', function () { if (!this.paused && !this.die) { this.setPause(true); } }, this);
        this.volOnBtn.on('pointerup', function () { this.setMuted(true); }, this);
        this.volOffBtn.on('pointerup', function () { this.setMuted(false); }, this);

        // Any tap resumes from pause (the pause button acts on pointer-up, so the same tap can't resume)
        this.input.on('pointerdown', function () { if (this.paused) { this.setPause(false); } }, this);

        if (runningdevice == 'mobile') {
            // Visual guides only: holding anywhere on the left/right half moves the rover
            this.leftpaddle = this.add.image(0, 0, 'left').setOrigin(0, 1).setAlpha(0.5);
            this.rightpaddle = this.add.image(0, 0, 'right').setOrigin(1, 1).setAlpha(0.5);
            this.leftpaddle.setDepth(DEPTH.hud);
            this.rightpaddle.setDepth(DEPTH.hud);
        }

        // ---- Input ----
        this.input.addPointer(1);   // allow two fingers
        this.cursor = this.input.keyboard.createCursorKeys();
        this.keyA = this.input.keyboard.addKey('A');
        this.keyD = this.input.keyboard.addKey('D');
        this.input.keyboard.on('keydown-P', function () { if (!this.die) { this.setPause(!this.paused); } }, this);
        this.input.keyboard.on('keydown-ESC', function () { if (!this.die) { this.setPause(!this.paused); } }, this);

        // ---- Collisions ----
        this.physics.add.overlap(this.player, this.gems, this.playerCollisionWithGem, null, this);
        this.physics.add.overlap(this.player, this.bombs, this.bombCollisionWithPlayer, null, this);

        // ---- Meteor spawner ----
        this.time.addEvent({ delay: meteorspawnms, loop: true, callback: this.createBomb, callbackScope: this });

        this.layout();
        this.scale.on('resize', this.layout, this);
        this.events.once('shutdown', function () {
            this.scale.off('resize', this.layout, this);
            this.anims.resumeAll();
            this.sound.stopAll();
        }, this);
    }

    // Position and size everything for the current screen size (also called on rotate / resize)
    layout() {
        var w = this.scale.width, h = this.scale.height;
        var sf = Math.min(w / DESIGN_W, h / DESIGN_H);
        this.sf = sf;
        this.groundHeight = Math.round(100 * sf);
        this.groundTop = h - this.groundHeight;
        this.physics.world.setBounds(0, 0, w, h);

        // Sky covers the screen, with its painted ground band hidden under our ground strip
        var skyScale = Math.max(w / DESIGN_W, this.groundTop / SKY_GROUND_ROW);
        var skyY = this.groundTop - SKY_GROUND_ROW * skyScale;
        this.skyNight.setScale(skyScale).setPosition(w / 2, skyY);
        this.skyDay.setScale(skyScale).setPosition(w / 2, skyY);

        this.ground.setPosition(0, this.groundTop).setDisplaySize(w, this.groundHeight);
        this.dirt.setPosition(0, this.groundTop - 9 * sf).setDisplaySize(w, 9 * sf);

        this.player.setScale(sf);
        this.player.y = this.groundTop;   // bottom of the treads is hidden behind the dirt line
        if (this.player.x === 0) { this.player.x = w / 2; }
        this.player.x = Phaser.Math.Clamp(this.player.x, 0, w);

        this.gems.getChildren().forEach(function (g) { g.setScale(sf); g.y = this.groundTop; }, this);

        // HUD (top-right): [score panel] [volume] [pause]
        var btn = Math.round(77 * sf);
        var top = 10;
        this.pauseBtn.setDisplaySize(btn, btn).setPosition(w - btn, top);
        this.playBtn.setDisplaySize(btn, btn).setPosition(w - btn, top);
        this.volOnBtn.setDisplaySize(btn, btn).setPosition(w - 2 * btn, top);
        this.volOffBtn.setDisplaySize(btn, btn).setPosition(w - 2 * btn, top);
        var pw = Math.round(339 * sf), ph = Math.round(83 * sf);
        this.scorepanel.setDisplaySize(pw, ph).setPosition(w - (pw + 2 * btn + 10), top);
        this.labelScore.setFontSize(Math.round(40 * sf)).setPosition(this.scorepanel.x + 15 * sf, top + Math.round(15 * sf));
        this.hudZone = new Phaser.Geom.Rectangle(this.scorepanel.x, 0, w - this.scorepanel.x, top + btn + 10);

        this.notifypopup.setFontSize(Math.round(30 * sf)).setPosition(w / 2, Math.round(50 * sf));

        if (this.leftpaddle) {
            var pad = 5;
            this.leftpaddle.setScale(sf).setPosition(pad, h - pad);
            this.rightpaddle.setScale(sf).setPosition(w - pad, h - pad);
        }

        if (this.popup) {
            this.popup.setDisplaySize(Math.round(747 * sf), Math.round(375 * sf)).setPosition(w / 2, h / 2);
            this.popupText.setFontSize(Math.round(100 * sf)).setPosition(w / 2, h / 2 + 25 * sf);
        }
    }

    applyDayNight() {
        var n = this.night.v;
        this.skyDay.setAlpha(1 - n);
        // Darken the ground and rover a little at night so they match the night sky
        var c = function (from, to) { return Math.round(from + (to - from) * n); };
        var groundTint = Phaser.Display.Color.GetColor(c(255, 150), c(255, 140), c(255, 190));
        var roverTint = Phaser.Display.Color.GetColor(c(255, 205), c(255, 200), c(255, 230));
        this.ground.setTint(groundTint);
        this.dirt.setTint(groundTint);
        if (!this.die) { this.player.setTint(roverTint); }
    }

    updateVolumeButtons() {
        var muted = isMuted();
        var hide = this.die && this.gameOver;
        this.volOnBtn.setVisible(!muted && !hide);
        this.volOffBtn.setVisible(muted && !hide);
    }

    setMuted(muted) {
        localStorage.volume = muted ? 0 : 1;
        this.sound.mute = muted;
        this.updateVolumeButtons();
    }

    setPause(pause) {
        this.paused = pause;
        if (pause) {
            this.physics.pause();
            this.time.paused = true;
            this.tweens.pauseAll();
            this.anims.pauseAll();
            this.music.pause();
            this.engine.setVolume(0);
        } else {
            this.physics.resume();
            this.time.paused = false;
            this.tweens.resumeAll();
            this.anims.resumeAll();
            this.music.resume();
        }
        this.pauseBtn.setVisible(!pause);
        this.playBtn.setVisible(pause);
    }

    // Which way does the player want to go? Keyboard first, then the most recent touch outside the HUD.
    readDirection() {
        if (this.cursor.left.isDown || this.keyA.isDown) { return 'left'; }
        if (this.cursor.right.isDown || this.keyD.isDown) { return 'right'; }
        var best = null;
        var pointers = this.input.manager.pointers;
        for (var i = 0; i < pointers.length; i++) {
            var p = pointers[i];
            if (!p.isDown) { continue; }
            if (this.hudZone.contains(p.downX, p.downY)) { continue; }
            if (!best || p.downTime > best.downTime) { best = p; }
        }
        if (!best) { return ''; }
        return best.x < this.scale.width / 2 ? 'left' : 'right';
    }

    update() {
        if (this.paused) { return; }

        // Meteors that reach the ground explode there
        var groundTop = this.groundTop;
        this.bombs.getChildren().slice().forEach(function (bomb) {
            if (bomb.y >= groundTop) { this.bombHitGround(bomb); }
        }, this);

        if (this.die) {
            this.player.body.setVelocity(0, 0);
            return;
        }

        var dir = this.readDirection();
        var speed = Math.min(roverdefaultspeed + score, rovermaxspeed) * this.sf;
        if (dir === 'left' || dir === 'right') {
            this.playerface = dir;
            this.player.body.setVelocityX(dir === 'left' ? -speed : speed);
            this.player.anims.play('drive-' + dir, true);
            this.engine.setVolume(0.5);
        } else {
            this.player.body.setVelocityX(0);
            this.player.anims.play('stand-' + this.playerface, true);
            this.engine.setVolume(0);
        }
    }

    createBomb() {
        if (this.die) { return; }
        var x = Phaser.Math.Between(1, this.scale.width);
        // origin at the bottom so bomb.y is the tip of the rock
        var bomb = this.bombs.create(x, -10, 'bomb', 1);
        bomb.setOrigin(0.5, 1).setScale(this.sf).setDepth(DEPTH.meteor);
        bomb.body.setSize(34, 44).setOffset(7, 49);   // the rock, not the flame trail
        if (maxmeteoracceleration > this.meteoracc) { this.meteoracc += meteoraccincreaserate; }
        bomb.body.setGravityY(meteorspeed * this.sf);
        bomb.body.setAccelerationY(this.meteoracc * this.sf);
        bomb.play('burning');
    }

    bombHitGround(bomb) {
        var x = bomb.x;
        bomb.destroy();
        var xpl = this.add.sprite(x, this.groundTop, 'explode', 1).setOrigin(0.5, 1).setScale(this.sf).setDepth(DEPTH.explosion);
        this.explosions.add(xpl);
        xpl.play('xplode');
        xpl.once('animationcomplete', function () {
            xpl.destroy();
            if (this.die) { return; }
            if (Math.random() < gemchance) {
                var red = Math.random() < redgemshare;
                var gem = this.gems.create(x, this.groundTop, red ? 'reddai' : 'dai', 1);
                gem.setOrigin(0.5, 1).setScale(this.sf).setDepth(DEPTH.gem);
                gem.score = red ? 10 : 1;
                gem.play(red ? 'redsparkle' : 'sparkle');
            }
        }, this);
    }

    playerCollisionWithGem(player, gem) {
        if (this.die || !gem.active) { return; }
        this.sound.play('collectinggem', { volume: 0.5 });
        score += gem.score;
        gem.destroy();

        var hs = highScore();
        this.labelScore.setText(hs > score ? score + ' / ' + hs : String(score));
        if (score > hs) {
            localStorage.highscore = score;
            if (this.showhighscorenotification) {
                this.showhighscorenotification = false;
                this.notifypopup.setText('New Highscore!').setAlpha(1);
                this.tweens.add({ targets: this.notifypopup, alpha: 0, duration: 3000 });
            }
        }
    }

    bombCollisionWithPlayer(player, bomb) {
        bomb.destroy();
        if (this.die) { return; }
        this.die = true;
        this.music.stop();
        this.engine.setVolume(0);
        this.sound.play('explosionsound', { volume: 0.5 });
        this.player.body.setVelocity(0, 0);
        this.player.clearTint();
        this.cameras.main.shake(350, 0.012);
        this.player.play('explode-' + this.playerface);
        this.player.once('animationcomplete', function () {
            this.time.delayedCall(400, this.showCasting, [], this);
        }, this);
    }

    showCasting() {
        this.gameOver = true;
        this.engine.stop();
        this.gameend.play();

        var w = this.scale.width, h = this.scale.height;
        this.popup = this.add.image(w / 2, h / 2, 'scorepopup').setOrigin(0.5).setDepth(DEPTH.popup);
        this.popupText = this.add.text(w / 2, h / 2, String(score), {
            fontFamily: 'Trebuchet MS, Impact, Arial', color: '#ffffff', align: 'center'
        }).setOrigin(0.5).setDepth(DEPTH.popupText);
        this.scorepanel.setVisible(false);
        this.labelScore.setVisible(false);
        this.pauseBtn.setVisible(false);
        this.updateVolumeButtons();
        this.layout();

        // Short delay so a finger still held down from playing doesn't restart instantly
        this.time.delayedCall(600, function () {
            var restart = function () {
                if (this.restarting) { return; }
                this.restarting = true;
                this.gameend.stop();
                this.scene.restart();
            };
            this.input.once('pointerdown', restart, this);
            this.input.keyboard.once('keydown-SPACE', restart, this);
            this.input.keyboard.once('keydown-ENTER', restart, this);
        }, [], this);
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
    scene: [InitScene, MainScene]
});
