import createVine, { connectHost, encodeMessage, parseMessage, themeTokens, type ChangeEvent } from '@vine-ui/core';

const ui = createVine({ target: document.body, theme: 'light', tokens: { accent: 'tomato' } });
const tab = ui.addTab({ id: 'tools', label: 'Tools', icon: 'settings' });
const group = tab.addGroup({ id: 'general', label: 'General' });
group.addToggle({ id: 'enabled', label: 'Enabled', onChange(value: boolean, event: ChangeEvent<boolean>) {
  console.log(value, event.id);
} });
group.addSelect({ id: 'mode', label: 'Mode', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] });
group.addInput({ id: 'name', label: 'Name' });
group.addSlider({ id: 'speed', label: 'Speed', min: 0, max: 10 });
group.addButton({ id: 'apply', label: 'Apply', onClick(event) { console.log(event.id); } });
group.addLabel({ id: 'status', label: 'Status', value: 'Ready' });

const accent: '--vine-accent' = themeTokens.accent;
const off = ui.on('change', event => console.log(event.value, accent));
const connection = connectHost(ui, { send(json) { console.log(json); } });
const encoded = encodeMessage({ v: 1, type: 'theme', value: 'light' });
if (encoded.ok) {
  connection.receive(encoded.json);
  const decoded = parseMessage(encoded.json);
  if (decoded.ok && decoded.message.type === 'theme') ui.setTheme(decoded.message.value);
}
ui.restore(ui.snapshot());
off();
connection.disconnect();

// @ts-expect-error Theme names are closed.
ui.setTheme('sepia');
// @ts-expect-error Slider options require numeric bounds.
group.addSlider({ id: 'invalid', label: 'Missing bounds' });
// @ts-expect-error Object values are not carried on the wire.
ui.setValue('enabled', { value: true });
