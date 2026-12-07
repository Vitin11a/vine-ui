use vine_ui_bridge::{
    encode_message, host_receiver_script, parse_message, parse_renderer_message, Message,
    ProtocolError, Scalar, Theme, MAX_JSON_DEPTH, MAX_MESSAGE_BYTES, MAX_SCALAR_NUMBER,
};

#[test]
fn parses_closed_message_variants() {
    assert_eq!(
        parse_renderer_message(r#"{"v":1.0,"type":"change","id":"A.z_3:-","value":2.5}"#),
        Ok(Message::Change {
            id: "A.z_3:-".into(),
            value: Scalar::Number(2.5)
        })
    );
    assert_eq!(
        parse_renderer_message(r#"{"id":"old","id":"apply","type":"click","v":1e0}"#),
        Ok(Message::Click { id: "apply".into() })
    );
    for value in [Scalar::Null, Scalar::Bool(true), Scalar::Number(-0.5)] {
        let message = Message::Set {
            id: "x".into(),
            value,
        };
        assert_eq!(
            parse_message(encode_message(&message).unwrap()),
            Ok(message)
        );
    }
    assert_eq!(
        parse_message(r#"{"v":1,"type":"theme","value":"light"}"#),
        Ok(Message::Theme(Theme::Light))
    );
}

#[test]
fn rejects_invalid_fields_and_wire_data() {
    for wire in [
        r#"{"v":2,"type":"click","id":"apply"}"#,
        r#"{"v":"1","type":"click","id":"apply"}"#,
        r#"{"v":true,"type":"click","id":"apply"}"#,
        r#"{"type":"click","id":"apply"}"#,
        r#"{"v":1,"type":"blur","id":"apply"}"#,
        r#"{"v":1,"type":"click","id":"apply","value":null}"#,
        r#"{"v":1,"type":"set","id":"apply"}"#,
        r#"{"v":1,"type":"set","id":"apply","value":0,"emit":true}"#,
        r#"{"v":1,"type":"theme","value":"Dark"}"#,
        r#"{"v":1,"type":"theme","value":false}"#,
        r#"{"v":1,"type":"theme","value":"dark","id":"x"}"#,
        r#"{"v":1,"type":"click","id":12}"#,
        r#"{"v":1,"type":"click","id":"a\u00f1"}"#,
        r#"{"v":1,"type":"click","id":"a\n"}"#,
        r#"{"v":1,"type":"click","id":""}"#,
        r#"{"v":1,"type":"set","id":"x","value":"\ud800"}"#,
        r#"{"v":1,"type":"set","id":"x","value":"\ud800","value":1}"#,
        r#"{"v":1,"type":"set","id":"x","value":[]}"#,
        r#"{"v":1,"type":"set","id":"x","value":{}}"#,
        r#"{"v":1,"type":"set","id":"x","value":1e9999}"#,
        r#"{"v":1,"type":"set","id":"x","value":1e999,"value":1}"#,
        r#"{"v":1,"type":"set","id":"x","value":-9007199254740992}"#,
        r#"{"v":1,"type":"click","id":"x",}"#,
        r#"{"v":1,"type":"click","id":"x"} []"#,
        r#"[{"v":1,"type":"set","id":"x","value":1}]"#,
        "\u{feff}{}",
    ] {
        assert!(parse_message(wire).is_err(), "accepted {wire}");
    }
    assert_eq!(
        parse_message(b"{\"v\":1,\"type\":\"set\",\"id\":\"x\",\"value\":\"\xff\"}"),
        Err(ProtocolError::InvalidJson)
    );
}

#[test]
fn bounds_the_raw_json_depth_before_duplicate_resolution() {
    let duplicate_value =
        |value: &str| format!(r#"{{"v":1,"type":"set","id":"x","value":{value},"value":1}}"#);
    let at_depth = |depth: usize| {
        let arrays = depth - 1;
        duplicate_value(&format!("{}0{}", "[".repeat(arrays), "]".repeat(arrays)))
    };
    assert!(parse_message(at_depth(MAX_JSON_DEPTH)).is_ok());
    assert_eq!(
        parse_message(at_depth(MAX_JSON_DEPTH + 1)),
        Err(ProtocolError::InvalidJson)
    );
    assert!(parse_message(duplicate_value("1e100")).is_ok());
    let brackets = serde_json::to_string(&format!("\"{}", "[".repeat(MAX_JSON_DEPTH + 1))).unwrap();
    assert!(parse_message(duplicate_value(&brackets)).is_ok());
}

#[test]
fn bounds_size_ids_and_numbers() {
    let mut boundary = String::from(r#"{"v":1,"type":"click","id":"x"}"#);
    boundary.push_str(&" ".repeat(MAX_MESSAGE_BYTES - boundary.len()));
    assert!(parse_message(&boundary).is_ok());
    boundary.push(' ');
    assert_eq!(parse_message(&boundary), Err(ProtocolError::TooLarge));
    assert_eq!(
        encode_message(&Message::Set {
            id: "x".into(),
            value: Scalar::Text("é".repeat(MAX_MESSAGE_BYTES / 2))
        }),
        Err(ProtocolError::TooLarge)
    );
    assert!(encode_message(&Message::Click {
        id: "a".repeat(128)
    })
    .is_ok());
    assert_eq!(
        encode_message(&Message::Click {
            id: "a".repeat(129)
        }),
        Err(ProtocolError::InvalidId)
    );
    for number in [
        f64::NAN,
        f64::INFINITY,
        f64::NEG_INFINITY,
        MAX_SCALAR_NUMBER + 1.0,
    ] {
        assert_eq!(
            encode_message(&Message::Set {
                id: "x".into(),
                value: Scalar::Number(number)
            }),
            Err(ProtocolError::InvalidValue)
        );
    }
    let limit = Message::Set {
        id: "x".into(),
        value: Scalar::Number(MAX_SCALAR_NUMBER),
    };
    assert_eq!(parse_message(encode_message(&limit).unwrap()), Ok(limit));
}

#[test]
fn delivers_a_quoted_host_command_without_echo_option() {
    assert_eq!(
        parse_renderer_message(r#"{"v":1,"type":"set","id":"x","value":null}"#),
        Err(ProtocolError::InvalidDirection)
    );
    assert_eq!(
        host_receiver_script(&Message::Click { id: "apply".into() }),
        Err(ProtocolError::InvalidDirection)
    );

    let message = Message::Set {
        id: "status".into(),
        value: Scalar::Text("Olá \"quotes\" \\ newline\n</script> 🚀 \u{2028}\u{2029}".into()),
    };
    let script = host_receiver_script(&message).unwrap();
    assert!(!script.contains("</script>"));
    assert!(!script.contains(['\u{2028}', '\u{2029}']));
    let argument = script
        .strip_prefix("window.vineConnection?.receive(")
        .and_then(|suffix| suffix.strip_suffix(");"))
        .unwrap();
    let wire: String = serde_json::from_str(argument).unwrap();
    assert!(!wire.contains("\"emit\""));
    assert_eq!(parse_message(wire), Ok(message));
}
