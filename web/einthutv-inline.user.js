// ==UserScript==
// @name         EinthuTv – play inline on iPhone
// @description  Lets Einthusan's own player play inside the page on iPhone instead of jumping to full screen. Changes nothing else: same player, same ads.
// @version      1.0
// @match        https://einthusan.tv/*
// @match        https://*.einthusan.tv/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  // iPhone Safari only plays a video inside the page when it has the playsinline attribute.
  function inline(v) {
    if (v.__einthuInline) return;
    v.__einthuInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.playsInline = true;
  }

  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.tagName === 'VIDEO') inline(root);
    root.querySelectorAll('video').forEach(inline);
  }

  // Catch the video as soon as the page creates it, before it starts playing
  new MutationObserver(function (list) {
    list.forEach(function (m) { m.addedNodes.forEach(scan); });
  }).observe(document.documentElement, { childList: true, subtree: true });

  scan(document);
  document.addEventListener('DOMContentLoaded', function () { scan(document); });
})();
