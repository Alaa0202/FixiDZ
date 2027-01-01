// trackingUrl.js
// Builds the public tracking link of a repair, the one encoded in the QR code:
// e.g. "http://192.168.1.10:5173/track/9f3ac21e07b84d5c8e1f6a2b3c4d5e6f".
// VITE_PUBLIC_APP_URL (client/.env) is the address customers' phones can open;
// without it, the address of the current browser tab is used.

export function buildTrackingUrl(trackingToken) {
  const baseUrl = import.meta.env.VITE_PUBLIC_APP_URL || window.location.origin;
  // Remove a trailing "/" so the link never has "//track"
  return `${baseUrl.replace(/\/+$/, '')}/track/${trackingToken}`;
}
