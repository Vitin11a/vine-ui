# Vine UI

[Português (Brasil)](README.pt-BR.md)

Vine UI 0.2.1 opens with the original Vine.exe menu, including its Combat, Misc, ESP, Farm and Config tabs. The Web quickstart and the C++ and Rust examples use the original layout, styles, fonts and icons. The menu runs on mock data and actions for the preview.

![Original Vine.exe menu in the Web quickstart](docs/assets/preview-dark.png)

## Quick start

Install Node.js 22 or newer and run these commands from a terminal. [Node.js downloads](https://nodejs.org/)

```sh
git clone https://github.com/Vitin11a/vine-ui.git
cd vine-ui
npm ci
npm run build
npm run dev
```

Open the Vine.exe menu in your browser. After the build, you can also open `examples/offline/index.html` directly from disk with its scripts, styles and fonts bundled. [Local quickstart](http://127.0.0.1:5182/)

To start your own app with the complete menu, copy `packages/web/dist/mod-menu.html` from the build or `node_modules/@vine-ui/core/dist/mod-menu.html` from the installed package. Open it as a standalone page or load it in your WebView. For changes, edit the menu's HTML, styles, application script or preview bridge and run `npm run build` again. [Editable menu source](examples/mod-menu) · [Web integration](docs/web.md)

## Component gallery

Use the `createVine` SDK and its content components to build custom panels. The gallery demonstrates code blocks, search lists, action rows and full-width primary buttons. `createShine` and `animateContent` are optional, original Vine effects. The code and search components adapt Beautiful UI under MIT. React Bits served as a visual reference. [Web component API](docs/web.md#reusable-content-components) · [Source and license notes](THIRD_PARTY_NOTICES.md)

Start the local server to view the gallery. [Component gallery](http://127.0.0.1:5182/examples/gallery/index.html?view=components)

![Vine content components on desktop and mobile](docs/assets/preview-components.png)

## Platform guides

| Platform | Guide | Verification |
| --- | --- | --- |
| Web browsers | [Menu integration and Web API](docs/web.md) | Build and automated Chromium tests |
| C++ desktop | [C++ and Rust hosts](docs/native.md#c-desktop-host) | Native codec tests, Windows build, and WebView2 IPC round trip |
| Rust desktop | [C++ and Rust hosts](docs/native.md#rust-desktop-host) | Native codec tests and Windows GNU/MSVC builds. GUI runtime unverified |
| Roblox | [Luau module and Rojo](docs/luau.md) | Luau compile and type checks, Rojo build, and lifecycle checks with mock Roblox APIs. Roblox Studio runtime unverified |

See the [wire contract](docs/contract.md) for WebView messages, [release notes](CHANGELOG.md) for changes, and [contributing](CONTRIBUTING.md) for development and validation. The code uses the [MIT license](LICENSE). Keep the [third-party notices](THIRD_PARTY_NOTICES.md) with distributed assets.
