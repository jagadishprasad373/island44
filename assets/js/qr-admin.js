/**
 * Admin QR generator: renders the QR code to a canvas, and exports it as PNG or SVG.
 * Everything runs locally in the browser — no network calls, no backend, no upload.
 */
(function () {
  'use strict';

  var CONFIG = window.LOCATION_CONFIG || {};
  var QUIET_ZONE = 4; // Modules of white margin required by the QR specification.

  var payloadInput = document.getElementById('payload');
  var payloadHint = document.getElementById('payload-hint');
  var eccSelect = document.getElementById('ecc');
  var scaleSelect = document.getElementById('scale');
  var canvas = document.getElementById('qr-canvas');
  var metaEl = document.getElementById('qr-meta');
  var errorEl = document.getElementById('qr-error');
  var captionAddress = document.getElementById('caption-address');
  var modeRadios = Array.prototype.slice.call(document.querySelectorAll('input[name="mode"]'));

  var current = null; // Last successfully generated QR code.

  /** The public address of this site: configured value, or wherever the page is served from. */
  function siteUrl() {
    if (CONFIG.siteUrl) return CONFIG.siteUrl;
    var href = window.location.href.split(/[?#]/)[0];
    return href.replace(/\/qr\.html$/, '/');
  }

  function selectedMode() {
    var checked = modeRadios.filter(function (r) { return r.checked; })[0];
    return checked ? checked.value : 'site';
  }

  function defaultPayload(mode) {
    return mode === 'direct' ? (CONFIG.directionsUrl || '') : siteUrl();
  }

  function highlightChoices() {
    modeRadios.forEach(function (radio) {
      var wrapper = radio.closest('.choice');
      if (wrapper) wrapper.classList.toggle('is-selected', radio.checked);
    });
  }

  function showError(message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
  }

  function clearError() {
    errorEl.textContent = '';
    errorEl.hidden = true;
  }

  function drawToCanvas(qr, modulePixels) {
    var size = (qr.size + QUIET_ZONE * 2) * modulePixels;
    canvas.width = size;
    canvas.height = size;

    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#000000';
    for (var y = 0; y < qr.size; y++) {
      for (var x = 0; x < qr.size; x++) {
        if (qr.isDark(x, y)) {
          ctx.fillRect((x + QUIET_ZONE) * modulePixels, (y + QUIET_ZONE) * modulePixels,
            modulePixels, modulePixels);
        }
      }
    }
  }

  function toSvg(qr) {
    var span = qr.size + QUIET_ZONE * 2;
    var path = [];
    for (var y = 0; y < qr.size; y++) {
      for (var x = 0; x < qr.size; x++) {
        if (qr.isDark(x, y)) path.push('M' + (x + QUIET_ZONE) + ' ' + (y + QUIET_ZONE) + 'h1v1h-1z');
      }
    }
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + span + ' ' + span + '" ' +
      'width="1024" height="1024" shape-rendering="crispEdges" role="img" ' +
      'aria-label="QR code linking to ' + escapeXml(current.text) + '">\n' +
      '  <rect width="' + span + '" height="' + span + '" fill="#ffffff"/>\n' +
      '  <path fill="#000000" d="' + path.join('') + '"/>\n' +
      '</svg>\n';
  }

  function escapeXml(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[ch];
    });
  }

  function render() {
    var text = (payloadInput.value || '').trim();
    if (!text) {
      current = null;
      showError('Enter the address the QR code should open.');
      return;
    }

    var qr;
    try {
      qr = window.QRCode.encode(text, eccSelect.value);
    } catch (err) {
      current = null;
      showError(err.message + ' Try a shorter address or a lower error correction level.');
      return;
    }

    clearError();
    current = { qr: qr, text: text };

    // Keep the on-screen preview crisp without making it enormous.
    drawToCanvas(qr, Math.max(4, Math.round(640 / (qr.size + QUIET_ZONE * 2))));

    metaEl.textContent = 'Version ' + qr.version + ' · ' + qr.size + '×' + qr.size +
      ' modules · error correction ' + qr.ecc + ' · encodes: ' + text;
  }

  function download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // Give the browser a moment to start the download before revoking.
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function fileStem() {
    return selectedMode() === 'direct' ? 'qr-google-maps-direct' : 'qr-location-page';
  }

  function downloadPng() {
    if (!current) return;
    // Re-render at the chosen export resolution, then restore the preview size.
    drawToCanvas(current.qr, parseInt(scaleSelect.value, 10));
    var dataUrl = canvas.toDataURL('image/png');
    render();

    var binary = atob(dataUrl.split(',')[1]);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    download(new Blob([bytes], { type: 'image/png' }), fileStem() + '.png');
  }

  function downloadSvg() {
    if (!current) return;
    download(new Blob([toSvg(current.qr)], { type: 'image/svg+xml' }), fileStem() + '.svg');
  }

  function applyMode() {
    var mode = selectedMode();
    highlightChoices();
    payloadInput.value = defaultPayload(mode);
    payloadHint.textContent = mode === 'direct'
      ? 'Scanning this code opens Google Maps directly. Reprinting is required if the destination ever changes.'
      : 'Scanning this code opens the location page on this site, which then sends customers to Google Maps.';
    render();
  }

  // --- Wire up ---------------------------------------------------------------

  if (captionAddress && CONFIG.addressLine) captionAddress.textContent = CONFIG.addressLine;

  modeRadios.forEach(function (radio) { radio.addEventListener('change', applyMode); });
  payloadInput.addEventListener('input', render);
  eccSelect.addEventListener('change', render);
  document.getElementById('download-png').addEventListener('click', downloadPng);
  document.getElementById('download-svg').addEventListener('click', downloadSvg);
  document.getElementById('print-qr').addEventListener('click', function () { window.print(); });

  applyMode();
})();
