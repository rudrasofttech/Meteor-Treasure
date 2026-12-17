// ===========================================================================
// Meteor Treasure - licence, trial and ads
//
// One copy of the game runs on four platforms. This file decides which one
// it is on and what that platform's rules are:
//
//   web      (your website)        free, ad after deaths
//   android  (Play Store)          free, ad after deaths, "Remove Ads" purchase
//   windows  (Microsoft Store)     15-day free trial, then "Buy Full Version"
//   ios      (App Store)           15-day free trial ($0 trial item), then "Buy Full Version"
//
// Connections:  website -> Google H5 Games Ads      android -> Google Play Billing + AdMob
//               ios     -> App Store (StoreKit)      windows -> Microsoft Store via the Tauri app
// Android/iOS use cordova-plugin-purchase + @capacitor-community/admob (see app/package.json).
// In test mode everything is pretend, so the whole flow can be tested in a browser.
//
// TESTING in a browser:  index.html?platform=windows&test=1
//   platform = web | android | windows | ios     (forces a platform)
//   test=1   shows a small test panel (reset trial, skip days, toggle purchase)
// ===========================================================================

var LICENCE_SETTINGS = {
    trialDays: 15,             // length of the free trial (windows, ios)
    adEveryDeaths: 2,          // show an ad every Nth death (1 = every death)
    adMinSeconds: 60,          // ...but never two ads closer than this many seconds
    fakeAdSeconds: 5,          // length of the pretend ad used while testing
    priceFullVersion: '',      // filled in from the store at runtime; shown on the buy screen
    priceRemoveAds: ''
};

// Google H5 Games Ads (AdSense Ad Placement API) - same account as Agni
var LICENCE_ADS = {
    client: 'ca-pub-5423074575740993',   // AdSense publisher ID ('' = never load ad code)
    testMode: true                       // Google's test ads; set false once H5 Games Ads is approved for this game
};

// Store product IDs - create these with exactly these IDs in each store
var LICENCE_STORE = {
    androidRemoveAds: 'remove_ads',        // Play Console: one-time product (non-consumable)
    iosFullVersion: 'full_version',        // App Store Connect: non-consumable, your price
    iosTrial: 'free_trial_15_day'          // App Store Connect: non-consumable, FREE, named "15-day Free Trial"
    // windows: no ID needed - the game itself is sold, with a 15-day free trial set in Partner Center
};

// AdMob (Android app). These are Google's official TEST ad unit IDs - replace with your own before release.
var LICENCE_ADMOB = {
    androidInterstitial: 'ca-app-pub-3940256099942544/1033173712',
    testMode: true
};

var Licence = (function () {
    var params = new URLSearchParams(location.search);
    var KEY = 'mt_licence_';
    function get(k, d) { try { var v = localStorage.getItem(KEY + k); return v === null ? d : v; } catch (e) { return d; } }
    function set(k, v) { try { localStorage.setItem(KEY + k, v); } catch (e) { } }
    function del(k) { try { localStorage.removeItem(KEY + k); } catch (e) { } }

    // ---- Which platform are we on? ----
    function detectPlatform() {
        var forced = params.get('platform');
        if (forced) { set('forcedPlatform', forced); return forced; }
        if (params.get('test') && get('forcedPlatform')) { return get('forcedPlatform'); }
        if (window.Capacitor && window.Capacitor.getPlatform) {
            var p = window.Capacitor.getPlatform();
            if (p === 'ios' || p === 'android') { return p; }
        }
        if (window.__TAURI__ || window.__TAURI_INTERNALS__) { return 'windows'; }
        return 'web';
    }
    var platform = detectPlatform();
    var model = (platform === 'windows' || platform === 'ios') ? 'trial' : 'ads';
    var testMode = !!params.get('test');

    // ---- Purchase state ----
    function isPremium() { return get('premium_' + platform) === '1'; }
    function setPremium(on) { if (on) { set('premium_' + platform, '1'); } else { del('premium_' + platform); } refreshBadge(); }

    // ---- Trial ----
    var DAY = 24 * 60 * 60 * 1000;
    function trialStart() { var v = get('trialStart_' + platform, null); return v ? Number(v) : null; }
    function startTrial() { if (!trialStart()) { set('trialStart_' + platform, String(Date.now())); } refreshBadge(); }
    var native = { ready: false, isTrial: null, daysLeft: null };   // filled in by the store connection
    function trialDaysLeft() {
        if (platform === 'windows' && native.isTrial !== null) { return native.daysLeft; }
        var s = trialStart();
        if (!s) { return LICENCE_SETTINGS.trialDays; }
        var used = Math.floor((Date.now() - s) / DAY);
        return Math.max(0, LICENCE_SETTINGS.trialDays - used);
    }
    function trialExpired() { return model === 'trial' && !isPremium() && trialStart() !== null && trialDaysLeft() <= 0; }

    // ======================================================================
    // Store connections (placeholders)
    // ======================================================================
    // ---- Android + iOS: Google Play / App Store through cordova-plugin-purchase (CdvPurchase) ----
    var cdv = null, waiting = [];
    function cdvInit() {
        var C = window.CdvPurchase;
        if (!C || !C.store) { return; }
        var store = C.store, plat = platform === 'android' ? C.Platform.GOOGLE_PLAY : C.Platform.APP_STORE;
        cdv = { C: C, store: store, plat: plat };
        var ids = platform === 'android' ? [LICENCE_STORE.androidRemoveAds] : [LICENCE_STORE.iosFullVersion, LICENCE_STORE.iosTrial];
        store.register(ids.map(function (id) { return { id: id, type: C.ProductType.NON_CONSUMABLE, platform: plat }; }));
        store.when()
            .approved(function (t) { t.finish(); })      // no server needed for a one-time unlock
            .finished(cdvSync)
            .receiptUpdated(cdvSync);
        store.initialize([plat]).then(function () {
            native.ready = true;
            var full = store.get(platform === 'android' ? LICENCE_STORE.androidRemoveAds : LICENCE_STORE.iosFullVersion, plat);
            var pr = full && full.pricing;
            if (pr && pr.price) { LICENCE_SETTINGS[platform === 'android' ? 'priceRemoveAds' : 'priceFullVersion'] = pr.price; }
            cdvSync();
        });
    }
    function cdvSync() {
        if (!cdv || !native.ready) { return; }
        var owned = cdv.store.owned(platform === 'android' ? LICENCE_STORE.androidRemoveAds : LICENCE_STORE.iosFullVersion);
        setPremium(owned);                                   // also clears a refunded purchase
        if (owned) { hideNoAds(); }
        if (platform === 'ios' && cdv.store.owned(LICENCE_STORE.iosTrial)) { startTrial(); }
        var w = waiting; waiting = [];
        w.forEach(function (x) { if (x.check()) { x.done(true); } else { waiting.push(x); } });
    }
    function cdvOrder(id, done) {
        var p = cdv && cdv.store.get(id, cdv.plat), offer = p && p.getOffer();
        if (!offer) { done(false); return; }
        var entry = { check: function () { return cdv.store.owned(id); }, done: done };
        waiting.push(entry);
        offer.order().then(function (err) {
            if (err) { waiting = waiting.filter(function (x) { return x !== entry; }); done(false); }   // cancelled or failed
        });
    }

    // ---- Windows: Microsoft Store through the Tauri app (src-tauri/src/main.rs) ----
    function tauriInvoke(cmd) {
        var T = window.__TAURI__;
        return T && T.core ? T.core.invoke(cmd) : Promise.reject(new Error('no Tauri'));
    }
    function winRefresh(cb) {
        tauriInvoke('store_status').then(function (st) {
            if (st && st.available) {
                native.ready = true;
                native.isTrial = st.isTrial;
                native.daysLeft = st.isTrial ? (st.isActive ? st.daysLeft : 0) : LICENCE_SETTINGS.trialDays;
                setPremium(!st.isTrial && st.isActive);
                if (st.isTrial) { startTrial(); }
            }
            if (cb) { cb(); }
        }).catch(function () { if (cb) { cb(); } });
    }

    function storeBuy(product, done) {
        if (testMode || platform === 'web') {
            showConfirm('TEST PURCHASE', 'Pretend to buy "' + product + '"?', 'Buy', function (ok) { done(ok); });
            return;
        }
        if (platform === 'windows') {
            tauriInvoke('store_buy').then(function (ok) { winRefresh(function () { done(!!ok && isPremium()); }); }).catch(function () { done(false); });
            return;
        }
        cdvOrder(platform === 'android' ? LICENCE_STORE.androidRemoveAds : LICENCE_STORE.iosFullVersion, done);
    }
    function storeRestore(done) {
        if (testMode) { done(isPremium()); return; }
        if (platform === 'windows') { winRefresh(function () { done(isPremium()); }); return; }
        if (!cdv) { done(isPremium()); return; }
        cdv.store.restorePurchases().then(function () { cdvSync(); done(isPremium()); });
    }
    function storeStartTrial(done) {
        // ios: "buy" the free "15-day Free Trial" item (Apple's rule); the clock starts now
        if (platform === 'ios' && !testMode && cdv) { cdvOrder(LICENCE_STORE.iosTrial, done); return; }
        done(true);
    }

    document.addEventListener('deviceready', cdvInit, false);   // Capacitor fires this once plugins are loaded
    if (platform === 'windows') { winRefresh(); }

    // ======================================================================
    // Ads (placeholder)
    // ======================================================================
    var deaths = 0, lastAdAt = 0;
    function shouldShowAd() {
        if (model !== 'ads' || isPremium()) { return false; }
        deaths++;
        if (deaths % LICENCE_SETTINGS.adEveryDeaths !== 0) { return false; }
        if (Date.now() - lastAdAt < LICENCE_SETTINGS.adMinSeconds * 1000) { return false; }
        return true;
    }
    // load the Ad Placement API (website only for now; the store apps get their own ad code)
    window.adsbygoogle = window.adsbygoogle || [];
    window.adBreak = window.adConfig = function (o) { window.adsbygoogle.push(o); };
    var realAds = platform === 'web' && !!LICENCE_ADS.client && !params.get('platform');
    if (realAds && !isPremium()) {
        var sc = document.createElement('script');
        sc.async = true; sc.crossOrigin = 'anonymous';
        sc.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(LICENCE_ADS.client);
        sc.setAttribute('data-ad-client', LICENCE_ADS.client);
        if (LICENCE_ADS.testMode) { sc.setAttribute('data-adbreak-test', 'on'); }
        document.head.appendChild(sc);
        adConfig({ preloadAdBreaks: 'on', sound: 'on' });
    }
    function googleAd(done) {
        // done() runs exactly once: after the ad, or after 2.5 s if no ad starts (offline, ad blocker)
        var finished = false, started = false, wasMuted = false;
        var finish = function () { if (!finished) { finished = true; done(); } };
        var fallback = setTimeout(function () { if (!started) { finish(); } }, 2500);
        adBreak({
            type: 'next', name: 'rover-died',
            beforeAd: function () { started = true; clearTimeout(fallback); if (window.game && game.sound) { wasMuted = game.sound.mute; game.sound.mute = true; } },
            afterAd: function () { if (window.game && game.sound) { game.sound.mute = wasMuted; } },
            adBreakDone: function () { clearTimeout(fallback); finish(); }
        });
    }
    // ---- AdMob interstitial (Android app) ----
    function admob() { return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob; }
    var admobStarted = null;
    function admobAd(done) {
        var A = admob(), finished = false, wasMuted = false, handle = null;
        var finish = function () {
            if (finished) { return; } finished = true;
            if (handle && handle.remove) { handle.remove(); }
            if (window.game && game.sound) { game.sound.mute = wasMuted; }
            done();
        };
        var fallback = setTimeout(finish, 4000);           // no ad ready / offline: carry on
        admobStarted = admobStarted || A.initialize({ initializeForTesting: LICENCE_ADMOB.testMode });
        admobStarted.then(function () {
            return A.prepareInterstitial({ adId: LICENCE_ADMOB.androidInterstitial, isTesting: LICENCE_ADMOB.testMode });
        }).then(function () {
            return A.addListener('interstitialAdDismissed', finish);
        }).then(function (h) {
            handle = h; clearTimeout(fallback);
            if (window.game && game.sound) { wasMuted = game.sound.mute; game.sound.mute = true; }
            return A.showInterstitial();
        }).catch(function () { clearTimeout(fallback); finish(); });
    }
    function showAd(done) {
        lastAdAt = Date.now();
        if (realAds) { googleAd(done); return; }
        if (platform === 'android' && !testMode && admob()) { admobAd(done); return; }
        // test mode shows a pretend ad; anywhere else without ads, carry straight on
        if (testMode) { fakeAd(done); } else { done(); }
    }

    // Like Agni: never lock a player out unless the store can actually sell them the game
    function storeReady() {
        return testMode || native.ready;
    }

    // ======================================================================
    // Screens (plain HTML on top of the game canvas)
    // ======================================================================
    var css = document.createElement('style');
    css.textContent = [
        '.mt-ov{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(2,8,20,.82);font-family:"Trebuchet MS",Verdana,sans-serif;color:#fff}',
        '.mt-box{background:#0a1e3c;border:3px solid #2ee6ff;border-radius:18px;box-shadow:0 0 24px rgba(46,230,255,.45);padding:28px 32px;max-width:520px;width:88%;text-align:center}',
        '.mt-box h2{margin:0 0 10px;color:#2ee6ff;font-size:28px;letter-spacing:1px}',
        '.mt-box p{margin:8px 0 18px;font-size:18px;line-height:1.4}',
        '.mt-btn{display:block;width:100%;margin:10px 0 0;padding:14px;border:0;border-radius:40px;font:bold 20px "Trebuchet MS",Verdana,sans-serif;cursor:pointer;color:#fff;background:linear-gradient(#ffb02e,#ff6a00);box-shadow:0 4px 0 #a33c00}',
        '.mt-btn.sec{background:transparent;border:2px solid #2ee6ff;box-shadow:none;color:#2ee6ff;font-size:16px;padding:10px}',
        '.mt-badge{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:9998;background:#0a1e3c;border:2px solid #2ee6ff;border-radius:20px;padding:6px 16px;color:#fff;font:bold 15px "Trebuchet MS",Verdana,sans-serif;display:none}',
        '.mt-noads{position:fixed;right:14px;bottom:14px;z-index:9998;display:none;width:auto;padding:10px 18px;font-size:16px}',
        '.mt-ad{background:#111;border:2px dashed #888;border-radius:12px;padding:40px;text-align:center;font-size:22px;color:#ccc;width:70%;max-width:600px}',
        '.mt-test{position:fixed;left:8px;bottom:8px;z-index:10000;background:rgba(0,0,0,.85);color:#fff;font:12px monospace;padding:8px;border-radius:8px;border:1px solid #2ee6ff}',
        '.mt-test button,.mt-test select{font:12px monospace;margin:2px}'
    ].join('');
    document.head.appendChild(css);

    function overlay(html) {
        var ov = document.createElement('div');
        ov.className = 'mt-ov';
        ov.innerHTML = html;
        // stop clicks and keys reaching the game while a screen is open
        ['pointerdown', 'mousedown', 'touchstart', 'keydown'].forEach(function (ev) { ov.addEventListener(ev, function (e) { e.stopPropagation(); }); });
        document.body.appendChild(ov);
        return ov;
    }
    function showConfirm(title, text, okLabel, cb) {
        var ov = overlay('<div class="mt-box"><h2>' + title + '</h2><p>' + text + '</p>' +
            '<button class="mt-btn" data-a="ok">' + okLabel + '</button><button class="mt-btn sec" data-a="no">Cancel</button></div>');
        ov.querySelector('[data-a=ok]').onclick = function () { ov.remove(); cb(true); };
        ov.querySelector('[data-a=no]').onclick = function () { ov.remove(); cb(false); };
    }
    function fakeAd(done) {
        var n = LICENCE_SETTINGS.fakeAdSeconds;
        var ov = overlay('<div class="mt-ad"><div style="font-size:14px;letter-spacing:2px">ADVERTISEMENT (test)</div><div style="margin-top:18px">Your ad here</div><div class="c" style="margin-top:18px;font-size:16px"></div></div>');
        var c = ov.querySelector('.c');
        var tick = function () {
            if (n <= 0) { ov.remove(); done(); return; }
            c.textContent = 'Back to the game in ' + n + '...'; n--; setTimeout(tick, 1000);
        };
        tick();
    }

    // iOS: the player starts the trial themselves (Apple's rule)
    function showStartTrial(cb) {
        var ov = overlay('<div class="mt-box"><h2>WELCOME, EXPLORER!</h2><p>Play the full game free for ' + LICENCE_SETTINGS.trialDays +
            ' days. No payment needed to start.</p><button class="mt-btn" data-a="trial">Start ' + LICENCE_SETTINGS.trialDays + '-day Free Trial</button>' +
            '<button class="mt-btn sec" data-a="buy">Buy Full Version' + price(LICENCE_SETTINGS.priceFullVersion) + '</button>' +
            '<button class="mt-btn sec" data-a="restore">Restore Purchase</button></div>');
        ov.querySelector('[data-a=trial]').onclick = function () { storeStartTrial(function (ok) { if (ok) { startTrial(); ov.remove(); cb(); } }); };
        ov.querySelector('[data-a=buy]').onclick = function () { buyFull(function (ok) { if (ok) { ov.remove(); cb(); } }); };
        ov.querySelector('[data-a=restore]').onclick = function () { restore(function (ok) { if (ok) { ov.remove(); cb(); } }); };
    }

    function showTrialEnded(cb) {
        var ov = overlay('<div class="mt-box"><h2>TRIAL ENDED</h2><p>Ground Control here: your ' + LICENCE_SETTINGS.trialDays +
            '-day mission trial is over. Unlock the full game to keep exploring!</p>' +
            '<button class="mt-btn" data-a="buy">Buy Full Version' + price(LICENCE_SETTINGS.priceFullVersion) + '</button>' +
            '<button class="mt-btn sec" data-a="restore">Restore Purchase</button></div>');
        ov.querySelector('[data-a=buy]').onclick = function () { buyFull(function (ok) { if (ok) { ov.remove(); cb(); } }); };
        ov.querySelector('[data-a=restore]').onclick = function () { restore(function (ok) { if (ok) { ov.remove(); cb(); } }); };
    }

    function price(p) { return p ? ' \u2013 ' + p : ''; }
    function buyFull(cb) { storeBuy('Full Version', function (ok) { if (ok) { setPremium(true); } cb(ok); }); }
    function buyRemoveAds(cb) { storeBuy('Remove Ads', function (ok) { if (ok) { setPremium(true); hideNoAds(); } if (cb) { cb(ok); } }); }
    function restore(cb) {
        storeRestore(function (owned) {
            if (owned) { setPremium(true); cb(true); }
            else { showConfirm('NOTHING TO RESTORE', 'No earlier purchase was found for this account.', 'OK', function () { cb(false); }); }
        });
    }

    // small "Trial: 12 days left" badge, shown on the title and game-over screens
    var badge = document.createElement('div'); badge.className = 'mt-badge';
    var noAdsBtn = document.createElement('button'); noAdsBtn.className = 'mt-btn mt-noads'; noAdsBtn.textContent = 'Remove Ads';
    noAdsBtn.onclick = function (e) { e.stopPropagation(); buyRemoveAds(); };
    ['pointerdown', 'mousedown', 'touchstart'].forEach(function (ev) { noAdsBtn.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    var badgeWanted = false, panelUpdate = null;
    function refreshBadge() {
        if (panelUpdate) { panelUpdate(); }
        var show = badgeWanted && model === 'trial' && !isPremium() && trialStart() !== null;
        if (show) { var d = trialDaysLeft(); badge.textContent = 'Free trial: ' + d + (d === 1 ? ' day' : ' days') + ' left'; }
        badge.style.display = show ? 'block' : 'none';
    }
    function hideNoAds() { noAdsBtn.style.display = 'none'; }

    // ---- Test panel ----
    function buildTestPanel() {
        var p = document.createElement('div'); p.className = 'mt-test';
        p.innerHTML = 'TEST <select>' + ['web', 'android', 'windows', 'ios'].map(function (x) { return '<option' + (x === platform ? ' selected' : '') + '>' + x + '</option>'; }).join('') +
            '</select><br><span class="s"></span><br>' +
            '<button data-a="reset">reset trial</button><button data-a="skip">-5 days</button><button data-a="end">end trial</button><br>' +
            '<button data-a="prem">toggle purchase</button><button data-a="ad">show ad</button>';
        ['pointerdown', 'mousedown', 'touchstart', 'keydown'].forEach(function (ev) { p.addEventListener(ev, function (e) { e.stopPropagation(); }); });
        var s = p.querySelector('.s');
        var upd = function () { s.textContent = model + ' | premium:' + isPremium() + (model === 'trial' ? ' | days left:' + (trialStart() ? trialDaysLeft() : 'not started') : ''); };
        panelUpdate = upd;
        p.querySelector('select').onchange = function (e) { location.search = '?platform=' + e.target.value + '&test=1'; };
        p.onclick = function (e) {
            var a = e.target.getAttribute('data-a'); if (!a) { return; }
            var k = 'trialStart_' + platform;
            if (a === 'reset') { del(k); }
            if (a === 'skip') { set(k, String((trialStart() || Date.now()) - 5 * DAY)); }
            if (a === 'end') { set(k, String(Date.now() - (LICENCE_SETTINGS.trialDays + 1) * DAY)); }
            if (a === 'prem') { setPremium(!isPremium()); }
            if (a === 'ad') { showAd(function () { }); }
            upd();
        };
        document.body.appendChild(p); upd();
    }

    document.addEventListener('DOMContentLoaded', function () {
        document.body.appendChild(badge); document.body.appendChild(noAdsBtn);
        if (testMode) { buildTestPanel(); }
    });

    // ======================================================================
    // What the game calls
    // ======================================================================
    return {
        platform: platform,
        model: model,
        isPremium: isPremium,

        // Before a run starts: calls go() once the player is allowed to play
        beforePlay: function (go) {
            if (model !== 'trial' || isPremium()) { go(); return; }
            if (trialStart() === null) {
                if (platform === 'ios') { showStartTrial(go); return; }
                startTrial();               // windows: trial runs from first launch
            }
            if (trialExpired() && storeReady()) { showTrialEnded(go); return; }
            go();
        },

        // After the rover dies: maybe shows an ad, then calls done()
        afterDeath: function (done) {
            if (shouldShowAd()) { showAd(done); } else { done(); }
        },

        // Title / game-over screens call this to show or hide the trial badge and Remove Ads button
        menuShown: function (on) {
            badgeWanted = on; refreshBadge();
            noAdsBtn.textContent = 'Remove Ads' + price(LICENCE_SETTINGS.priceRemoveAds);
            noAdsBtn.style.display = (on && platform === 'android' && !isPremium()) ? 'block' : 'none';
        }
    };
})();
