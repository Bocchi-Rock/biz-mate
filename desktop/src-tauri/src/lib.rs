use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    Manager,
};

fn navigate_route(app: &tauri::AppHandle, route: &str) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
        let script = format!("window.location.hash = '{route}';");
        let _ = window.eval(&script);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let open_item =
                MenuItem::with_id(app, "open", "Open Dashboard", true, None::<&str>)?;
            let capture_item =
                MenuItem::with_id(app, "capture", "Quick AI Capture", true, None::<&str>)?;
            let quit_item =
                MenuItem::with_id(app, "quit", "Quit BizMate AI", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &capture_item, &quit_item])?;

            let mut tray = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("BizMate AI")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => navigate_route(app, "#/dashboard"),
                    "capture" => navigate_route(app, "#/capture"),
                    "quit" => app.exit(0),
                    _ => {}
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray = tray.icon(icon);
            }

            tray.build(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running BizMate AI desktop application");
}
