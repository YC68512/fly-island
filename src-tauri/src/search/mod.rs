//! The search panel: a small always-on-top window that opens below the island, plus the optional
//! global shortcut and the Start Menu app launcher. It owns no index and runs no background task.

mod apps;
mod hotkey;

use tauri::{
    AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, Position, Size, WebviewWindow,
    WebviewWindowBuilder,
};

use crate::clipboard_history::parse_shortcut_binding;

pub use apps::SearchApp;

/// Mirrors SEARCH_WINDOW_OPENED_EVENT in src/features/search/api.ts.
const SEARCH_WINDOW_OPENED_EVENT: &str = "search-window-opened";
const WINDOW_LABEL: &str = "search";
const MAIN_WINDOW_LABEL: &str = "main";
const WINDOW_WIDTH: f64 = 540.0;
const WINDOW_HEIGHT: f64 = 420.0;
/// Logical distance from the top of the island's stage window to just below its collapsed bar
/// (stage padding 24 + collapsed height 38 + a small gap).
const SEARCH_TOP_OFFSET: f64 = 72.0;

pub fn init(app: &AppHandle) {
    hotkey::init(app);
}

fn window(app: &AppHandle) -> Result<WebviewWindow, String> {
    if let Some(window) = app.get_webview_window(WINDOW_LABEL) {
        return Ok(window);
    }
    let config = app
        .config()
        .app
        .windows
        .iter()
        .find(|window| window.label == WINDOW_LABEL)
        .ok_or_else(|| "Search window config was not found.".to_string())?
        .clone();
    WebviewWindowBuilder::from_config(app, &config)
        .map_err(|error| error.to_string())?
        .visible(false)
        .build()
        .map_err(|error| error.to_string())
}

fn place(window: &WebviewWindow, app: &AppHandle) -> Result<(), String> {
    let island = app.get_webview_window(MAIN_WINDOW_LABEL);
    let monitor = island
        .as_ref()
        .and_then(|window| window.current_monitor().ok().flatten())
        .or(window.primary_monitor().map_err(|error| error.to_string())?)
        .ok_or_else(|| "No monitor is available for search.".to_string())?;
    let scale = monitor.scale_factor();
    let work = monitor.work_area();
    let logical_height = ((work.size.height as f64 / scale) - SEARCH_TOP_OFFSET - 24.0)
        .clamp(220.0, WINDOW_HEIGHT);
    window
        .set_size(Size::Logical(LogicalSize::new(WINDOW_WIDTH, logical_height)))
        .map_err(|error| error.to_string())?;
    let width = (WINDOW_WIDTH * scale).round() as i32;
    let height = (logical_height * scale).round() as i32;
    let island_bounds = island
        .as_ref()
        .and_then(|window| window.outer_position().ok().zip(window.outer_size().ok()));
    let center_x = island_bounds
        .map(|(position, size)| position.x + size.width as i32 / 2)
        .unwrap_or(work.position.x + work.size.width as i32 / 2);
    let anchor_y = island_bounds
        .map(|(position, _)| position.y)
        .unwrap_or(work.position.y);
    let min_x = work.position.x;
    let max_x = (work.position.x + work.size.width as i32 - width).max(min_x);
    let x = (center_x - width / 2).clamp(min_x, max_x);
    let min_y = work.position.y;
    let max_y = (work.position.y + work.size.height as i32 - height).max(min_y);
    let y = (anchor_y + (SEARCH_TOP_OFFSET * scale).round() as i32).clamp(min_y, max_y);
    window
        .set_position(Position::Physical(PhysicalPosition::new(x, y)))
        .map_err(|error| error.to_string())?;
    Ok(())
}

/// Shows the search window below the island, or hides it when it is already visible.
pub(super) fn toggle(app: &AppHandle) -> Result<(), String> {
    let window = window(app)?;
    if window.is_visible().map_err(|error| error.to_string())? {
        let _ = crate::win32::webview_memory::set_low(&window, true);
        return window.hide().map_err(|error| error.to_string());
    }
    place(&window, app)?;
    if let Ok(hwnd) = window.hwnd() {
        let _ = crate::win32::window::disable_show_animation(hwnd);
    }
    let _ = crate::win32::webview_memory::set_low(&window, false);
    window.show().map_err(|error| error.to_string())?;
    crate::system::window_focus::focus_window(&window)?;
    let _ = app.emit(SEARCH_WINDOW_OPENED_EVENT, ());
    Ok(())
}

fn hide(app: &AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(WINDOW_LABEL) {
        let _ = crate::win32::webview_memory::set_low(&window, true);
        window.hide().map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn open_search_window(app: AppHandle) -> Result<(), String> {
    toggle(&app)
}

#[tauri::command]
pub fn hide_search_window(app: AppHandle) -> Result<(), String> {
    hide(&app)
}

/// An empty string unregisters the shortcut; anything else must be a valid global shortcut.
#[tauri::command]
pub fn set_search_shortcut(shortcut: String) -> Result<String, String> {
    let shortcut = shortcut.trim();
    if shortcut.is_empty() {
        hotkey::change(None)?;
        return Ok(String::new());
    }
    let binding = parse_shortcut_binding(shortcut)
        .ok_or_else(|| "快捷键无效：至少需要一个修饰键，且不能使用 Alt+Tab、Win+L 等系统快捷键。".to_string())?;
    hotkey::change(Some(binding))
}

#[tauri::command]
pub fn list_start_menu_apps() -> Vec<SearchApp> {
    apps::list()
}

#[tauri::command]
pub fn open_start_menu_app(id: String) -> Result<(), String> {
    apps::open(&id)
}

#[tauri::command]
pub fn copy_search_text(text: String) -> Result<(), String> {
    crate::clipboard_history::copy_transient_text(&text)
}

macro_rules! tauri_commands {
    ($next:ident [$($done:tt)*] $($rest:tt)*) => {
        $next!([$($done)*
            crate::search::open_search_window,
            crate::search::hide_search_window,
            crate::search::set_search_shortcut,
            crate::search::list_start_menu_apps,
            crate::search::open_start_menu_app,
            crate::search::copy_search_text,
        ] $($rest)*)
    };
}
pub(crate) use tauri_commands;
