#include <cstddef>
#include <iostream>
#include <memory>
#include <string>
#include <string_view>
#include <variant>

#include <nlohmann/json.hpp>
#include <vine_ui/bridge.hpp>
#include <webview/webview.h>

namespace {

const unsigned char offline_html[] = {
#include "offline_bytes.inc"
};

vine_ui::Result<vine_ui::Message> parse_binding_arguments(const char* request) {
    using Json = nlohmann::json;
    // A serialized JS string argument can expand one source byte to six escape bytes.
    constexpr auto max_argument_bytes = 6 * vine_ui::max_message_bytes + 4;
    std::size_t length = 0;
    while (length <= max_argument_bytes && request[length] != '\0') ++length;
    if (length > max_argument_bytes) return vine_ui::Error::too_large;

    const std::string_view arguments(request, length);
    if (arguments.size() < 4 || arguments.substr(0, 2) != "[\"" ||
        arguments.substr(arguments.size() - 2) != "\"]") {
        return vine_ui::Error::invalid_envelope;
    }
    // Parse just the JSON string literal. Arrays, objects and extra arguments fail here.
    const auto input = Json::parse(arguments.begin() + 1, arguments.end() - 1, nullptr, false);
    if (!input.is_string()) return vine_ui::Error::invalid_json;
    return vine_ui::parse_renderer_message(input.get_ref<const std::string&>());
}

void receive_renderer_message(const char* call_id, const char* request, void* context) {
    const auto webview = static_cast<webview_t>(context);
    const auto parsed = parse_binding_arguments(request);
    if (const auto* error = std::get_if<vine_ui::Error>(&parsed)) {
        std::cerr << "Vine bridge: " << vine_ui::describe(*error) << '\n';
        webview_return(webview, call_id, 0, R"({"ok":false})");
        return;
    }

    const auto& message = std::get<vine_ui::Message>(parsed);
    if (const auto* click = std::get_if<vine_ui::Click>(&message); click && click->id == "window.close") {
        webview_return(webview, call_id, 0, R"({"ok":true})");
        webview_terminate(webview);
        return;
    }
    if (const auto* change = std::get_if<vine_ui::Change>(&message)) {
        std::cout << "Vine changed " << change->id << '\n';
    }
    if (const auto* click = std::get_if<vine_ui::Click>(&message); click && click->id == "apply") {
        const auto script = vine_ui::host_receiver_script(
            vine_ui::Set{"status", std::string("Applied by C++")});
        const auto* source = std::get_if<std::string>(&script);
        if (!source || webview_eval(webview, source->c_str()) != WEBVIEW_ERROR_OK) {
            std::cerr << "Vine bridge: could not deliver the status update\n";
            webview_return(webview, call_id, 0, R"({"ok":false})");
            return;
        }
    }
    webview_return(webview, call_id, 0, R"({"ok":true})");
}

} // namespace

int main() {
    const std::unique_ptr<void, decltype(&webview_destroy)> view(webview_create(0, nullptr),
                                                                &webview_destroy);
    if (!view) {
        std::cerr << "Vine demo: could not create the system webview\n";
        return 1;
    }
    const auto webview = view.get();
    if (webview_set_title(webview, "Vine UI — C++") != WEBVIEW_ERROR_OK ||
        webview_set_size(webview, 860, 650, WEBVIEW_HINT_NONE) != WEBVIEW_ERROR_OK ||
        webview_bind(webview, "vineNative", receive_renderer_message, webview) != WEBVIEW_ERROR_OK ||
        webview_set_html(webview, reinterpret_cast<const char*>(offline_html)) != WEBVIEW_ERROR_OK ||
        webview_run(webview) != WEBVIEW_ERROR_OK) {
        std::cerr << "Vine demo: the webview operation failed\n";
        return 1;
    }
    return 0;
}
