# C++ and Rust desktop hosts

[Home](../README.md) · [Web API](web.md) · [Wire contract](contract.md)

The C++ and Rust examples open the same Vine.exe menu as the Web quickstart, with the original layout, styles, fonts and icons. Both embed `examples/offline/index.html` at build time. Build the page from the repository root before configuring or compiling a desktop host.

```sh
npm ci
npm run build
```

Once the window opens, switch among Combat, Misc, ESP, Farm and Config. The preview bridge supplies simulated menu data and actions. The sidebar close button closes the example window through the host. If you edit the menu source, rebuild the HTML and recompile the host. [Editable menu source](../examples/mod-menu)

For your own WebView app, load the standalone `packages/web/dist/mod-menu.html` from the build or copy `node_modules/@vine-ui/core/dist/mod-menu.html` from the installed package. The host window controls OS-level transparency and click-through.

| Platform | C++ host | Rust host |
| --- | --- | --- |
| Windows | C++17 toolchain and Microsoft Edge WebView2 Runtime | Rust 1.92 or newer with a platform linker, plus Microsoft Edge WebView2 Runtime. Prefer the MSVC Rust toolchain |
| macOS | C++17 toolchain with Apple SDK and system WebKit | Rust 1.92 or newer, Apple SDK, and system WebKit |
| Linux | C++17, `pkg-config`, and paired GTK/WebKitGTK development files. GTK 3 with WebKitGTK 4.1 is the upstream recommendation | Rust 1.92 or newer, `pkg-config`, GTK 3 and WebKitGTK development files (`webkit2gtk-4.1`) |

Use a graphical desktop session to run either example. The protocol codecs can run and be tested without a WebView. [webview prerequisites](https://raw.githubusercontent.com/webview/webview/3ab4b5d722438fc8a13e6ca830c5e2372d19a01d/README.md) · [Wry platform considerations](https://docs.rs/wry/0.58.2/wry/#platform-considerations)

## C++ desktop host

Requires CMake 3.16 or newer, a C++17 compiler, and Git for fetching pinned dependencies. The example uses webview/webview 0.12.0. Configure and build from the repository root.

```sh
cmake -S examples/cpp -B build/cpp-demo
cmake --build build/cpp-demo --config Release
```

Run the `vine_ui_cpp_demo` executable from `build/cpp-demo`. With a multi-config generator like Visual Studio, it is in `build/cpp-demo/Release/`. See the [example source](../examples/cpp/main.cpp) for the bound renderer callback.

### Reuse the C++ codec

The header-only target `VineUI::bridge` uses `nlohmann_json` 3.12.0. From a CMake project with the Vine UI checkout available, add its codec and link it.

```cmake
add_subdirectory(path/to/vine-ui/adapters/cpp vine-ui)
target_link_libraries(my_app PRIVATE VineUI::bridge)
```

These commands test and install the codec.

```sh
cmake -S adapters/cpp -B build/cpp -DVINE_UI_BUILD_TESTS=ON
cmake --build build/cpp --config Release
ctest --test-dir build/cpp -C Release --output-on-failure
cmake --install build/cpp --config Release --prefix build/vine-ui-install
```

Add the installed prefix to `CMAKE_PREFIX_PATH` and use `find_package(VineUI CONFIG REQUIRED)` in the consumer. Make the compatible `nlohmann_json` CMake package available to the consumer as well. Include `<vine_ui/bridge.hpp>` to use the codec. The operations return `vine_ui::Result<T>`, a variant containing `T` or `vine_ui::Error`. This example responds to an `apply` control in a custom panel.

```cpp
#include <string>
#include <string_view>
#include <variant>
#include <vine_ui/bridge.hpp>

vine_ui::Result<std::string> status_script(std::string_view json) {
    const auto message = vine_ui::parse_renderer_message(json);
    if (const auto* error = std::get_if<vine_ui::Error>(&message)) return *error;

    const auto* click = std::get_if<vine_ui::Click>(&std::get<vine_ui::Message>(message));
    if (!click || click->id != "apply") return std::string{};

    return vine_ui::host_receiver_script(vine_ui::Set{"status", std::string("Applied")});
}
```

## Rust desktop host

The desktop example uses Wry 0.58.2 and Tao 0.38.0. Enable the `desktop` feature to build it and run the window.

```sh
cargo run --manifest-path examples/rust/Cargo.toml --locked --features desktop
```

See the [example source](../examples/rust/src/main.rs) for Wry IPC and event-loop integration.

On Windows, the MSVC target links the WebView2 loader statically. For the GNU target, use `cargo build` with the same arguments first. GNU requires `dlltool.exe` at build time and the architecture-matched `WebView2Loader.dll` at launch. For a debug x64 build, look for the DLL in Cargo's `webview2-com-sys` build output under `out/x64/` and place it next to the executable.

The Windows GNU build passed. Its GUI executable exited with `0xC0000005` before `main` during verification. The Rust GUI runtime remains unverified. Use the MSVC Rust toolchain for Windows integration. Desktop examples are distributed as source.

### Reuse the Rust codec

Use a path dependency pointing to the adapter directory in your checkout.

```toml
[dependencies]
vine-ui-bridge = { path = "path/to/vine-ui/adapters/rust" }
```

The crate import is `vine_ui_bridge`. The codec requires Rust 1.75 or newer and has no desktop feature dependencies. Run its tests from the repository root.

```sh
cargo test --manifest-path adapters/rust/Cargo.toml --locked
```

```rust
use vine_ui_bridge::{host_receiver_script, parse_renderer_message, Message, ProtocolError, Scalar};

fn status_script(json: &str) -> Result<Option<String>, ProtocolError> {
    match parse_renderer_message(json)? {
        Message::Click { id } if id == "apply" => {
            host_receiver_script(&Message::Set {
                id: "status".into(),
                value: Scalar::Text("Applied".into()),
            }).map(Some)
        }
        _ => Ok(None),
    }
}
```

## Connect your own page

For a panel built with the Web SDK, register controls before connecting. Assign the connection to `window.vineConnection` if using the native adapter's `host_receiver_script` helper. That helper serializes one host update for that receiver and returns script source for the WebView's evaluation API. Use the direct transport API when your host can deliver the JSON string without evaluation.

```js
// ui, connectHost, and sendToNative are provided by the integration.
window.vineConnection = connectHost(ui, { send: sendToNative });
```

Bind `sendToNative` through the platform API, as in the sample hosts. Parse incoming renderer messages with `parse_renderer_message` before dispatch. Map a known control ID to the relevant application operation. To close the integration, disconnect the bridge and destroy the panel or close the WebView.

If configuration cannot find the offline HTML, build the Web assets first. If Linux reports missing WebKit libraries, check that the development package exports the required `pkg-config` name. If the window opens and messages fail, verify that the renderer has mounted, `window.vineConnection` exists, and the control ID matches the loaded page. Windows requires the WebView2 Runtime at execution time even when the executable built successfully.

## Sidebar close control

The standalone menu's preview bridge sends `{ "v": 1, "type": "click", "id": "window.close" }` when you press the sidebar close button. Both example hosts receive the v1 click and close their window. In a custom panel built with the SDK, `onClose` lets you set the host-window behavior. By default, the SDK close button destroys its panel.
