# Vine UI for Roblox

`VineUI.luau` is a strict Luau ModuleScript for Roblox client scripts. Each window owns a `ScreenGui` under `PlayerGui` and uses native Roblox controls, fonts and tweens.

## Setup

The [Rojo demo](../../examples/roblox/README.md) builds a playable Studio place. To add Vine to an existing place manually, create a ModuleScript named `VineUI` in `ReplicatedStorage` and paste in the contents of [`VineUI.luau`](VineUI.luau). In a LocalScript under `StarterPlayerScripts`, require it and create a window. Play in Studio to run the LocalScript.

```luau
local VineUI = require(game:GetService("ReplicatedStorage").VineUI)
local window = VineUI.CreateWindow({ id = "tools", title = "Tools" })
local tab = window:AddTab({ id = "settings", label = "Settings", icon = "settings" })
local group = tab:AddGroup({ id = "general", label = "General" })

group:AddToggle({
    id = "enabled",
    label = "Enabled",
    description = "Enable the tool in the current session",
    value = false,
    onChange = function(enabled)
        print("Enabled", enabled)
    end,
})

window:SetValue("enabled", true)
local snapshot = window:Snapshot()
window:SetValue("enabled", false, { emit = true })
window:Restore(snapshot)
```

## Window options

All options are optional. The default size is 514 × 340 pixels and the panel starts centered with a dark palette. Width and height fit within Roblox's core UI safe area. Drag the open panel by its header. On mouse-enabled clients, drag its bottom-right corner to resize. The sidebar footer contains the fold, minimize, and close controls. A minimized window appears as a movable reopen bubble. Closing disposes of the window with `Destroy()`.

| Option | Value |
| --- | --- |
| `id` | Window identifier used in the GUI's Explorer name. Default `vine`. |
| `title`, `brand` | Header title and animated brand text. Both default to `Vine`. `brand` supports up to 24 Unicode code points. |
| `logoImage` | Optional `rbxassetid://<digits>` URI for your uploaded image. |
| `theme` | `dark` or `light`. |
| `tokens` | Optional `{ dark = {...}, light = {...} }` maps of `Color3` overrides. |
| `onClose` | Optional callback that runs before the sidebar close button disposes of the window. A direct `Destroy()` call skips the callback. |
| `width`, `height` | Positive initial pixel dimensions up to 10,000. The viewport governs the actual size. |
| `displayOrder` | `ScreenGui.DisplayOrder` integer, default `20`. Use distinct orders if overlapping windows need a consistent stacking order. |
| `parent` | Explicit `PlayerGui`. Defaults to the local player's `PlayerGui`. |
| `reducedMotion` | `true` disables the wordmark animation, `false` enables it, and `"system"` follows Roblox's Reduce Motion preference. Default `"system"`. |

The theme tokens are `panel`, `rail`, `surface`, `hover`, `text`, `muted`, `line`, `accent`, `switchOff`, `switchOn`, `thumbOff`, and `thumbOn`. Use `Color3.fromRGB` to customize individual colors.

## Controls

All controls have an `id`, `label`, and optional `description`. Controls share one ID namespace per window. Tab IDs are unique within a window and group IDs within a tab. IDs use 1–128 ASCII letters, digits, dots, underscores, colons, or hyphens. Tabs accept an optional `icon` key such as `settings`, `sliders`, `tool`, `info`, `overview`, `star`, or `layers`. Other keys use the first character of the tab label.

| Group method | Options and value |
| --- | --- |
| `AddToggle(options)` | Boolean `value`, default `false`. Optional `onChange(value)`. |
| `AddSlider(options)` | Defaults `min = 0`, `max = 100`, `step = 1`, and `value = min`. Optional `onChange(value)`. Bounds and values are finite numbers with absolute value at most 9,007,199,254,740,991. Values snap to the nearest step from `min`, with both endpoints reachable. |
| `AddSelect(options)` | Ordered `options` array of 1–256 `{ value = string, label = string }` entries with distinct values. Default `value` is the first option. Optional `onChange(value)`. |
| `AddInput(options)` | Text `value`, default `""`, and optional `placeholder`. `onChange(value)` runs when the field commits on Enter or blur. |
| `AddButton(options)` | Optional `onClick()` runs on activation. The button reserves its ID. |
| `AddLabel(options)` | Read-only text in the UI. `SetValue` can update the string. Default `""`. |

## Window API

| Method | Result |
| --- | --- |
| `AddTab({ id, label, icon? })` | Creates a tab and returns a `Tab` with `AddGroup({ id, label })`. The first tab becomes active. |
| `SelectTab(id)` | Activates the registered tab. Tab scroll positions are individual. |
| `GetValue(id)` | Returns the committed value of a toggle, slider, select, input, or label. |
| `SetValue(id, value, { emit = true }?)` | Immediately validates and sets the value. The default is silent. With `emit = true`, a changed value runs its callback and emits a change event. |
| `OnChange(listener)` | Subscribes to `{ type = "change", id, value }`. Returns an unsubscribe function. |
| `OnClick(listener)` | Subscribes to `{ type = "click", id }`. Returns an unsubscribe function. |
| `SetTheme(theme)` | Applies `dark` or `light` using that palette's token overrides. |
| `SetSidebarCollapsed(collapsed)` | Changes the sidebar to icon-only or expanded. Very narrow windows use icon-only layout automatically. |
| `SetMinimized(minimized)` | Hides the panel or reopens it at the bubble's position, clamped to the viewport. |
| `Snapshot()` | Returns a detached `{ version = 1, theme, selectedTab, values }` table. Values are committed scalars. |
| `Restore(snapshot)` | Validates known values before changing the window and applies them silently. Unknown IDs from older snapshots are skipped. |
| `Destroy()` | Removes the GUI and releases input connections, temporary menus, and animations. Safe to call repeatedly. Other calls on that window or its builders raise an error after disposal. |

Validation errors raise a Luau error. Use `pcall` when restoring snapshots from outside your code. Save and store the snapshot table yourself if your application needs persistence across sessions. The snapshot has no geometry or transient UI state.

Callbacks run synchronously after the committed state changes. If a callback emits another event, listeners receive it after delivery of the current event. Return without yielding. Vine isolates callback errors and cancels a suspended callback. Use your own application lifecycle to manage any asynchronous work you start from a callback.

## Native rendering and logo

Roblox renders the panel through `ScreenGui` using Builder Sans, Roboto Mono, and native glyphs for the tab icons. The selected tab brightens its label and icon with faint emphasis along their edges. Text fields use a lighter or darker fill when focused, and buttons retain Roblox's gamepad selection cue. Roblox GUI primitives render these effects and the staggered wordmark motion. CSS, inline SVG, and browser shaders require the web adapter. [Roblox ScreenGui](https://create.roblox.com/docs/reference/engine/classes/ScreenGui), [Font options](https://create.roblox.com/docs/reference/engine/enums/Font)

The stock mark is a styled `V` in both the header and the reopen bubble. To render the exact Vine mark, upload the provided artwork as a transparent image through Roblox Studio and pass its image asset ID as `logoImage`. The image must be available to the experience. The V stays visible while it loads and remains the fallback if Roblox cannot load it. The wordmark animation cancels when the panel minimizes, the viewport runs out of room, Reduce Motion is enabled, or the window is destroyed. [Roblox ImageLabel](https://create.roblox.com/docs/reference/engine/classes/ImageLabel), [Roblox accessibility settings](https://create.roblox.com/docs/production/publishing/accessibility)

## Português rápido

No Roblox Studio, coloque `VineUI.luau` em um `ModuleScript` chamado `VineUI` dentro de `ReplicatedStorage`. Crie um `LocalScript` em `StarterPlayerScripts`, importe o módulo com `require` e chame `CreateWindow`. Abra **Play** para testar. O [exemplo completo](../../examples/roblox/README.md) inclui um projeto Rojo e controles prontos para experimentar.
