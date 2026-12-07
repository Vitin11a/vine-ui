# Vine UI Roblox demo

From the repository root, build the demo place with Rojo 7.

```sh
rojo build examples/roblox/default.project.json --output VineDemo.rbxlx
```

Open `VineDemo.rbxlx` in Roblox Studio and start **Play**. The LocalScript opens Vine in the local player's `PlayerGui`. Change the tool settings, press **Apply**, then use **Session** to save and restore a snapshot. The header switches themes. The sidebar footer stacks fold, minimize and close. Tap the floating V to reopen a minimized panel; close destroys the panel.

For live editing, start `rojo serve examples/roblox/default.project.json`, connect with the Rojo Studio plugin in a blank place, and start Play. The project maps the module to `ReplicatedStorage.VineUI` and the example to `StarterPlayer.StarterPlayerScripts.VineDemo`.

See the [Luau adapter](../../adapters/luau/README.md) for the API and manual Studio setup. [Rojo project format](https://rojo.space/docs/v7/project-format/)
