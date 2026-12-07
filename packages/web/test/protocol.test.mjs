import assert from 'node:assert/strict';
import { test } from 'node:test';
import { connectHost, encodeMessage, parseMessage } from '../dist/index.js';

test('ESM exports a closed, byte-bounded JSON codec', () => {
  const messages = [
    { v: 1, type: 'change', id: 'speed', value: 2.5 },
    { v: 1, type: 'click', id: 'apply' },
    { v: 1, type: 'set', id: '__proto__', value: null },
    { v: 1, type: 'set', id: 'control.foo:bar', value: '🪴 <script>"\'</script>' },
    { v: 1, type: 'theme', value: 'dark' },
  ];
  for (const message of messages) {
    const encoded = encodeMessage(message);
    assert.equal(encoded.ok, true);
    assert.deepEqual(parseMessage(encoded.json), { ok: true, message });
  }
  const theme = '{"v":1,"type":"theme","value":"dark"}';
  assert.equal(parseMessage(theme.padEnd(65_536)).ok, true);
  assert.equal(parseMessage(theme.padEnd(65_537)).ok, false);

  const scalar = { v: 1, type: 'set', id: 'name', value: '' };
  const maxLength = 65_536 - JSON.stringify(scalar).length;
  const exact = { ...scalar, value: 'é'.repeat(Math.floor(maxLength / 2)) + 'a'.repeat(maxLength % 2) };
  assert.equal(Buffer.byteLength(encodeMessage(exact).json), 65_536);
  assert.equal(parseMessage(JSON.stringify(exact)).ok, true);
  assert.equal(encodeMessage({ ...exact, value: exact.value + 'a' }).ok, false);
  assert.equal(parseMessage(JSON.stringify({ ...exact, value: exact.value + '🪴' })).ok, false);
});

test('codec rejects invalid envelopes and respects Unicode and numeric boundaries', () => {
  const invalid = [null, {}, [], '', '[]', '{', '\uFEFF{}', '{"v":true,"type":"click","id":"a"}',
    '{"v":2,"type":"click","id":"a"}', '{"v":1,"type":"action","id":"a"}',
    '{"v":1,"type":"click","id":"a","value":null}', '{"v":1,"type":"click","id":"a\\n"}',
    '{"v":1,"type":"click","id":"a","__proto__":null}', '{"v":1,"type":"set","id":"x","value":[]}',
    '{"v":1,"type":"set","id":"x","value":{}}', '{"v":1,"type":"set","id":"x","value":1e999}',
    '{"v":1,"type":"set","id":"x","value":9007199254740992}', '{"v":1,"type":"set","id":"x","value":"\\ud800"}',
    '{"v":1,"type":"set","id":"x","value":"\\ud800","value":"valid"}',
    '{"v":1,"type":"theme","value":"DARK"}', '{"v":1,"type":"theme"}',
  ];
  for (const json of invalid) assert.equal(parseMessage(json).ok, false, String(json));
  for (const value of [undefined, Infinity, NaN, -9007199254740992, {}, [], Symbol(), '\udc00']) {
    assert.equal(encodeMessage({ v: 1, type: 'set', id: 'x', value }).ok, false);
  }

  assert.equal(parseMessage('{"v":1e0,"type":"set","id":"x","value":false,"value":9007199254740991}').message.value, Number.MAX_SAFE_INTEGER);
  assert.equal(parseMessage('{"v":1.0,"type":"set","id":"x","value":"\\ud83e\\udeb4"}').message.value, '🪴');
  assert.equal(parseMessage('{"v":1.0,"type":"set","id":"x","value":"\\\\ud800"}').message.value, '\\ud800');
  assert.equal(encodeMessage({ v: 1, type: 'click', id: 'x'.repeat(128) }).ok, true);
  assert.equal(encodeMessage({ v: 1, type: 'click', id: 'x'.repeat(129) }).ok, false);
});

test('connectHost unsubscribes after synchronous destruction during subscription', () => {
  const listeners = new Map();
  let cleanups = 0;
  const ui = {
    on(type, listener) {
      listeners.set(type, listener);
      return () => listeners.delete(type);
    },
  };
  const connection = connectHost(ui, {
    send() { assert.fail('Unexpected send'); },
    subscribe() {
      listeners.get('destroy')();
      return () => cleanups++;
    },
  });
  assert.equal(listeners.size, 0);
  assert.equal(connection.receive('{"v":1,"type":"theme","value":"light"}').ok, false);
  connection.disconnect();
  assert.equal(cleanups, 1);
});

test('raw JSON token limits also cover overwritten fields', () => {
  const withDuplicate = raw => `{"v":1,"type":"set","id":"x","value":${raw},"value":1}`;
  const nested = depth => `${'['.repeat(depth)}0${']'.repeat(depth)}`;
  const validMessage = { ok: true, message: { v: 1, type: 'set', id: 'x', value: 1 } };
  const rawText = JSON.stringify(`${'[{'.repeat(65)}1e999 " \\ud800 🪴`);
  for (const raw of ['1e100', '-1e100', '1e-999', nested(63), rawText, '"\\ud83e\\udeb4"']) {
    assert.deepEqual(parseMessage(withDuplicate(raw)), validMessage, raw);
  }
  for (const raw of ['1e999', '-1e999', '{"n":1e999}', nested(64), '"\\ud800"', '{"\\udc00":0}']) {
    assert.equal(parseMessage(withDuplicate(raw)).ok, false, raw);
  }
});
