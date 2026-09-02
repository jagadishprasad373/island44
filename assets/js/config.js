/**
 * Single source of truth for the location and its Google Maps destination.
 *
 * Change the values here — nothing else — when the destination moves. Because the
 * printed QR code points at this website (not at Google Maps directly), updating
 * `directionsUrl` is enough: the existing QR code keeps working.
 */
window.LOCATION_CONFIG = {
  // Shown in large type at the top of the page.
  name: 'Tupran',
  region: 'Telangana',
  pincode: '502334',

  // Used for the address line, sharing, copy-to-clipboard and SEO metadata.
  addressLine: 'Tupran, Telangana 502334',

  // Used to build the native map-app deep links.
  coordinates: { lat: 17.8411095, lng: 78.4771627 },

  // The exact Google Maps directions URL the "Get Directions" button opens.
  directionsUrl: 'https://www.google.com/maps/dir//Tupran,+Telangana+502334/@17.8424755,78.4681804,2757m/data=!3m1!1e3!4m18!1m8!3m7!1s0x3bcc7a7f20afa74d:0x822f28efd5d00bf0!2sTupran,+Telangana+502334!3b1!8m2!3d17.8411095!4d78.4771627!16s%2Fm%2F0gh6q1n!4m8!1m0!1m5!1m1!1s0x3bcc7a7f20afa74d:0x822f28efd5d00bf0!2m2!1d78.4771627!2d17.8411095!3e9?entry=ttu&g_ep=EgoyMDI2MDgzMC4wIKXMDSoASAFQAw%3D%3D',

  // Optional. The public address of this website, used by the QR generator as its
  // default payload. Leave empty to use whatever origin the admin page is served from.
  siteUrl: ''
};
