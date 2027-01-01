// shopValidation.js
// Checks the shop fields sent by the frontend (sign up and Settings use the same rules).
// Pure function, no database: easy to test.
// Each error has an English message (fieldErrors) and a stable code (fieldCodes)
// that the client translates into the selected language (SRS NFR-04).

// Phone format: after removing spaces, dots and dashes,
// "0" + 8 or 9 digits (e.g. 021 74 18 26, 0555 12 34 56)
// or "+213" + 8 or 9 digits (e.g. +213 555 12 34 56)
const PHONE_PATTERN = /^(0|\+213)\d{8,9}$/;

// Returns true when the phone looks like an Algerian phone number
export function isValidPhone(phone) {
  const compactPhone = phone.replace(/[\s.-]/g, '');
  return PHONE_PATTERN.test(compactPhone);
}

// Reads ONLY name, phone and address from the body (id, ownerUid... are ignored).
// Returns { values: { name, phone, address }, fieldErrors: { name?, phone? }, fieldCodes: { name?, phone? } }
export function validateShopInput(body = {}) {
  const name = String(body.name || '').trim();
  const phone = String(body.phone || '').trim();
  const address = String(body.address || '').trim();

  const fieldErrors = {};
  const fieldCodes = {};

  // Shop name is required
  if (!name) {
    fieldErrors.name = 'Shop name is required';
    fieldCodes.name = 'shopNameRequired';
  }

  // Shop phone is required and must have a valid format
  if (!phone) {
    fieldErrors.phone = 'Shop phone is required';
    fieldCodes.phone = 'shopPhoneRequired';
  } else if (!isValidPhone(phone)) {
    fieldErrors.phone = 'Enter a valid phone number (e.g. 0555 12 34 56)';
    fieldCodes.phone = 'shopPhoneInvalid';
  }

  return {
    values: { name, phone, address: address || null }, // empty address is saved as null
    fieldErrors,
    fieldCodes,
  };
}
