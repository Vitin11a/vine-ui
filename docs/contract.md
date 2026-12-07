# WebView wire contract · v1

[Home](../README.md) · [Web API](web.md) · [Desktop hosts](native.md)

This contract governs the JavaScript, C++, and Rust codecs. The Roblox module runs directly in Luau and uses the Roblox GUI event system.

## Message schema

The transport carries one UTF-8 JSON object per string, limited to 65,536 bytes including JSON syntax. Use UTF-8 without a byte-order mark. `v` is the number `1`. Numeric spellings such as `1.0` are equivalent. Send exactly the specified fields.

| Direction | Type | Example |
| --- | --- | --- |
| Renderer → host | `change` | `{"v":1,"type":"change","id":"speed","value":5}` |
| Renderer → host | `click` | `{"v":1,"type":"click","id":"apply"}` |
| Host → renderer | `set` | `{"v":1,"type":"set","id":"enabled","value":true}` |
| Host → renderer | `theme` | `{"v":1,"type":"theme","value":"dark"}` |

An `id` contains 1–128 ASCII characters from `[A-Za-z0-9_.:-]`. A scalar `value` is a boolean, string, number, or `null`. A numeric value in the final message must have an absolute value of at most `9,007,199,254,740,991`. `theme.value` is `'dark'` or `'light'`.

Before validating the final fields, all codecs check the entire JSON text. Objects and arrays may nest at most 64 levels, with the root object counted as level 1. Every numeric token must decode to a finite number. Every string token, including a member name or escaped string, must decode to Unicode scalar values. These checks include overwritten duplicate members. The last value for a duplicate key supplies the final field. An overwritten finite token such as `1e100` can be decoded, and the scalar magnitude limit applies to the retained message value. Write each member once when sending a message.

Malformed input, additional fields, invalid values, unsupported versions, and messages for the wrong destination are rejected. A valid `set` envelope is also checked against the type, options, and bounds of the target control. Register the control before sending `set` to its ID. Renderer updates from the host are silent to avoid echo loops.

## JavaScript API

```js
import { connectHost, encodeMessage, parseMessage } from '@vine-ui/core';

// ui is a mounted panel that already has the 'enabled' control.
export function attachTransport(ui, transport) {
  return connectHost(ui, {
    send(json) { transport.send(json); },
    subscribe(receive) { return transport.subscribe(receive); },
  });
}

export function enable(connection) {
  const result = encodeMessage({ v: 1, type: 'set', id: 'enabled', value: true });
  return result.ok ? connection.receive(result.json) : result;
}

export function readEvent(json) {
  const result = parseMessage(json);
  if (!result.ok) return result;
  if (result.message.type === 'change' || result.message.type === 'click') return result;
  return { ok: false, error: 'Expected a renderer event' };
}
```

`parseMessage(json)` returns `{ ok: true, message }`. `encodeMessage(message)` returns `{ ok: true, json }`. Both use `{ ok: false, error }` for invalid input. Codecs validate all four types. The connection's receiver restricts input to `set` and `theme`. The C++ and Rust `parse_renderer_message` helpers restrict input to `change` and `click`.

`connectHost(ui, { send, subscribe? })` returns `{ receive, disconnect }`. `send(json)` receives encoded renderer events. A transport that already owns its incoming dispatch can omit `subscribe` and call `receive(json)` directly. If supplied, `subscribe(receive)` can return an unsubscribe function. `receive` returns `{ ok: true }` or `{ ok: false, error }`. `disconnect()` is idempotent. Destroying the panel disconnects its bridge.

The message format validates data shape. The host owns authorization and should map registered IDs to specific application actions. Keep a WebView with a privileged bridge on trusted content. When the platform only offers script evaluation for host-to-renderer delivery, use the native adapter's `host_receiver_script` helper to serialize and escape the payload. See the [desktop integration guide](native.md) for the reference hosts.
