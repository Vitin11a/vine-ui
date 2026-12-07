#include <cstdlib>
#include <iostream>
#include <limits>
#include <string>
#include <string_view>
#include <variant>

#include <nlohmann/json.hpp>
#include <vine_ui/bridge.hpp>

namespace {

void check(bool condition, std::string_view description) {
    if (!condition) {
        std::cerr << description << '\n';
        std::exit(EXIT_FAILURE);
    }
}

} // namespace

int main() {
    using namespace vine_ui;

    const auto change = parse_renderer_message(R"({"v":1.0,"type":"change","id":"A.z_3:-","value":2.5})");
    check(std::get<Change>(std::get<Message>(change)).id == "A.z_3:-", "change id");
    check(std::get<double>(std::get<Change>(std::get<Message>(change)).value) == 2.5, "change value");

    const auto click = parse_renderer_message(R"({"id":"old","id":"apply","type":"click","v":1e0})");
    check(std::get<Click>(std::get<Message>(click)).id == "apply", "click and repeated field");

    const auto valid_theme = parse_message(R"({"v":1,"type":"theme","value":"light"})");
    check(std::get<Theme>(std::get<Message>(valid_theme)) == Theme::light, "light theme");
    check(std::get<Error>(parse_renderer_message(R"({"v":1,"type":"set","id":"x","value":null})")) ==
          Error::invalid_direction, "renderer cannot send host commands");
    check(std::get<Error>(host_receiver_script(Click{"apply"})) == Error::invalid_direction,
          "host cannot send renderer events");

    for (const auto wire : {
             R"({"v":2,"type":"click","id":"apply"})",
             R"({"v":"1","type":"click","id":"apply"})",
             R"({"v":true,"type":"click","id":"apply"})",
             R"({"type":"click","id":"apply"})",
             R"({"v":1,"type":"blur","id":"apply"})",
             R"({"v":1,"type":"click","id":"apply","value":null})",
             R"({"v":1,"type":"set","id":"apply"})",
             R"({"v":1,"type":"set","id":"apply","value":0,"emit":true})",
             R"({"v":1,"type":"theme","value":"Dark"})",
             R"({"v":1,"type":"theme","value":false})",
             R"({"v":1,"type":"theme","value":"dark","id":"x"})",
             R"({"v":1,"type":"click","id":12})",
             R"({"v":1,"type":"click","id":"a\u00f1"})",
             R"({"v":1,"type":"click","id":"a\n"})",
             R"({"v":1,"type":"click","id":""})",
             R"({"v":1,"type":"set","id":"x","value":"\ud800"})",
             R"({"v":1,"type":"set","id":"x","value":"\ud800","value":1})",
             R"({"v":1,"type":"set","id":"x","value":[]})",
             R"({"v":1,"type":"set","id":"x","value":{}})",
             R"({"v":1,"type":"set","id":"x","value":1e9999})",
             R"({"v":1,"type":"set","id":"x","value":1e999,"value":1})",
             R"({"v":1,"type":"set","id":"x","value":-9007199254740992})",
             R"({"v":1,"type":"click","id":"x",})",
             R"({"v":1,"type":"click","id":"x"} [])",
             R"([{"v":1,"type":"set","id":"x","value":1}])",
             "\xEF\xBB\xBF{}", "{\"v\":1,\"type\":\"set\",\"id\":\"x\",\"value\":\"\xff\"}"}) {
        check(std::holds_alternative<Error>(parse_message(wire)), wire);
    }
    std::string null_tail = R"({"v":1,"type":"click","id":"apply"})";
    null_tail.push_back('\0');
    check(std::holds_alternative<Error>(parse_message(null_tail)), "raw NUL rejected");

    check(std::holds_alternative<std::string>(encode_message(Click{std::string(128, 'a')})), "128 byte id");
    check(std::get<Error>(encode_message(Click{std::string(129, 'a')})) == Error::invalid_id,
          "129 byte id");
    for (const double invalid : {std::numeric_limits<double>::quiet_NaN(),
                                 std::numeric_limits<double>::infinity(),
                                 9007199254740992.0}) {
        check(std::get<Error>(encode_message(Set{"x", invalid})) == Error::invalid_value,
              "invalid numeric scalar");
    }
    check(std::holds_alternative<std::string>(encode_message(Set{"x", max_scalar_number})),
          "largest protocol number");
    check(std::get<Error>(encode_message(Set{"x", std::string("\xff")})) == Error::invalid_value,
          "malformed UTF-8 in native input");

    std::string boundary = R"({"v":1,"type":"click","id":"x"})";
    boundary.resize(max_message_bytes, ' ');
    check(std::holds_alternative<Message>(parse_message(boundary)), "valid wire boundary");
    boundary += ' ';
    check(std::get<Error>(parse_message(boundary)) == Error::too_large, "wire beyond boundary");
    std::string unicode;
    for (std::size_t i = 0; i < max_message_bytes / 2; ++i) unicode += u8"é";
    check(std::get<Error>(encode_message(Set{"x", unicode})) == Error::too_large, "UTF-8 byte limit");

    const std::string label = u8"Olá \"quotes\" \\ newline\n</script> 🚀 \u2028\u2029";
    const auto encoded = host_receiver_script(Set{"status", label});
    const auto& script = std::get<std::string>(encoded);
    const std::string_view prefix = "window.vineConnection?.receive(";
    check(script.compare(0, prefix.size(), prefix) == 0 && script.substr(script.size() - 2) == ");",
          "fixed receiver script");
    check(script.find("</script>") == std::string::npos && script.find(u8"\u2028") == std::string::npos,
          "script-safe literal");
    const auto literal = script.substr(prefix.size(), script.size() - prefix.size() - 2);
    const auto wire = nlohmann::json::parse(literal).get<std::string>();
    const auto output = parse_message(wire);
    const auto& update = std::get<Set>(std::get<Message>(output));
    check(update.id == "status" && std::get<std::string>(update.value) == label, "escaped host update");
    check(wire.find("\"emit\"") == std::string::npos, "host update has no echo option");

    const std::string duplicate_prefix = R"({"v":1,"type":"set","id":"x","value":)";
    const std::string duplicate_tail = R"(,"value":1})";
    const auto at_depth = [&](int depth) {
        const auto array_count = static_cast<std::size_t>(depth - 1);
        return duplicate_prefix + std::string(array_count, '[') + '0' +
               std::string(array_count, ']') + duplicate_tail;
    };
    check(std::holds_alternative<Message>(parse_message(at_depth(max_json_depth))), "64 raw containers");
    check(std::get<Error>(parse_message(at_depth(max_json_depth + 1))) == Error::invalid_json,
          "65 raw containers, including discarded values");
    check(std::holds_alternative<Message>(parse_message(duplicate_prefix + "1e100" + duplicate_tail)),
          "finite discarded number can exceed the final scalar bound");
    check(std::holds_alternative<Message>(parse_message(duplicate_prefix + "\"\\\"" +
          std::string(max_json_depth + 1, '[') + "\"" + duplicate_tail)), "quoted brackets are not containers");
}
