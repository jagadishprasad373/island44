(function () {
  'use strict';

  var config = window.SITE_CONFIG;
  var canvas = document.getElementById('canvas');
  var urlInput = document.getElementById('url');
  var eclSelect = document.getElementById('ecl');
  var payload = document.getElementById('payload');
  var status = document.getElementById('status');
  var download = document.getElementById('download');
  var siteBtn = document.getElementById('mode-site');
  var directBtn = document.getElementById('mode-direct');

  function siteUrl() {
    if (config.siteUrl) return config.siteUrl;
    var href = window.location.href.split('#')[0].split('?')[0];
    return href.replace(/qr\.html$/, '');
  }

  function render() {
    var value = urlInput.value.trim();
    if (!value) {
      status.textContent = 'Enter a URL to encode.';
      return;
    }
    try {
      var code = QRLite.toCanvas(canvas, value, { ecl: eclSelect.value, scale: 8, margin: 4 });
      payload.textContent = value;
      status.textContent = 'Version ' + code.version + ' · level ' + code.ecl + ' · ' + code.size + '×' + code.size + ' modules';
      download.href = canvas.toDataURL('image/png');
    } catch (err) {
      status.textContent = err.message;
    }
  }

  function setMode(direct) {
    siteBtn.setAttribute('aria-pressed', String(!direct));
    directBtn.setAttribute('aria-pressed', String(direct));
    urlInput.value = direct ? config.mapsUrl : siteUrl();
    download.setAttribute('download', direct ? 'qr-google-maps.png' : 'qr-website.png');
    render();
  }

  siteBtn.addEventListener('click', function () {
    setMode(false);
  });
  directBtn.addEventListener('click', function () {
    setMode(true);
  });
  urlInput.addEventListener('input', render);
  eclSelect.addEventListener('change', render);
  document.getElementById('print').addEventListener('click', function () {
    window.print();
  });

  setMode(false);
})();
