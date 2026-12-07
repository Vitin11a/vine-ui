# Roblox integration

[Home](../README.md) · [Web API](web.md) · [Desktop hosts](native.md)

Vine UI for Roblox is a client-side ModuleScript. It creates a `ScreenGui` under `PlayerGui` and uses Roblox controls, fonts, layout, and tween APIs. The panel shares the Web renderer's arrangement and controls. Its glyphs, fonts, and effects follow Roblox's rendering capabilities. [Roblox PlayerGui reference](https://create.roblox.com/docs/reference/engine/classes/PlayerGui)

## Run the example with Rojo

Install Roblox Studio, the Rojo 7 command-line tool, and the matching Studio plugin. Open an empty place and run the following from this repository. [Rojo installation](https://rojo.space/docs/v7/getting-started/installation/)

```sh
rojo serve examples/roblox/default.project.json
```

Connect to the local session from the Rojo plugin and enter **Play** in Studio. The [Rojo project](../examples/roblox/default.project.json) adds `ReplicatedStorage.VineUI` and a [demo LocalScript](../examples/roblox/VineDemo.client.luau) at `StarterPlayer.StarterPlayerScripts.VineDemo`. To create a place file you can open directly in Studio, run `rojo build examples/roblox/default.project.json --output VineDemo.rbxlx`.

## Add the ModuleScript manually

Create a `ModuleScript` called `VineUI` inside `ReplicatedStorage` and paste the contents of [VineUI.luau](../adapters/luau/VineUI.luau). Add a `LocalScript` inside `StarterPlayerScripts` and paste the example below. Enter **Play** so `Players.LocalPlayer` and its `PlayerGui` are available.

```lua
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local VineUI = require(ReplicatedStorage:WaitForChild("VineUI"))

local ui = VineUI.CreateWindow({
    id = "tools",
    title = "My Tools",
    theme = "dark",
    reducedMotion = "system",
})

local tab = ui:AddTab({ id = "general", label = "General", icon = "settings" })
local group = tab:AddGroup({ id = "preferences", label = "Preferences" })

group:AddToggle({ id = "enabled", label = "Enabled", value = false })
group:AddSlider({ id = "speed", label = "Speed", min = 0, max = 10, step = 1, value = 5 })
group:AddSelect({
    id = "mode", label = "Mode",
    options = {
        { value = "automatic", label = "Automatic" },
        { value = "manual", label = "Manual" },
    },
})
group:AddInput({ id = "name", label = "Name", placeholder = "Type a name" })
group:AddLabel({ id = "status", label = "Status", value = "Ready" })
group:AddButton({
    id = "apply", label = "Apply",
    onClick = function()
        ui:SetValue("status", if ui:GetValue("enabled") then "Applied" else "Disabled")
    end,
})

script.Destroying:Connect(function()
    ui:Destroy()
end)
```

## Options and behavior

- `CreateWindow({ parent?, id?, title?, brand?, logoImage?, theme?, tokens?, width?, height?, displayOrder?, reducedMotion? })` mounts one panel. By default it uses the local player's `PlayerGui`. Give each mounted window a distinct `id`.
- `brand` is the wordmark text. `logoImage` accepts an optional `rbxassetid://` image URI. Use an asset available to your experience. The default mark is a native V.
- `theme` is `'dark'` or `'light'`. Override colors with `tokens = { dark = { accent = Color3.fromRGB(180, 228, 210) } }`. Recognized tokens are `panel`, `rail`, `surface`, `hover`, `text`, `muted`, `line`, `accent`, `switchOff`, `switchOn`, `thumbOff`, and `thumbOn`.
- `reducedMotion = 'system'` follows the Roblox motion preference. Set `true` to reduce motion explicitly or `false` to enable motion explicitly. Closing the panel cancels active tweens.
- `AddTab({ id, label, icon? })` and `AddGroup({ id, label })` organize the controls. Known icon names include `settings`, `sliders`, and `info`. Other names use the tab label's first glyph. IDs contain 1–128 characters from `[A-Za-z0-9_.:-]`. Tab IDs are scoped to the window, group IDs to the tab, and control IDs to the window.
- Toggles use booleans, sliders use finite numbers, and selects, inputs, and labels use strings. Each select requires a nonempty list of distinct string values. Sliders normalize interior values to the nearest step and accept both range endpoints. Buttons store no value. Labels update programmatically.

Use `window:OnChange(listener)` and `window:OnClick(listener)` for window-wide events. Pass `onChange` to an editable control or `onClick` to a button to handle its event locally. Event callbacks execute synchronously and must return without yielding. An event emitted during a callback is delivered after the current event finishes. `window:SetValue(id, value)` is silent. Pass `{ emit = true }` to notify listeners when the normalized value changes. `window:GetValue(id)` reads the stored value and raises an error for unknown IDs or buttons.

`window:Snapshot()` returns a version 1 table with `theme`, optional `selectedTab`, and `values`. Recreate the relevant tabs and controls before calling `window:Restore(snapshot)`. Restore validates matching values before applying them silently and ignores stale IDs. Use Roblox's JSON encoding for exports if needed, and implement any permanent application storage separately.

`window:SelectTab(id)`, `window:SetTheme(theme)`, `window:SetMinimized(boolean)`, and `window:SetSidebarCollapsed(boolean)` update the panel. Unsubscribe by calling the function returned from `OnChange` or `OnClick`. Call `window:Destroy()` when a window is no longer needed to free connections, animations, and instances.

## Troubleshooting

- If a window never appears, verify that the caller is a `LocalScript`, the place is running in Play mode, and `ReplicatedStorage` contains `VineUI`.
- If a custom logo is blank, verify that the experience can load the Roblox image asset and that `logoImage` uses `rbxassetid://` followed by the numeric ID.
- If a value assignment fails, check the control ID and value type. Use the Roblox Output window to see validation messages.
