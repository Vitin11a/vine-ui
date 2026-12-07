//! Vine UI's bounded UTF-8 JSON protocol for native WebView hosts.

use serde_json::{json, Value};
use std::fmt;

pub const MAX_MESSAGE_BYTES: usize = 65_536;
pub const MAX_JSON_DEPTH: usize = 64;
pub const MAX_SCALAR_NUMBER: f64 = 9_007_199_254_740_991.0;

#[derive(Clone, Debug, PartialEq)]
pub enum Scalar {
    Null,
    Bool(bool),
    Number(f64),
    Text(String),
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Theme {
    Dark,
    Light,
}

#[derive(Clone, Debug, PartialEq)]
pub enum Message {
    Change { id: String, value: Scalar },
    Click { id: String },
    Set { id: String, value: Scalar },
    Theme(Theme),
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ProtocolError {
    TooLarge,
    InvalidJson,
    InvalidEnvelope,
    InvalidVersion,
    InvalidType,
    InvalidId,
    InvalidValue,
    InvalidDirection,
}

impl fmt::Display for ProtocolError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::TooLarge => "message exceeds 65,536 UTF-8 bytes",
            Self::InvalidJson => "invalid UTF-8 JSON",
            Self::InvalidEnvelope => "unexpected envelope fields",
            Self::InvalidVersion => "version must be the number 1",
            Self::InvalidType => "unknown message type",
            Self::InvalidId => "invalid control id",
            Self::InvalidValue => "invalid message value",
            Self::InvalidDirection => "message type is invalid for this bridge direction",
        })
    }
}

impl std::error::Error for ProtocolError {}

fn check_size(bytes: usize) -> Result<(), ProtocolError> {
    if bytes > MAX_MESSAGE_BYTES {
        return Err(ProtocolError::TooLarge);
    }
    Ok(())
}

fn validate_id(id: &str) -> Result<(), ProtocolError> {
    if !(1..=128).contains(&id.len())
        || !id
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'.' | b':' | b'-'))
    {
        return Err(ProtocolError::InvalidId);
    }
    Ok(())
}

fn validate_json_depth(bytes: &[u8]) -> Result<(), ProtocolError> {
    let mut depth = 0;
    let mut in_string = false;
    let mut escaped = false;
    for &byte in bytes {
        if in_string {
            if escaped {
                escaped = false;
            } else if byte == b'\\' {
                escaped = true;
            } else if byte == b'"' {
                in_string = false;
            }
            continue;
        }
        match byte {
            b'"' => in_string = true,
            b'[' | b'{' => {
                depth += 1;
                if depth > MAX_JSON_DEPTH {
                    return Err(ProtocolError::InvalidJson);
                }
            }
            b']' | b'}' if depth > 0 => depth -= 1,
            b']' | b'}' => return Err(ProtocolError::InvalidJson),
            _ => {}
        }
    }
    Ok(())
}

fn decode_scalar(value: Value) -> Result<Scalar, ProtocolError> {
    match value {
        Value::Null => Ok(Scalar::Null),
        Value::Bool(value) => Ok(Scalar::Bool(value)),
        Value::String(value) => Ok(Scalar::Text(value)),
        Value::Number(value) => value
            .as_f64()
            .filter(|value| value.abs() <= MAX_SCALAR_NUMBER)
            .map(Scalar::Number)
            .ok_or(ProtocolError::InvalidValue),
        _ => Err(ProtocolError::InvalidValue),
    }
}

fn encode_scalar(value: &Scalar) -> Result<Value, ProtocolError> {
    match value {
        Scalar::Null => Ok(Value::Null),
        Scalar::Bool(value) => Ok(Value::Bool(*value)),
        Scalar::Text(value) => {
            check_size(value.len())?;
            Ok(Value::String(value.clone()))
        }
        Scalar::Number(value) => {
            if value.abs() <= MAX_SCALAR_NUMBER {
                return serde_json::Number::from_f64(*value)
                    .map(Value::Number)
                    .ok_or(ProtocolError::InvalidValue);
            }
            Err(ProtocolError::InvalidValue)
        }
    }
}

/// Parse and validate one envelope. Call `parse_renderer_message` on native IPC input.
pub fn parse_message(input: impl AsRef<[u8]>) -> Result<Message, ProtocolError> {
    let bytes = input.as_ref();
    check_size(bytes.len())?;
    validate_json_depth(bytes)?;
    let value: Value = serde_json::from_slice(bytes).map_err(|_| ProtocolError::InvalidJson)?;
    let Value::Object(mut fields) = value else {
        return Err(ProtocolError::InvalidEnvelope);
    };

    if fields.remove("v").and_then(|v| v.as_f64()) != Some(1.0) {
        return Err(ProtocolError::InvalidVersion);
    }
    let message_type = fields.remove("type");
    match (message_type.as_ref().and_then(Value::as_str), fields.len()) {
        (Some(kind @ ("change" | "set")), 2) => {
            let id = take_id(fields.remove("id"))?;
            let value = decode_scalar(
                fields
                    .remove("value")
                    .ok_or(ProtocolError::InvalidEnvelope)?,
            )?;
            if kind == "change" {
                Ok(Message::Change { id, value })
            } else {
                Ok(Message::Set { id, value })
            }
        }
        (Some("click"), 1) => Ok(Message::Click {
            id: take_id(fields.remove("id"))?,
        }),
        (Some("theme"), 1) => {
            let theme = fields
                .remove("value")
                .ok_or(ProtocolError::InvalidEnvelope)?;
            match theme.as_str() {
                Some("dark") => Ok(Message::Theme(Theme::Dark)),
                Some("light") => Ok(Message::Theme(Theme::Light)),
                _ => Err(ProtocolError::InvalidValue),
            }
        }
        (Some("change" | "set" | "click" | "theme"), _) => Err(ProtocolError::InvalidEnvelope),
        _ => Err(ProtocolError::InvalidType),
    }
}

fn take_id(value: Option<Value>) -> Result<String, ProtocolError> {
    let Some(Value::String(id)) = value else {
        return Err(ProtocolError::InvalidId);
    };
    validate_id(&id)?;
    Ok(id)
}

/// Accept only messages that the renderer can emit.
pub fn parse_renderer_message(input: impl AsRef<[u8]>) -> Result<Message, ProtocolError> {
    let message = parse_message(input)?;
    match message {
        Message::Change { .. } | Message::Click { .. } => Ok(message),
        Message::Set { .. } | Message::Theme(_) => Err(ProtocolError::InvalidDirection),
    }
}

/// Validate and encode one envelope.
pub fn encode_message(message: &Message) -> Result<String, ProtocolError> {
    let value = match message {
        Message::Change { id, value } | Message::Set { id, value } => {
            validate_id(id)?;
            let kind = if matches!(message, Message::Change { .. }) {
                "change"
            } else {
                "set"
            };
            json!({ "v": 1, "type": kind, "id": id, "value": encode_scalar(value)? })
        }
        Message::Click { id } => {
            validate_id(id)?;
            json!({ "v": 1, "type": "click", "id": id })
        }
        Message::Theme(theme) => json!({ "v": 1, "type": "theme", "value": match theme {
            Theme::Dark => "dark",
            Theme::Light => "light",
        }}),
    };
    let wire = serde_json::to_string(&value).map_err(|_| ProtocolError::InvalidValue)?;
    check_size(wire.len())?;
    Ok(wire)
}

/// Encode a host command as a single call to the offline page's fixed receiver.
/// The wire message is separately serialized as a JavaScript-safe string literal.
pub fn host_receiver_script(message: &Message) -> Result<String, ProtocolError> {
    if !matches!(message, Message::Set { .. } | Message::Theme(_)) {
        return Err(ProtocolError::InvalidDirection);
    }
    let wire = encode_message(message)?;
    let argument = serde_json::to_string(&wire).map_err(|_| ProtocolError::InvalidValue)?;
    let mut script = String::from("window.vineConnection?.receive(");
    for character in argument.chars() {
        match character {
            '<' => script.push_str("\\u003c"),
            '>' => script.push_str("\\u003e"),
            '\u{2028}' => script.push_str("\\u2028"),
            '\u{2029}' => script.push_str("\\u2029"),
            _ => script.push(character),
        }
    }
    script.push_str(");");
    Ok(script)
}
