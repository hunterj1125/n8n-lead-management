'use strict';

function validateLead(lead) {
  const problems = [];
  const value = lead !== null && typeof lead === 'object' && !Array.isArray(lead) ? lead : {};

  if (typeof value.name !== 'string' || value.name.trim().length === 0) {
    problems.push('Name is required.');
  }

  if (typeof value.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) {
    problems.push('Email must be a valid email address.');
  }

  if (typeof value.message !== 'string' || value.message.trim().length < 10) {
    problems.push('Message must be at least 10 characters long.');
  }

  return { valid: problems.length === 0, problems };
}

module.exports = { validateLead };