'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const { validateLead } = require('../src/validate');
const { scoreLead } = require('../src/score');
const { checkHeader } = require('../src/security/checkHeader');

function validLead(overrides = {}) {
  return {
    name: 'Jordan Example',
    email: 'jordan@example.com',
    phone: '',
    service: 'general',
    message: 'I would like to discuss this service.',
    ...overrides,
  };
}

function assertOnePlainEnglishProblem(result) {
  assert.equal(result.valid, false);
  assert.equal(result.problems.length, 1);
  assert.equal(typeof result.problems[0], 'string');
  assert.ok(result.problems[0].trim().length > 0);
}

test('validation accepts each required field rule', async (t) => {
  await t.test('name is present and non-empty', () => {
    assert.deepEqual(validateLead(validLead()), { valid: true, problems: [] });
  });

  await t.test('email matches a plain email pattern', () => {
    assert.deepEqual(validateLead(validLead()), { valid: true, problems: [] });
  });

  await t.test('message has at least 10 characters', () => {
    assert.deepEqual(
      validateLead(validLead({ message: '1234567890' })),
      { valid: true, problems: [] }
    );
  });
});

test('validation rejects each failed required field rule with one problem', async (t) => {
  await t.test('missing or empty name', () => {
    assertOnePlainEnglishProblem(validateLead(validLead({ name: '  ' })));
  });

  await t.test('malformed email', () => {
    assertOnePlainEnglishProblem(validateLead(validLead({ email: 'not-an-email' })));
  });

  await t.test('message shorter than 10 characters', () => {
    assertOnePlainEnglishProblem(validateLead(validLead({ message: '123456789' })));
  });
});

test('validation reports one plain-English problem for each failed rule', () => {
  const result = validateLead({ name: '', email: 'bad', message: 'short' });

  assert.equal(result.valid, false);
  assert.equal(result.problems.length, 3);
  assert.ok(result.problems.every((problem) => typeof problem === 'string' && problem.trim()));
});

test('malformed lead inputs return invalid results without throwing', async (t) => {
  for (const [label, lead] of [
    ['null', null],
    ['undefined', undefined],
    ['string', 'not a lead object'],
    ['array', []],
    ['number', 42],
  ]) {
    await t.test(label, () => {
      assert.doesNotThrow(() => validateLead(lead));
      const result = validateLead(lead);
      assert.equal(result.valid, false);
      assert.ok(Array.isArray(result.problems));
      assert.equal(result.problems.length, 3);
    });
  }
});

test('scoring awards 40 points for a valid email', () => {
  assert.deepEqual(
    scoreLead(validLead()),
    { score: 40, urgent: false }
  );
});

test('scoring awards no email points for an invalid email', () => {
  assert.equal(scoreLead(validLead({ email: 'not-an-email' })).score, 0);
});

test('scoring awards 20 points when the phone contains at least 7 digits', async (t) => {
  await t.test('seven digits earn the points', () => {
    assert.equal(scoreLead(validLead({ phone: '555-0101' })).score, 60);
  });

  await t.test('fewer than seven digits do not earn the points', () => {
    assert.equal(scoreLead(validLead({ phone: '555-01' })).score, 40);
  });
});

test('scoring awards 30 points for a specific service, not a generic one', async (t) => {
  await t.test('specific service earns the points', () => {
    assert.equal(scoreLead(validLead({ service: 'Electrical repair' })).score, 70);
  });

  for (const service of ['other', 'general', 'not sure', '  ']) {
    await t.test(`${JSON.stringify(service)} does not earn the points`, () => {
      assert.equal(scoreLead(validLead({ service })).score, 40);
    });
  }

  await t.test('generic service matching is case-insensitive', () => {
    assert.equal(scoreLead(validLead({ service: 'GeNeRaL' })).score, 40);
  });
});

test('scoring awards 10 points when the message reaches 50 characters', async (t) => {
  await t.test('50 characters earn the points', () => {
    assert.equal(scoreLead(validLead({ message: 'x'.repeat(50) })).score, 50);
  });

  await t.test('49 characters do not earn the points', () => {
    assert.equal(scoreLead(validLead({ message: 'x'.repeat(49) })).score, 40);
  });
});

test('a score of exactly 70 is urgent', () => {
  const result = scoreLead(validLead({ service: 'Electrical repair' }));

  assert.equal(result.score, 70);
  assert.equal(result.urgent, true);
});

test('the header check fails closed when its environment variable is unset', () => {
  const previousSecret = process.env.LEAD_WEBHOOK_SECRET;
  delete process.env.LEAD_WEBHOOK_SECRET;

  try {
    assert.equal(checkHeader({ 'x-lead-webhook-secret': 'anything' }), false);
    assert.equal(checkHeader({}), false);
  } finally {
    if (previousSecret === undefined) {
      delete process.env.LEAD_WEBHOOK_SECRET;
    } else {
      process.env.LEAD_WEBHOOK_SECRET = previousSecret;
    }
  }
});

test('the header check matches the configured value and header name case-insensitively', () => {
  const previousSecret = process.env.LEAD_WEBHOOK_SECRET;
  process.env.LEAD_WEBHOOK_SECRET = 'test-value';

  try {
    assert.equal(checkHeader({ 'X-Lead-Webhook-Secret': 'test-value' }), true);
    assert.equal(checkHeader({ 'x-lead-webhook-secret': 'different-value' }), false);
    assert.equal(checkHeader({}), false);
  } finally {
    if (previousSecret === undefined) {
      delete process.env.LEAD_WEBHOOK_SECRET;
    } else {
      process.env.LEAD_WEBHOOK_SECRET = previousSecret;
    }
  }
});

test('each sample follows validation and scoring to its expected workflow branch', async (t) => {
  const samplesDirectory = path.join(__dirname, '..', 'samples');
  const samples = [
    { filename: 'urgent.json', expectedBranch: 'urgent' },
    { filename: 'standard.json', expectedBranch: 'standard' },
    { filename: 'invalid.json', expectedBranch: 'invalid' },
  ];

  for (const { filename, expectedBranch } of samples) {
    await t.test(filename, () => {
      const lead = JSON.parse(fs.readFileSync(path.join(samplesDirectory, filename), 'utf8'));
      const validation = validateLead(lead);

      if (expectedBranch === 'invalid') {
        assert.equal(validation.valid, false);
        assert.ok(validation.problems.length > 0);
        return;
      }

      assert.equal(validation.valid, true);
      assert.deepEqual(validation.problems, []);
      const scoring = scoreLead(lead);
      assert.equal(scoring.urgent, expectedBranch === 'urgent');
      assert.equal(scoring.score >= 70, expectedBranch === 'urgent');
    });
  }
});