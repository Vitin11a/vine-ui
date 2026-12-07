# Changelog

## 0.2.1

- Made the original Vine.exe mod menu the default quickstart and native WebView page.
- Preserved the original menu markup, renderer, styles, sprites, wordmark and fonts as editable source.
- Added a standalone `mod-menu.html` package asset with isolated simulated preview state and host close integration.
- Kept the reusable component gallery separate at `?view=components`.
- Added source-integrity and pixel-equivalence checks across all five original tabs.

## 0.2.0

- Restricted active-tab shine to the icon and text; removed the background wash.
- Stacked fold, minimize and close in the sidebar footer, with optional `onClose` before cleanup.
- Added reusable `createCodeBlock`, `createSearchList` and row/primary `createActionRow` components.
- Added original `createShine` and `animateContent` helpers with motion preference and cancellation handling.
- Added component examples, declarations and browser/lifecycle checks.
- Updated native host examples so the sidebar close control closes the example window.

## 0.1.1

- Replaced the default thin icons with compact filled Phosphor icons.
- Replaced the selected sidebar stroke with a restrained neutral shine.
- Removed normal field and control outlines, retaining keyboard and forced-color focus cues.
- Removed normal outlines and the sidebar seam from the native Roblox renderer.
- Added a themed select picker that avoids operating-system blue selection and checkmarks.
- Added custom tab content mounting with identity and lifecycle checks.

## 0.1.0

- Added the Web renderer with theme and branding options, tabbed controls, and versioned snapshots.
- Added the v1 JSON bridge, C++ and Rust codecs, and WebView host examples.
- Added a native Roblox GUI module and Rojo sample project.
- Added the standalone offline demo and integration guides in English, with a Portuguese quick start.
