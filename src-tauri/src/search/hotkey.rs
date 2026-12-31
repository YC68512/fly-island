//! The optional global shortcut that opens the search window. No shortcut is registered until
//! the user records one; an empty shortcut unregisters it again.

use std::{
    sync::{mpsc, Mutex, OnceLock},
    thread,
    time::{Duration, Instant},
};

use tauri::AppHandle;
use windows::Win32::{
    Foundation::{HWND, LPARAM, LRESULT, WPARAM},
    UI::WindowsAndMessaging::{WM_APP, WM_HOTKEY},
};

use crate::{
    clipboard_history::ShortcutBinding,
    win32::{
        self,
        message_window::{self, WindowMessages},
    },
};

const HOTKEY_ID: i32 = 0x4653;
const CHANGE_HOTKEY_MESSAGE: u32 = WM_APP + 0x54;

type PendingBinding = (Option<ShortcutBinding>, mpsc::Sender<Result<String, String>>);

static APP: OnceLock<AppHandle> = OnceLock::new();
static HOTKEY_WINDOW: Mutex<Option<isize>> = Mutex::new(None);
static ACTIVE_BINDING: Mutex<Option<ShortcutBinding>> = Mutex::new(None);
static PENDING_BINDING: Mutex<Option<PendingBinding>> = Mutex::new(None);

pub(super) fn init(app: &AppHandle) {
    if APP.set(app.clone()).is_ok() {
        thread::spawn(|| {
            if let Err(error) = run_hotkey_loop() {
                eprintln!("failed to initialize search shortcut: {error}");
            }
        });
    }
}

/// Hands `binding` (None to unregister) to the hotkey thread and waits for its answer.
pub(super) fn change(binding: Option<ShortcutBinding>) -> Result<String, String> {
    let started = Instant::now();
    let hwnd = loop {
        if let Some(hwnd) = *HOTKEY_WINDOW.lock().map_err(|error| error.to_string())? {
            break hwnd;
        }
        if started.elapsed() >= Duration::from_secs(2) {
            return Err("The shortcut service is not ready yet.".to_string());
        }
        thread::sleep(Duration::from_millis(25));
    };
    let (sender, receiver) = mpsc::channel();
    {
        let mut pending = PENDING_BINDING.lock().map_err(|error| error.to_string())?;
        if pending.is_some() {
            return Err("The shortcut is being updated.".to_string());
        }
        *pending = Some((binding, sender));
    }
    if let Err(error) = message_window::post_message(HWND(hwnd as *mut _), CHANGE_HOTKEY_MESSAGE) {
        *PENDING_BINDING.lock().map_err(|error| error.to_string())? = None;
        return Err(format!("Could not update the shortcut: {error}"));
    }
    receiver
        .recv_timeout(Duration::from_secs(2))
        .map_err(|error| format!("Shortcut update timed out: {error}"))?
}

fn run_hotkey_loop() -> Result<(), String> {
    let class_name = "Fly IslandSearchHotkey";
    let instance = message_window::module_instance().map_err(|error| error.to_string())?;
    if message_window::register_class::<SearchHotkeyWindow>(instance, class_name).is_err() {
        return Err("Could not register the search shortcut window.".to_string());
    }
    let hwnd = message_window::create_message_only_window(instance, class_name, "Fly Island Search Hotkey")
        .map_err(|error| error.to_string())?;
    *HOTKEY_WINDOW.lock().map_err(|error| error.to_string())? = Some(hwnd.0 as isize);
    message_window::run_message_loop();
    let _ = win32::hotkey::unregister(hwnd, HOTKEY_ID);
    Ok(())
}

fn register_binding(hwnd: HWND, binding: &ShortcutBinding) -> Result<String, String> {
    win32::hotkey::register(hwnd, HOTKEY_ID, binding.modifiers, binding.key_code)
        .map_err(|_| format!("{} is already in use or cannot be registered.", binding.label))?;
    Ok(binding.label.clone())
}

fn apply_binding_change(hwnd: HWND) {
    let pending = PENDING_BINDING.lock().ok().and_then(|mut value| value.take());
    let Some((binding, sender)) = pending else {
        return;
    };
    let previous = ACTIVE_BINDING.lock().ok().and_then(|mut value| value.take());
    if previous.is_some() {
        let _ = win32::hotkey::unregister(hwnd, HOTKEY_ID);
    }
    let Some(binding) = binding else {
        let _ = sender.send(Ok(String::new()));
        return;
    };
    let result = register_binding(hwnd, &binding);
    if let Ok(mut active) = ACTIVE_BINDING.lock() {
        *active = if result.is_ok() {
            Some(binding)
        } else {
            previous.and_then(|old| register_binding(hwnd, &old).ok().map(|_| old))
        };
    }
    let _ = sender.send(result);
}

struct SearchHotkeyWindow;

impl WindowMessages for SearchHotkeyWindow {
    fn handle(hwnd: HWND, message: u32, wparam: WPARAM, _: LPARAM) -> Option<LRESULT> {
        if message == WM_HOTKEY && wparam.0 == HOTKEY_ID as usize {
            if let Some(app) = APP.get() {
                let _ = super::toggle(app);
            }
            return Some(LRESULT(0));
        }
        if message == CHANGE_HOTKEY_MESSAGE {
            apply_binding_change(hwnd);
            return Some(LRESULT(0));
        }
        None
    }
}
