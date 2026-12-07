# Vine UI

[Português (Brasil)](README.pt-BR.md)

Vine UI is a toolkit for floating, tabbed control panels. Build the panel with JavaScript, host the same Web renderer in a C++ or Rust desktop app, or use the native Luau module in Roblox. Each renderer supports toggles, sliders, selects, text inputs, buttons, and labels.

Version 0.2.0 adds reusable code, search and action components, plus original shine and entry-motion helpers. Active selection lights only the icon and text. Fold, minimize and close stack vertically in the sidebar. Fields and select pickers keep their neutral, borderless appearance.

![Vine UI dark theme](docs/assets/preview-dark.png)

## Quick start

Install Node.js 22 or newer and run these commands from a terminal. [Node.js downloads](https://nodejs.org/)

```sh
git clone https://github.com/Vitin11a/vine-ui.git
cd vine-ui
npm install
npm run build
npm run dev
```

After building, you can open `examples/offline/index.html` directly from disk. The standalone file includes the renderer, styles, fonts, and demo code. [Local demo](http://127.0.0.1:5182/)

For a plain browser page, save this HTML as `my-tools.html` in the repository root and open it while `npm run dev` is running. [Sample page](http://127.0.0.1:5182/my-tools.html)

```html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>My Tools</title>
<div id="tools"></div>
<script type="module">
  import { createVine } from './packages/web/dist/index.js';

  const ui = createVine({ target: document.querySelector('#tools'), id: 'tools', title: 'My Tools' });
  const group = ui.addTab({ id: 'general', label: 'General', icon: 'settings' })
    .addGroup({ id: 'preferences', label: 'Preferences' });

  group.addToggle({ id: 'enabled', label: 'Enabled', value: false });
  group.addSlider({ id: 'speed', label: 'Speed', min: 0, max: 10, step: 1, value: 5 });
  group.addSelect({ id: 'mode', label: 'Mode', options: [
    { value: 'automatic', label: 'Automatic' }, { value: 'manual', label: 'Manual' }
  ] });
  group.addInput({ id: 'name', label: 'Name', placeholder: 'Type a name' });
  group.addLabel({ id: 'status', label: 'Status', value: 'Ready' });
  group.addButton({ id: 'apply', label: 'Apply', onClick() {
    ui.setValue('status', ui.getValue('enabled') ? 'Applied' : 'Disabled');
  } });
</script>
```

The classic-script bundle at `packages/web/dist/vine-ui.global.js` exports `VineUI.createVine`. Use it when your page loads regular `<script>` tags. The Web package is named `@vine-ui/core`. Build it from this repository and import a local copy in your project. Version 0.2.0 is distributed through GitHub.

## Content components

The [Web component API](docs/web.md#reusable-content-components) includes code blocks, search lists, action rows and full-width primary buttons. `createShine` and `animateContent` are optional, original Vine effects. The code and search components adapt Beautiful UI under MIT; no React Bits source is redistributed. [Source and license notes](THIRD_PARTY_NOTICES.md).

Open the [component demo](http://127.0.0.1:5182/?view=components) after starting the local server.

![Vine content components on desktop and mobile](docs/assets/preview-components.png)

## Platform guides

| Platform | Guide | Verification |
| --- | --- | --- |
| Web browsers | [Web API and embedding](docs/web.md) | Build and automated Chromium tests |
| C++ desktop | [C++ and Rust hosts](docs/native.md#c-desktop-host) | Native codec tests, Windows build, and WebView2 IPC round trip |
| Rust desktop | [C++ and Rust hosts](docs/native.md#rust-desktop-host) | Native codec tests and Windows GNU/MSVC builds. GUI runtime unverified |
| Roblox | [Luau module and Rojo](docs/luau.md) | Luau compile and type checks, Rojo build, and lifecycle checks with mock Roblox APIs. Roblox Studio runtime unverified |

See the [wire contract](docs/contract.md) for WebView messages, [release notes](CHANGELOG.md) for changes, and [contributing](CONTRIBUTING.md) for development and validation. The code uses the [MIT license](LICENSE). Keep the [third-party notices](THIRD_PARTY_NOTICES.md) with distributed assets.
