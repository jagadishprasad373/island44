/**
 * Landing page behaviour: one tap from the scanned QR code to Google Maps.
 *
 * Progressive enhancement — both buttons are real links whose href already points at
 * the Google Maps directions URL, so the page still works with JavaScript disabled.
 * This script only adds the native-app hand-off and the copy-address helper.
 */
(function () {
  'use strict';

  var CONFIG = window.LOCATION_CONFIG || {};
  var WEB_URL = CONFIG.directionsUrl || '';
  var ADDRESS = CONFIG.addressLine || '';

  var directionsBtn = document.getElementById('directions');
  var openMapsBtn = document.getElementById('open-maps');
  var copyBtn = document.getElementById('copy-address');
  var statusEl = document.getElementById('status');

  function setStatus(message) {
    if (statusEl) statusEl.textContent = message || '';
  }

  /** Renders the configured place details so config.js stays the single source of truth. */
  function applyConfig() {
    var place = document.querySelector('.place');
    var pincode = document.querySelector('.pincode');
    var addressLine = document.getElementById('address-line');

    if (place && CONFIG.name) {
      place.innerHTML = '<span class="pin" aria-hidden="true">📍</span> ' +
        escapeHtml(CONFIG.region ? CONFIG.name + ', ' + CONFIG.region : CONFIG.name);
    }
    if (pincode && CONFIG.pincode) pincode.textContent = CONFIG.pincode;
    if (addressLine && ADDRESS) addressLine.textContent = ADDRESS;
    if (WEB_URL) {
      if (directionsBtn) directionsBtn.href = WEB_URL;
      if (openMapsBtn) openMapsBtn.href = WEB_URL;
    }
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function isAndroid() {
    return /Android/i.test(navigator.userAgent);
  }

  /**
   * Android intent URL: opens the Google Maps app when installed and lets the browser
   * itself fall back to the plain web URL when it is not.
   */
  function androidIntentUrl(webUrl) {
    return 'intent://' + webUrl.replace(/^https?:\/\//, '') +
      '#Intent;scheme=https;package=com.google.android.apps.maps;' +
      'S.browser_fallback_url=' + encodeURIComponent(webUrl) + ';end';
  }

  /** Navigates to the Google Maps web URL — always a working last resort. */
  function openWeb() {
    window.location.href = WEB_URL;
  }

  function openDirections() {
    if (!WEB_URL) return;
    setStatus('Opening Google Maps…');

    // Non-Android (including iOS): the https link is a universal link, so the Google
    // Maps app opens when installed and the browser handles it otherwise.
    if (!isAndroid()) {
      openWeb();
      return;
    }

    var fellBack = false;
    var timer = window.setTimeout(function () {
      // Only fires if the intent URL did not take us anywhere.
      if (!fellBack && document.visibilityState === 'visible') {
        fellBack = true;
        openWeb();
      }
    }, 1200);

    function cancelFallback() {
      fellBack = true;
      window.clearTimeout(timer);
    }
    window.addEventListener('pagehide', cancelFallback, { once: true });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') cancelFallback();
    }, { once: true });

    try {
      window.location.href = androidIntentUrl(WEB_URL);
    } catch (err) {
      cancelFallback();
      openWeb();
    }
  }

  function copyAddress() {
    var text = ADDRESS || document.title;

    function done() { setStatus('Address copied ✓'); }
    function fail() { setStatus('Could not copy — address: ' + text); }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, legacyCopy);
    } else {
      legacyCopy();
    }

    function legacyCopy() {
      try {
        var area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(area);
        ok ? done() : fail();
      } catch (err) {
        fail();
      }
    }
  }

  applyConfig();

  if (directionsBtn) {
    directionsBtn.addEventListener('click', function (event) {
      event.preventDefault();
      openDirections();
    });
  }

  if (openMapsBtn) {
    openMapsBtn.addEventListener('click', function () {
      setStatus('Opening Google Maps in a new tab…');
    });
  }

  if (copyBtn) copyBtn.addEventListener('click', copyAddress);
})();
