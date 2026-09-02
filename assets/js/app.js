(function () {
  'use strict';

  var config = window.SITE_CONFIG;
  var directions = document.getElementById('directions');
  var openMaps = document.getElementById('open-maps');
  var note = document.getElementById('note');

  document.getElementById('place-name').textContent = config.placeName;
  document.getElementById('pincode').textContent = config.pincode;
  document.getElementById('tagline').textContent = config.tagline;
  document.getElementById('coords').textContent = config.coordinates;

  // Both buttons carry the real link, so the page still works without JavaScript
  // running past this point and long-press / "open in new tab" behave normally.
  directions.href = config.mapsUrl;
  openMaps.href = config.mapsUrl;

  directions.addEventListener('click', function (event) {
    event.preventDefault();
    note.textContent = 'Opening Google Maps…';

    // On Android and iOS this hands off to the Google Maps app when it is
    // installed; otherwise the same URL opens in the mobile browser.
    window.location.href = config.mapsUrl;

    // If the app hand-off swallowed the navigation and left us here, offer the
    // plain web link as a fallback.
    window.setTimeout(function () {
      if (!document.hidden) {
        note.innerHTML =
          'Still here? <a id="fallback-link" href="#">Open the map in your browser</a>.';
        document.getElementById('fallback-link').href = config.mapsUrl;
      }
    }, 1800);
  });
})();
