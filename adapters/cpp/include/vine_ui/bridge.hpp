#pragma once

#include <cmath>
#include <cstddef>
#include <string>
#include <string_view>
#include <type_traits>
#include <utility>
#include <variant>

#include <nlohmann/json.hpp>

namespace vine_ui {

inline constexpr std::size_t max_message_bytes = 65'536;
inline constexpr int max_json_depth = 64;
inline constexpr double max_scalar_number = 9'007'199'254'740'991.0;

using Scalar = std::variant<std::nullptr_t, bool, double, std::string>;

struct Change { std::string id; Scalar value; };
struct Click { std::string id; };
struct Set { std::string id; Scalar value; };
enum class Theme { dark, light };
using Message = std::variant<Change, Click, Set, Theme>;

enum class Error {
    too_large,
    invalid_json,
    invalid_envelope,
    invalid_version,
    invalid_type,
    invalid_id,
    invalid_value,
    invalid_direction,
};

constexpr std::string_view describe(Error error) noexcept {
    switch (error) {
        case Error::too_large: return "message exceeds 65,536 UTF-8 bytes";
        case Error::invalid_json: return "invalid UTF-8 JSON";
        case Error::invalid_envelope: return "unexpected envelope fields";
        case Error::invalid_version: return "version must be the number 1";
        case Error::invalid_type: return "unknown message type";
        case Error::invalid_id: return "invalid control id";
        case Error::invalid_value: return "invalid message value";
        case Error::invalid_direction: return "message type is invalid for this bridge direction";
    }
    return "invalid bridge error";
}

template <typename T>
using Result = std::variant<T, Error>;

namespace detail {

using Json = nlohmann::json;

inline bool valid_id(std::string_view id) noexcept {
    if (id.empty() || id.size() > 128) {
        return false;
    }
    for (const char c : id) {
        if (!((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') ||
              (c >= '0' && c <= '9') || c == '_' || c == '.' || c == ':' || c == '-')) {
            return false;
        }
    }
    return true;
}

inline bool valid_number(double value) noexcept {
    return std::isfinite(value) && std::abs(value) <= max_scalar_number;
}

inline Result<Scalar> decode_scalar(Json& value) {
    if (value.is_string()) return Scalar{std::move(value.get_ref<std::string&>())};
    if (value.is_boolean()) return Scalar{value.get<bool>()};
    if (value.is_null()) return Scalar{nullptr};
    if (value.is_number()) {
        const double number = value.get<double>();
        if (valid_number(number)) return Scalar{number};
    }
    return Error::invalid_value;
}

inline Result<Json> encode_scalar(const Scalar& value) {
    return std::visit([](const auto& scalar) -> Result<Json> {
        using T = std::decay_t<decltype(scalar)>;
        if constexpr (std::is_same_v<T, double>) {
            if (!valid_number(scalar)) return Error::invalid_value;
        } else if constexpr (std::is_same_v<T, std::string>) {
            if (scalar.size() > max_message_bytes) return Error::too_large;
        }
        return Json(scalar);
    }, value);
}

struct NestingLimit {};

} // namespace detail

/// Parse and validate one envelope. Use parse_renderer_message for native IPC input.
inline Result<Message> parse_message(std::string_view input) {
    using detail::Json;
    if (input.size() > max_message_bytes) return Error::too_large;
    if (input.substr(0, 3) == "\xef\xbb\xbf" || input.find('\0') != input.npos) {
        return Error::invalid_json;
    }

    Json envelope;
    try {
        envelope = Json::parse(input.begin(), input.end(),
            [](int depth, Json::parse_event_t event, Json&) {
                if (depth >= max_json_depth && (event == Json::parse_event_t::array_start ||
                                                event == Json::parse_event_t::object_start)) {
                    throw detail::NestingLimit{};
                }
                return true;
            }, false);
    } catch (const detail::NestingLimit&) {
        return Error::invalid_json;
    }
    if (envelope.is_discarded()) return Error::invalid_json;
    if (!envelope.is_object()) return Error::invalid_envelope;

    const auto version = envelope.find("v");
    if (version == envelope.end() || !version->is_number() || version->get<double>() != 1.0) {
        return Error::invalid_version;
    }
    const auto type = envelope.find("type");
    if (type == envelope.end() || !type->is_string()) return Error::invalid_type;
    const auto& kind = type->get_ref<const std::string&>();
    const auto value = envelope.find("value");
    if (kind == "theme") {
        if (envelope.size() != 3 || value == envelope.end()) return Error::invalid_envelope;
        if (*value == "dark") return Message{Theme::dark};
        if (*value == "light") return Message{Theme::light};
        return Error::invalid_value;
    }
    if (kind != "click" && kind != "change" && kind != "set") return Error::invalid_type;

    const auto id_field = envelope.find("id");
    const bool is_click = kind == "click";
    if (envelope.size() != (is_click ? 3U : 4U) || (!is_click && value == envelope.end())) {
        return Error::invalid_envelope;
    }
    if (id_field == envelope.end() || !id_field->is_string()) return Error::invalid_id;
    auto& id = id_field->get_ref<std::string&>();
    if (!detail::valid_id(id)) return Error::invalid_id;
    if (is_click) return Message{Click{std::move(id)}};

    auto scalar = detail::decode_scalar(*value);
    if (const auto* error = std::get_if<Error>(&scalar)) return *error;
    auto& decoded = std::get<Scalar>(scalar);
    if (kind == "change") return Message{Change{std::move(id), std::move(decoded)}};
    return Message{Set{std::move(id), std::move(decoded)}};
}

/// Accept only messages that the renderer can emit.
inline Result<Message> parse_renderer_message(std::string_view input) {
    auto result = parse_message(input);
    if (const auto* message = std::get_if<Message>(&result)) {
        if (!std::holds_alternative<Change>(*message) && !std::holds_alternative<Click>(*message)) {
            return Error::invalid_direction;
        }
    }
    return result;
}

/// Validate and encode one envelope.
inline Result<std::string> encode_message(const Message& message) {
    using detail::Json;
    if (message.valueless_by_exception()) return Error::invalid_type;
    auto envelope = std::visit([](const auto& payload) -> Result<Json> {
        using Payload = std::decay_t<decltype(payload)>;
        if constexpr (std::is_same_v<Payload, Theme>) {
            if (payload != Theme::dark && payload != Theme::light) return Error::invalid_value;
            return Json{{"v", 1}, {"type", "theme"}, {"value", payload == Theme::dark ? "dark" : "light"}};
        } else {
            if (!detail::valid_id(payload.id)) return Error::invalid_id;
            if constexpr (std::is_same_v<Payload, Click>) {
                return Json{{"v", 1}, {"type", "click"}, {"id", payload.id}};
            } else {
                if (payload.value.valueless_by_exception()) return Error::invalid_value;
                auto scalar = detail::encode_scalar(payload.value);
                if (const auto* error = std::get_if<Error>(&scalar)) return *error;
                const char* kind = std::is_same_v<Payload, Change> ? "change" : "set";
                return Json{{"v", 1}, {"type", kind}, {"id", payload.id},
                            {"value", std::move(std::get<Json>(scalar))}};
            }
        }
    }, message);
    if (const auto* error = std::get_if<Error>(&envelope)) return *error;

    try {
        auto wire = std::get<Json>(envelope).dump();
        if (wire.size() > max_message_bytes) return Error::too_large;
        return wire;
    } catch (const Json::type_error&) {
        return Error::invalid_value;
    }
}

/// Encode a host command as a single call to the offline page's fixed receiver.
inline Result<std::string> host_receiver_script(const Message& message) {
    if (!std::holds_alternative<Set>(message) && !std::holds_alternative<Theme>(message)) {
        return Error::invalid_direction;
    }
    const auto wire = encode_message(message);
    if (const auto* error = std::get_if<Error>(&wire)) return *error;

    // Serialize the complete wire string as one literal before adding fixed JavaScript.
    const auto argument = detail::Json(std::get<std::string>(wire)).dump(-1, ' ', true);
    std::string script = "window.vineConnection?.receive(";
    for (const char c : argument) {
        if (c == '<') script += "\\u003c";
        else if (c == '>') script += "\\u003e";
        else script += c;
    }
    script += ");";
    return script;
}

} // namespace vine_ui
