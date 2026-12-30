// ==UserScript==
// @name         EinthuTv – app mode + video-only player on iPhone
// @description  Turns einthusan.tv into the EinthuTv app in Safari: your EinthuTv site full screen, and Watch opens Einthusan's own watch page over it, video-only. Same player, same ads: short videos (trailers/ads) are left alone.
// @version      2.1
// @match        https://einthusan.tv/*
// @match        https://*.einthusan.tv/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // At document-start the page may not have its <html> element yet: wait for it
  function whenRoot(fn) {
    if (document.documentElement) return fn();
    var mo = new MutationObserver(function () {
      if (document.documentElement) { mo.disconnect(); fn(); }
    });
    mo.observe(document, { childList: true });
  }

  var TOP = window.top === window;
  var SITE = 'https://einthusan.tv';

  // =====================================================================
  // A. App mode (top page only): einthusan.tv/intro/#einthutv=<your EinthuTv address>
  // =====================================================================
  if (TOP && /^#einthutv/.test(location.hash)) { whenRoot(appMode); return; }

  function appMode() {
    var m = location.hash.match(/^#einthutv=(.+)$/);
    var shell = '';
    try { shell = m ? decodeURIComponent(m[1]) : (localStorage.getItem('einthutv.shell') || ''); } catch (e) {}
    if (!/^https:\/\//.test(shell)) return;
    try { localStorage.setItem('einthutv.shell', shell); } catch (e) {}
    var shellOrigin = new URL(shell).origin;

    // Hide Einthusan's own page (it keeps loading underneath; nothing of it is removed)
    var st = document.createElement('style');
    st.textContent =
      'html,body{margin:0!important;background:#000!important;overflow:hidden!important;height:100%!important}' +
      'body>*:not(.__etvframe){display:none!important}' +
      '.__etvframe{position:fixed;left:0;top:0;width:100vw;height:100vh;height:100dvh;border:0;background:#000;display:block!important}' +
      '#__etvapp{z-index:2147483640}#__etvwatch{z-index:2147483645}';
    (document.head || document.documentElement).appendChild(st);
    var meta = document.createElement('meta');
    meta.name = 'viewport';
    meta.content = 'width=device-width, initial-scale=1, viewport-fit=cover';
    (document.head || document.documentElement).appendChild(meta);
    document.title = 'EinthuTv';

    var app = null, watch = null;

    function frame(id, src) {
      var f = document.createElement('iframe');
      f.id = id;
      f.className = '__etvframe';
      f.src = src;
      f.allow = 'autoplay; fullscreen; picture-in-picture';
      f.setAttribute('allowfullscreen', '');
      document.body.appendChild(f);
      return f;
    }
    function start() {
      if (app) return;
      var u = new URL(shell);
      u.searchParams.set('shell', '1');
      app = frame('__etvapp', u.toString());
    }
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

    // Einthusan's watch page won't load inside a frame, so it opens as the page itself (same tab).
    // Back on it returns here and EinthuTv reopens the movie's card.
    function openWatch(url) {
      try { sessionStorage.setItem('einthutv.inapp', '1'); } catch (e) {}
      location.href = url;
    }
    function closeWatch(silent) {
      if (!watch) return;
      watch.remove();
      watch = null;
      if (!silent && history.state && history.state.etvWatch) history.back();
    }
    window.addEventListener('popstate', function () { if (watch) closeWatch(true); });

    window.addEventListener('message', function (e) {
      var d = e.data || {};
      // From your EinthuTv site: play this movie
      if (e.origin === shellOrigin && d.type === 'einthutv-watch' && typeof d.url === 'string') {
        var u;
        try { u = new URL(d.url); } catch (x) { return; }
        if (u.protocol === 'https:' && /(^|\.)einthusan\.tv$/.test(u.hostname) && /\/movie\/watch\//.test(u.pathname)) openWatch(u.toString());
      }
      // From the watch page (same site): Back pressed
      if (e.origin === SITE && d.type === 'einthutv-close') closeWatch(false);
    });
  }

  // =====================================================================
  // B. Every Einthusan page: play inside the page (no forced full screen on iPhone)
  // =====================================================================
  function inline(v) {
    if (v.__einthuInline) return;
    v.__einthuInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.playsInline = true;
    v.addEventListener('playing', check);
    v.addEventListener('timeupdate', check);
  }
  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.tagName === 'VIDEO') inline(root);
    root.querySelectorAll('video').forEach(inline);
  }
  whenRoot(function () {
    new MutationObserver(function (list) {
      list.forEach(function (m) { m.addedNodes.forEach(scan); });
    }).observe(document.documentElement, { childList: true, subtree: true });
    scan(document);
  });

  // =====================================================================
  // C. Watch pages: video-only view once the movie (not an ad/trailer) is playing
  // =====================================================================
  if (!/\/movie\/watch\//.test(location.pathname)) return;
  var IN_APP = !TOP;   // opened by app mode, over EinthuTv
  try { if (sessionStorage.getItem('einthutv.inapp') === '1') IN_APP = true; } catch (e) {}

  var css =
    '.__etvfull{position:fixed!important;left:0!important;top:0!important;width:100vw!important;height:100vh!important;' +
    'height:100dvh!important;max-width:none!important;max-height:none!important;z-index:2147483646!important;' +
    'background:#000!important;object-fit:contain!important;transform:none!important;margin:0!important;border:0!important;}' +
    'html.__etvon,html.__etvon body{overflow:hidden!important;background:#000!important;}' +
    '#__etvbar{position:fixed;z-index:2147483647;top:calc(env(safe-area-inset-top,0px) + 10px);left:calc(env(safe-area-inset-left,0px) + 10px);' +
    'display:none;gap:8px;font:600 15px -apple-system,system-ui,sans-serif;transition:opacity .3s}' +
    'html.__etvon #__etvbar,html.__etvapp #__etvbar{display:flex}' +
    '#__etvbar button{all:unset;cursor:pointer;color:#fff;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.35);' +
    'border-radius:999px;padding:8px 14px;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}' +
    '#__etvbar.dim{opacity:0;pointer-events:none}' +
    'html:not(.__etvon) #__etvbar button.__etvpage{display:none}';

  var cur = null, bar = null, hideTimer = 0, userExited = false;

  function isShort(v) { return isFinite(v.duration) && v.duration > 0 && v.duration <= 300; }

  function goBack() {
    exit();
    if (!TOP) window.parent.postMessage({ type: 'einthutv-close' }, SITE);
    else history.back();
  }

  function setup() {
    if (bar) return;
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
    bar = document.createElement('div');
    bar.id = '__etvbar';
    var back = document.createElement('button');
    back.textContent = '‹ Back';
    back.addEventListener('click', goBack);
    var page = document.createElement('button');
    page.className = '__etvpage';
    page.textContent = 'Show page';
    page.addEventListener('click', function () { userExited = true; exit(); });
    bar.appendChild(back);
    bar.appendChild(page);
    document.body.appendChild(bar);
    document.addEventListener('touchstart', function () { if (cur) showBar(); }, { passive: true });
  }

  // In app mode the Back button is there from the start (also while Einthusan's page and ads show)
  if (IN_APP) document.addEventListener('DOMContentLoaded', function () {
    setup();
    document.documentElement.classList.add('__etvapp');
  });

  function showBar() {
    bar.classList.remove('dim');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () { if (cur && !cur.paused) bar.classList.add('dim'); }, 3000);
  }

  function check(e) {
    var v = e.target;
    if (userExited || cur === v || v.paused || v.currentTime < 0.2 || isShort(v)) return;
    if (!document.body) return;
    enter(v);
  }

  function enter(v) {
    setup();
    cur = v;
    for (var p = v.parentElement; p && p !== document.body; p = p.parentElement) {
      var cs = getComputedStyle(p);
      if (cs.transform !== 'none' || cs.filter !== 'none' || cs.perspective !== 'none') {
        p.style.setProperty('transform', 'none', 'important');
        p.style.setProperty('filter', 'none', 'important');
        p.style.setProperty('perspective', 'none', 'important');
      }
    }
    v.classList.add('__etvfull');
    v.controls = true;                     // iPhone's own controls: play/pause, seek, AirPlay, picture-in-picture
    document.documentElement.classList.add('__etvon');
    v.addEventListener('pause', showBar);
    showBar();
  }

  function exit() {
    if (!cur) return;
    cur.classList.remove('__etvfull');
    cur.removeEventListener('pause', showBar);
    document.documentElement.classList.remove('__etvon');
    cur = null;
  }
})();
