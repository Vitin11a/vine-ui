use std::error::Error;
use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    window::WindowBuilder,
};
use vine_ui_bridge::{host_receiver_script, parse_renderer_message, Message, Scalar};
use wry::{NewWindowResponse, PermissionResponse, WebViewBuilder};

const OFFLINE_HTML: &str = include_str!("../../offline/index.html");

fn main() -> Result<(), Box<dyn Error>> {
    let event_loop = EventLoopBuilder::<Message>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    let window = WindowBuilder::new()
        .with_title("Vine UI — Rust")
        .with_inner_size(LogicalSize::new(860, 650))
        .build(&event_loop)?;

    let builder = WebViewBuilder::new()
        .with_navigation_handler(|url| url == "about:blank")
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        .with_permission_handler(|_| PermissionResponse::Deny)
        .with_download_started_handler(|_, _| false)
        .with_ipc_handler(
            move |request| match parse_renderer_message(request.body()) {
                Ok(message) => {
                    let _ = proxy.send_event(message);
                }
                Err(error) => eprintln!("Vine bridge: {error}"),
            },
        )
        .with_html(OFFLINE_HTML);

    #[cfg(target_os = "linux")]
    let webview = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        builder.build_gtk(
            window
                .default_vbox()
                .ok_or("missing GTK webview container")?,
        )?
    };
    #[cfg(not(target_os = "linux"))]
    let webview = builder.build(&window)?;

    let status_update = host_receiver_script(&Message::Set {
        id: "status".into(),
        value: Scalar::Text("Applied by Rust".into()),
    })?;

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;
        match event {
            Event::WindowEvent {
                window_id,
                event: WindowEvent::CloseRequested,
                ..
            } if window_id == window.id() => *control_flow = ControlFlow::Exit,
            Event::UserEvent(Message::Click { id }) if id == "window.close" => {
                *control_flow = ControlFlow::Exit;
            }
            Event::UserEvent(Message::Click { id }) if id == "apply" => {
                if let Err(error) = webview.evaluate_script(&status_update) {
                    eprintln!("Vine bridge: could not deliver the status update: {error}");
                }
            }
            Event::UserEvent(Message::Change { id, .. }) => println!("Vine changed {id}"),
            _ => {}
        }
    })
}
