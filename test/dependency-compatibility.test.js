const fs = require('fs');
const os = require('os');
const path = require('path');
const { createRequire } = require('module');
const express = require('express');
const request = require('supertest');

jest.mock('../config', () => ({
  email_transport: { jsonTransport: true },
  emails_enabled: true,
}));
jest.mock('winston', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const { sendNotification } = require('../services/notify');

test('notification service composes mail with the upgraded Nodemailer without SMTP', async () => {
  const result = await sendNotification(
    'sender@example.org',
    'Notification compatibility',
    '<p>Notification content</p>',
    ['recipient@example.org'],
    ['copy@example.org'],
    ['blind@example.org']
  );

  expect(result.envelope).toEqual({
    from: 'sender@example.org',
    to: ['recipient@example.org', 'copy@example.org', 'blind@example.org'],
  });
  const message = JSON.parse(result.message);
  expect(message.subject).toBe('Notification compatibility');
  expect(message.html).toBe('<p>Notification content</p>');
});

test('Express body parsing accepts valid JSON and enforces its configured size limit', async () => {
  const app = express();
  app.use(express.json({ limit: '16b' }));
  app.post('/', (req, res) => res.json(req.body));
  app.use((error, req, res, next) => {
    res.status(error.status || 500).json({ type: error.type });
  });

  await request(app).post('/').send({ ok: true }).expect(200, { ok: true });
  await request(app)
    .post('/')
    .send({ payload: 'x'.repeat(32) })
    .expect(413, { type: 'entity.too.large' });
});

describe('Google API dependency cleanup compatibility', () => {
  const commonRequire = createRequire(require.resolve('googleapis-common'));
  const gaxiosRequire = createRequire(commonRequire.resolve('gaxios'));
  const { rimraf, rimrafSync } = gaxiosRequire('rimraf');
  let directory;

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ctdc-rimraf-'));
    for (const name of ['one.tmp', 'two.tmp', 'keep.txt']) {
      fs.writeFileSync(path.join(directory, name), 'test');
    }
  });

  afterEach(() => {
    fs.rmSync(directory, { recursive: true, force: true });
  });

  test('async glob cleanup deletes only matching temporary files', async () => {
    await rimraf(path.join(directory, '*.tmp'), { glob: true });
    expect(fs.readdirSync(directory)).toEqual(['keep.txt']);
  });

  test('sync glob cleanup deletes only matching temporary files', () => {
    rimrafSync(path.join(directory, '*.tmp'), { glob: true });
    expect(fs.readdirSync(directory)).toEqual(['keep.txt']);
  });
});
