# Web integration

[Home](../README.md) · [Wire contract](contract.md) · [Desktop hosts](native.md) · [Roblox](luau.md)

## Original Vine.exe menu

Run `npm ci`, `npm run build` and `npm run dev` at the repository root. The local quickstart opens the original Vine.exe menu, including the Combat, Misc, ESP, Farm and Config tabs. After the build, you can also open `examples/offline/index.html` directly from disk. [Local quickstart](http://127.0.0.1:5182/)

Use `packages/web/dist/mod-menu.html` as the standalone page in your app or load it as the main page in your WebView. The file bundles the original menu layout, scripts, styles, fonts and icons. Its preview bridge supplies simulated data and actions. The desktop host controls window transparency and click-through. A browser can show a black backdrop behind the panel.

Edit `index.html`, `styles.css`, `app.js` or `preview-bridge.js` in `examples/mod-menu`, then run `npm run build` to regenerate both HTML outputs. [Editable menu source](../examples/mod-menu)

The starter tests pin the original source bytes and panel rendering. If you intentionally customize those files, update the corresponding visual/source baselines as part of the change.

## Package installation

Run `npm pack --workspace @vine-ui/core` from the built checkout. Install the resulting `vine-ui-core-0.2.1.tgz` from your application with `npm install <path-to-tarball>`. The package is distributed through GitHub.

The package exposes the standalone menu at `@vine-ui/core/mod-menu.html`. To serve it as a static file, copy `node_modules/@vine-ui/core/dist/mod-menu.html` into your app's public assets or bundle that file with your WebView app.

## SDK for custom panels

Use `createVine` to assemble custom panels by registering your own tabs, groups and controls. Import the SDK from `@vine-ui/core` in a bundler project. The ESM build at `packages/web/dist/index.js` includes styles and assets, with declarations at `packages/web/dist/index.d.ts`. In a classic-script page, load `packages/web/dist/vine-ui.global.js` and call `VineUI.createVine`. [Local component gallery](http://127.0.0.1:5182/examples/gallery/index.html?view=components)

## Mounting and cleanup

Pass an existing HTML element or `ShadowRoot` as `target`. The panel creates an isolated root inside it. Without a target, it mounts to the document body. The floating panel positions itself within the viewport. In a framework, call the following from the client's mount hook and return its cleanup from the corresponding lifecycle hook.

```js
import { createVine } from '@vine-ui/core';

export function mountTools(container) {
  const ui = createVine({ target: container, title: 'My Tools' });
  const group = ui.addTab({ id: 'general', label: 'General' })
    .addGroup({ id: 'settings', label: 'Settings' });
  group.addToggle({ id: 'enabled', label: 'Enabled' });
  const unsubscribe = ui.on('change', ({ id, value }) => console.log(id, value));

  return () => {
    unsubscribe();
    ui.destroy();
  };
}
```

Create one window per mount. Windows have independent controls and event subscriptions. `destroy()` releases the panel DOM, listeners, and animations, and can be called more than once. New operations on a destroyed window throw. Destroy a window before its host framework replaces the mount element.

## Window options

| Option | Type and behavior |
| --- | --- |
| `target` | `HTMLElement` or `ShadowRoot` to mount into |
| `title` | Display title |
| `theme` | `'dark'` or `'light'` |
| `width`, `height`, `x`, `y` | Initial size and position in CSS pixels. Defaults to `580 × 400`, centered and clamped to the viewport |
| `id`, `persist` | Opt in to `localStorage` with `persist: true` and a stable, unique `id`. Use a separate ID for every concurrently persisted panel. The persisted record includes window position, size, sidebar state, and minimized state alongside the snapshot |
| `reducedMotion` | `'system'` follows `prefers-reduced-motion`. `true` reduces motion explicitly. `false` enables motion explicitly |
| `onClose` | Optional notification before the sidebar close button destroys the panel. Programmatic `destroy()` does not invoke it |
| `branding` | `{ name?, mark? }`. Use `mark: null` to select the neutral fallback, or supply a plain-text mark of at most four Unicode code points |
| `tokens` | Partial map of theme token names to CSS values |

```js
const ui = createVine({
  target: container,
  title: 'Editor Tools',
  theme: 'light',
  branding: { name: 'Studio', mark: 'S' },
  tokens: { accent: '#17594a', radius: '12px' },
  reducedMotion: 'system',
});
```

The default Vine branding uses the original supplied mark. Passing a custom name uses a neutral fallback unless you provide a mark. `themeTokens` maps `paper`, `sidebar`, `surface`, `hover`, `text`, `muted`, `border`, `accent`, `switchOn`, `switchOff`, and `radius` to their `--vine-*` CSS property names. Set overrides through `tokens` or CSS custom properties inherited from the mount container. Set `--vine-z-index` on the container to control stacking. Check text, focus, and control contrast in every theme you customize.

The panel can be dragged, resized, collapsed to a compact sidebar, or minimized to a reopen button. The wordmark animation can be interrupted by a later window action or cleanup. Reduced motion removes wordmark and switch-knob motion. Theme colors update immediately, including during a theme switch.

The default style uses filled Phosphor icons and a neutral shine on the active tab's icon and text, without a background wash, sidebar stroke or boxed selected row. Fields use neutral surfaces and soft keyboard-focus shading; forced-colors mode keeps explicit outlines for visibility. Select menus use a themed combobox/listbox rather than an operating-system picker. Arrow keys move through options, Enter or Space confirms, Escape cancels, and Tab confirms before advancing focus. A native top-layer popover avoids clipping where supported; a bounded fixed layer provides the same themed menu in older WebViews. Fold, minimize and close stack vertically in the sidebar footer. Minimize keeps the state and exposes a reopen button; close cleans up the panel.

## Tabs, groups, and controls

`ui.addTab({ id, label, icon? })` returns a tab. Its optional icon names are `grid`, `activity`, `sliders`, `settings`, `info`, and `folder`. The package exports the list as `tabIcons`. `tab.addGroup({ id, label })` returns a group. Group methods register controls and return `undefined`.

`tab.addContent(node)` mounts an existing HTML element from the panel document inside its tab. The tab hides and shows it with its groups. Put custom styles inside the panel's shadow root to style the content. The application handles its own events and state.

All IDs match `[A-Za-z0-9_.:-]{1,128}`. Tab IDs are unique per window, group IDs per tab, and control IDs across the whole window. Labels, descriptions, and values render as text. Every control accepts `id`, `label`, and an optional `description`.

| Group method | Options and value |
| --- | --- |
| `addToggle` | `value?: boolean`, default `false` |
| `addSlider` | Required `min`, `max`. `step` defaults to `1`. `value` defaults to `min`. Values must be finite, within range, and aligned to the step from `min`. The range must contain at least one representable increment, and the step count must fit within `Number.MAX_SAFE_INTEGER` |
| `addSelect` | Nonempty `options: [{ value, label }]` with distinct JSON scalar values. `value` defaults to the first option. Matching preserves type |
| `addInput` | `value?: string`, default `''`, plus optional `placeholder`. Values are single-line Unicode text |
| `addButton` | Optional `onClick()`. Buttons have no stored value |
| `addLabel` | Read-only display with `value` of any JSON scalar type, default `''`. Use `setValue` to update it from code |

Use `onChange(value, event)` on a value control to bind a local callback. A button's `onClick(event)` receives the click event. `ui.on(type, handler)` observes changes across the window and returns an unsubscribe function. Events are `{ type: 'change', id, value }`, `{ type: 'click', id }`, or `{ type: 'destroy' }`. A same-value write emits no change. A regular `ui.setValue(id, value)` is silent, and `ui.setValue(id, value, { emit: true })` opts into change callbacks and bridge forwarding. Read current state with `ui.getValue(id)`.

## Reusable content components

Import these factories from `@vine-ui/core`. Append their `element` to an HTML container or pass it to `tab.addContent`. They inherit the panel's theme and fonts. Outside a panel, they use neutral fallback styles. Each component owns its own state; these values are not registered as panel controls or carried on the JSON bridge.

| Factory | Options and handle |
| --- | --- |
| `createCodeBlock` | `{ code, filename?, label?, document?, onCopy? }`; handle has `setCode(code)`, `element`, `destroy()`. Renders literal text with a line gutter and copy feedback |
| `createSearchList` | `{ items: [{ id, label, description? }] (single-line labels), label?, placeholder?, document?, onSelect? }`; handle has `setItems(items)`, `element`, `destroy()`. Filters locally and supports keyboard selection |
| `createActionRow` | `{ label, description?, actionLabel?, icon?, variant?: 'row' | 'primary', document?, onAction? }`; handle has `element`, `destroy()`. Row layout uses a trailing action; primary layout uses a full-width centered button |
| `createShine` | `{ text, document?, trigger?, duration?, reducedMotion? }`; handle has `element`, `replay()`, `destroy()`. Uses one short, neutral text emphasis on pointer entry, focus or replay. Destruction stops the effect and leaves the readable text |
| `animateContent` | `(element, { duration?, reducedMotion? }?)` returns `{ cancel() }`. A single opacity/translation entrance; cancellation exposes the original styles |

Content-component destruction removes its element and releases its listeners and pending copy feedback. Register these cleanups with the panel's destroy event when mounting inside Vine. Motion defaults to the system preference, accepts explicit boolean overrides, and clamps duration to 150–1200 ms. It has no persistent loop.

`createCodeBlock` and `createSearchList` adapt Beautiful UI's MIT components. The action row and motion helpers are original Vine code. React Bits supplied visual references; its source is not included. See [third-party notices](../THIRD_PARTY_NOTICES.md).

```js
import { createVine, createCodeBlock, createActionRow } from '@vine-ui/core';

const ui = createVine({ title: 'Tools' });
const tab = ui.addTab({ id: 'samples', label: 'Samples', icon: 'folder' });
const code = createCodeBlock({ code: 'print("Ready")', filename: 'sample.luau' });
const action = createActionRow({ label: 'Create item', variant: 'primary', onAction() {
  code.setCode('print("Item created")');
} });
tab.addContent(code.element);
tab.addContent(action.element);
ui.on('destroy', () => { code.destroy(); action.destroy(); });
```

## State and serialization

Change the presentation with `ui.setTheme('light')`, `ui.selectTab(tabId)`, `ui.setMinimized(true)`, and `ui.setSidebarCollapsed(true)`. Pass `false` to reopen or expand. `ui.snapshot()` returns an object with `{ version: 1, theme, selectedTab, values }`. `selectedTab` is `null` until a tab is registered. `values` maps control IDs to scalar values. Preserve the snapshot as JSON if an application needs its own export or storage.

```js
const saved = JSON.stringify(ui.snapshot());
// Re-create the matching tabs and controls before importing saved state.
ui.restore(JSON.parse(saved));
```

Restore validates the snapshot before applying values and applies them silently. Reuse IDs when restoring a prior configuration or map old IDs to the current schema in application code. Unknown IDs and invalid values throw. When automatic browser persistence is enabled, values load as their controls are registered and incompatible saved values fall back to the declared default. Keep secret data out of snapshots and browser storage.

## Troubleshooting

- If your custom panel's ESM imports fail from a `file:` URL, serve the page over HTTP. The generated standalone menu opens directly from disk.
- If your framework hides or moves the panel, check whether a transformed ancestor creates a new positioning context or a stacking context puts the panel behind other content. Attach the UI after the container exists and keep the container mounted until cleanup.
- If a slider rejects a value, check `(value - min) / step` and the permitted range. If a select rejects `1`, check whether the registered option was the string `'1'`.
- If native changes are missing, connect the bridge after registering the controls and inspect the result of `receive(json)`. See the [wire contract](contract.md).
