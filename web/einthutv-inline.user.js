// ==UserScript==
// @name         EinthuTv – play inline + video-only view on iPhone
// @description  Einthusan's own player plays inside the page (no forced full screen) and, once the movie starts, fills the screen video-only like the EinthuTv TV app. Same player, same ads: short videos (trailers/ads) are left alone.
// @version      1.1
// @match        https://einthusan.tv/*
// @match        https://*.einthusan.tv/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // ---------- 1. Play inside the page ----------
  // iPhone Safari only plays a video inside the page when it has the playsinline attribute.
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
  new MutationObserver(function (list) {
    list.forEach(function (m) { m.addedNodes.forEach(scan); });
  }).observe(document.documentElement, { childList: true, subtree: true });
  scan(document);

  // ---------- 2. Video-only view (watch pages) ----------
  if (!/\/movie\/watch\//.test(location.pathname)) return;

  var css =
    '.__etvfull{position:fixed!important;left:0!important;top:0!important;width:100vw!important;height:100vh!important;' +
    'height:100dvh!important;max-width:none!important;max-height:none!important;z-index:2147483646!important;' +
    'background:#000!important;object-fit:contain!important;transform:none!important;margin:0!important;border:0!important;}' +
    'html.__etvon,html.__etvon body{overflow:hidden!important;background:#000!important;}' +
    '#__etvbar{position:fixed;z-index:2147483647;top:calc(env(safe-area-inset-top,0px) + 10px);left:calc(env(safe-area-inset-left,0px) + 10px);' +
    'display:none;gap:8px;font:600 15px -apple-system,system-ui,sans-serif;transition:opacity .3s}' +
    'html.__etvon #__etvbar{display:flex}' +
    '#__etvbar button{all:unset;cursor:pointer;color:#fff;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.35);' +
    'border-radius:999px;padding:8px 14px;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}' +
    '#__etvbar.dim{opacity:0;pointer-events:none}';

  var cur = null, bar = null, hideTimer = 0, userExited = false;

  function isShort(v) { return isFinite(v.duration) && v.duration > 0 && v.duration <= 300; }   // trailers/ads: leave alone

  function setup() {
    if (bar) return;
    var st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
    bar = document.createElement('div');
    bar.id = '__etvbar';
    var back = document.createElement('button');
    back.textContent = '‹ Back';
    back.addEventListener('click', function () { exit(); history.back(); });
    var page = document.createElement('button');
    page.textContent = 'Show page';
    page.addEventListener('click', function () { userExited = true; exit(); });
    bar.appendChild(back);
    bar.appendChild(page);
    document.body.appendChild(bar);
    // Tap the video: show the buttons for a few seconds
    document.addEventListener('touchstart', function () { if (cur) showBar(); }, { passive: true });
  }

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
    // Parents with transforms would trap a fixed-position video: clear them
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
