// shopValidation.test.js
// Tests of the shop field checks used by sign up and Settings (no database needed).

import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidPhone, validateShopInput } from '../src/lib/shopValidation.js';

// Name and phone are both required
test('shop name and phone are required', () => {
  const { fieldErrors } = validateShopInput({ name: '   ', phone: '' });
  assert.equal(fieldErrors.name, 'Shop name is required');
  assert.equal(fieldErrors.phone, 'Shop phone is required');

  // A missing body is handled too
  assert.deepEqual(Object.keys(validateShopInput().fieldErrors).sort(), ['name', 'phone']);
});

// Algerian landline, mobile and +213 numbers are accepted, with spaces, dots or dashes
test('valid phone formats are accepted', () => {
  assert.equal(isValidPhone('021 74 18 26'), true);
  assert.equal(isValidPhone('0555 12 34 56'), true);
  assert.equal(isValidPhone('0555-12-34-56'), true);
  assert.equal(isValidPhone('0555.12.34.56'), true);
  assert.equal(isValidPhone('+213 555 12 34 56'), true);
  assert.equal(isValidPhone('+21321741826'), true);
});

// Letters, too short, too long or a wrong start are refused
test('invalid phone formats are refused', () => {
  assert.equal(isValidPhone('abc'), false);
  assert.equal(isValidPhone('0555 12'), false);
  assert.equal(isValidPhone('05551234567890'), false);
  assert.equal(isValidPhone('555123456'), false);
  assert.equal(isValidPhone('0555 12 34 5a'), false);

  const { fieldErrors } = validateShopInput({ name: 'Atlas Mobile', phone: '12' });
  assert.equal(fieldErrors.phone, 'Enter a valid phone number (e.g. 0555 12 34 56)');
  assert.equal(fieldErrors.name, undefined);
});

// Values are trimmed and an empty address becomes null
test('values are trimmed and an empty address is saved as null', () => {
  const { values, fieldErrors } = validateShopInput({ name: '  Atlas Mobile ', phone: ' 0555 12 34 56 ', address: '   ' });
  assert.deepEqual(fieldErrors, {});
  assert.deepEqual(values, { name: 'Atlas Mobile', phone: '0555 12 34 56', address: null });

  const withAddress = validateShopInput({ name: 'Atlas', phone: '021741826', address: ' Alger Centre ' });
  assert.equal(withAddress.values.address, 'Alger Centre');
});

// Extra fields such as id or ownerUid are never copied into the values
test('id and ownerUid from the body are ignored', () => {
  const { values } = validateShopInput({ id: 99, ownerUid: 'someone-else', name: 'Atlas', phone: '0555123456' });
  assert.deepEqual(Object.keys(values).sort(), ['address', 'name', 'phone']);
});

// Each error also has a stable code, so the client can show it in the selected language
test('shop field errors come with stable codes', () => {
  assert.deepEqual(validateShopInput({ name: '', phone: '' }).fieldCodes, {
    name: 'shopNameRequired',
    phone: 'shopPhoneRequired',
  });
  assert.equal(validateShopInput({ name: 'Atlas Mobile', phone: '12' }).fieldCodes.phone, 'shopPhoneInvalid');
  assert.deepEqual(validateShopInput({ name: 'Atlas Mobile', phone: '0555 12 34 56' }).fieldCodes, {});
});
