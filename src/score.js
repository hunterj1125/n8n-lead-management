'use strict';

function scoreLead(lead) {
  const value = lead !== null && typeof lead === 'object' && !Array.isArray(lead) ? lead : {};
  let score = 0;

  if (typeof value.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) {
    score += 40;
  }

  if (typeof value.phone === 'string' && (value.phone.match(/\d/g) || []).length >= 7) {
    score += 20;
  }

  if (typeof value.service === 'string') {
    const service = value.service.trim().toLowerCase();
    if (service.length > 0 && !['other', 'general', 'not sure'].includes(service)) {
      score += 30;
    }
  }

  if (typeof value.message === 'string' && value.message.trim().length >= 50) {
    score += 10;
  }

  return { score, urgent: score >= 70 };
}

module.exports = { scoreLead };