'use strict';

const { timingSafeEqual } = require('node:crypto');

const HEADER_NAME = 'x-lead-webhook-secret';

function checkHeader(headers) {
  const secret = process.env.LEAD_WEBHOOK_SECRET;
  if (typeof secret !== 'string' || secret.length === 0) {
    return false;
  }

  if (headers === null || typeof headers !== 'object' || Array.isArray(headers)) {
    return false;
  }

  const matchingNames = Object.keys(headers).filter(
    (name) => name.toLowerCase() === HEADER_NAME
  );
  if (matchingNames.length !== 1) {
    return false;
  }

  const value = headers[matchingNames[0]];
  if (typeof value !== 'string') {
    return false;
  }

  const expected = Buffer.from(secret, 'utf16le');
  const received = Buffer.from(value, 'utf16le');
  return expected.length === received.length && timingSafeEqual(expected, received);
}

module.exports = { checkHeader };