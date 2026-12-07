const maxBytes = 65_536;
const maxDepth = 64;
const identifier = /^[A-Za-z0-9_.:-]{1,128}$/;
const loneSurrogate = /[\uD800-\uDFFF]/u;

export function isId(value) {
  return typeof value === 'string' && identifier.test(value);
}

export function isTheme(value) {
  return value === 'dark' || value === 'light';
}

export function isScalar(value) {
  return value === null || isText(value) || typeof value === 'boolean' || isNumber(value);
}

export function isNumber(value) {
  return Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER;
}

export function isText(value) {
  return typeof value === 'string' && !loneSurrogate.test(value);
}

export function isRecord(value) {
  return value !== null && typeof value === 'object' && Object.prototype.toString.call(value) === '[object Object]';
}

export function hasKeys(value, keys) {
  const actual = Reflect.ownKeys(value);
  return actual.length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

const fail = error => ({ ok: false, error });

function validateMessage(input) {
  if (!isRecord(input)) return fail('Expected a JSON object');
  if (input.v !== 1) return fail('Unsupported protocol version');

  const { type, id, value } = input;
  if (type === 'theme') {
    if (!hasKeys(input, ['v', 'type', 'value'])) return fail('Invalid fields for theme');
    return isTheme(value) ? { ok: true, message: { v: 1, type, value } } : fail('Invalid theme');
  }
  if (type === 'click') {
    if (!hasKeys(input, ['v', 'type', 'id'])) return fail('Invalid fields for click');
    return isId(id) ? { ok: true, message: { v: 1, type, id } } : fail('Invalid id');
  }
  if (type !== 'change' && type !== 'set') return fail('Unknown message type');
  if (!hasKeys(input, ['v', 'type', 'id', 'value'])) return fail(`Invalid fields for ${type}`);
  if (!isId(id)) return fail('Invalid id');
  if (!isScalar(value)) return fail('Expected a finite JSON scalar value');
  return { ok: true, message: { v: 1, type, id, value } };
}

function exceedsLimit(json) {
  return json.length > maxBytes || new TextEncoder().encode(json).byteLength > maxBytes;
}

function preflight(json) {
  // Check tokens the decoder would otherwise discard when it merges duplicate keys.
  const tokens = /"(?:[^"\\]|\\[\s\S])*"|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|[{}\[\]]/g;
  let depth = 0;
  for (const [token] of json.matchAll(tokens)) {
    if (token[0] === '"') {
      if (token.includes('\\u') && !isText(JSON.parse(token))) return 'Invalid Unicode string';
    } else if (token === '{' || token === '[') {
      if (++depth > maxDepth) return 'Message exceeds JSON nesting depth of 64';
    } else if (token === '}' || token === ']') {
      depth--;
    } else if (!Number.isFinite(Number(token))) {
      return 'Message contains a nonfinite JSON number';
    }
  }
  return null;
}

export function parseMessage(json) {
  if (typeof json !== 'string') return fail('Expected a JSON string');
  if (exceedsLimit(json)) return fail('Message exceeds 65,536 UTF-8 bytes');
  if (json.startsWith('\uFEFF')) return fail('Transport BOM is invalid');
  if (loneSurrogate.test(json)) return fail('Invalid Unicode string');
  try {
    const error = preflight(json);
    return error ? fail(error) : validateMessage(JSON.parse(json));
  } catch {
    return fail('Malformed JSON');
  }
}

export function encodeMessage(message) {
  try {
    const result = validateMessage(message);
    if (!result.ok) return result;
    const json = JSON.stringify(result.message);
    return exceedsLimit(json) ? fail('Message exceeds 65,536 UTF-8 bytes') : { ok: true, json };
  } catch {
    return fail('Invalid message');
  }
}

export function connectHost(ui, transport) {
  if (!isRecord(transport) || typeof transport.send !== 'function') {
    throw new TypeError('Host transport requires send(json)');
  }
  if (transport.subscribe !== undefined && typeof transport.subscribe !== 'function') {
    throw new TypeError('Host subscribe must be a function');
  }

  let connected = true;
  let unsubscribe;
  const forward = event => {
    const result = encodeMessage({ v: 1, ...event });
    if (connected && result.ok) transport.send(result.json);
  };
  const offChange = ui.on('change', forward);
  const offClick = ui.on('click', forward);
  const offDestroy = ui.on('destroy', () => disconnect());

  function receive(json) {
    if (!connected) return fail('Host connection is disconnected');
    const result = parseMessage(json);
    if (!result.ok) return result;
    const { type, id, value } = result.message;
    try {
      if (type === 'set') ui.setValue(id, value);
      else if (type === 'theme') ui.setTheme(value);
      else return fail('Expected a host set or theme message');
      return { ok: true };
    } catch (error) {
      return fail(error instanceof Error ? error.message : 'Host update failed');
    }
  }

  function disconnect() {
    if (!connected) return;
    connected = false;
    offChange();
    offClick();
    offDestroy();
    unsubscribe?.();
  }

  try {
    unsubscribe = transport.subscribe?.(receive);
    if (unsubscribe !== undefined && typeof unsubscribe !== 'function') {
      unsubscribe = undefined;
      throw new TypeError('Host subscribe must return an unsubscribe function or undefined');
    }
    // subscribe can synchronously destroy the UI before handing back its cleanup.
    if (!connected) unsubscribe?.();
  } catch (error) {
    disconnect();
    throw error;
  }

  return Object.freeze({ receive, disconnect });
}
