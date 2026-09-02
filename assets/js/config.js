/* Single source of truth. Change the destination here and every page follows. */
window.SITE_CONFIG = {
  placeName: 'Tupran, Telangana',
  pincode: '502334',
  tagline: 'Tap below to get directions to our location.',
  coordinates: '17.8411095, 78.4771627',

  // The exact Google Maps directions link this site redirects to.
  mapsUrl:
    'https://www.google.com/maps/dir//Tupran,+Telangana+502334/@17.8424755,78.4681804,2757m/data=!3m1!1e3!4m18!1m8!3m7!1s0x3bcc7a7f20afa74d:0x822f28efd5d00bf0!2sTupran,+Telangana+502334!3b1!8m2!3d17.8411095!4d78.4771627!16s%2Fm%2F0gh6q1n!4m8!1m0!1m5!1m1!1s0x3bcc7a7f20afa74d:0x822f28efd5d00bf0!2m2!1d78.4771627!2d17.8411095!3e9?entry=ttu&g_ep=EgoyMDI2MDgzMC4wIKXMDSoASAFQAw%3D%3D',

  // Public address of this site, used as the default QR payload on qr.html.
  // Leave empty to use whatever origin the page is served from.
  siteUrl: ''
};
