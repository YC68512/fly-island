//! Optional global shortcuts for user-defined quick actions. Each registered action gets one
//! `RegisterHotKey` id; pressing it sends the action id to the island window.

use std::{
    sync::{mpsc, Mutex, OnceLock},
    thread,
    time::{Duration, Instant},
};

use serde::Deserialize;
use tauri::{AppHandle, Emitter};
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

/// Mirrors QUICK_ACTION_SHORTCUT_EVENT in src/features/quick-actions/api.ts.
const QUICK_ACTION_SHORTCUT_EVENT: &str = "quick-action-shortcut";
const HOTKEY_ID_BASE: i32 = 0x4660;
const CHANGE_HOTKEY_MESSAGE: u32 = WM_APP + 0x56;

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QuickActionShortcut {
    id: String,
    shortcut: String,
}

type Pending = (Vec<QuickActionShortcut>, mpsc::Sender<Result<(), String>>);

static APP: OnceLock<AppHandle> = OnceLock::new();
static HOTKEY_WINDOW: Mutex<Option<isize>> = Mutex::new(None);
static ACTIVE: Mutex<Vec<(String, ShortcutBinding)>> = Mutex::new(Vec::new());
static PENDING: Mutex<Option<Pending>> = Mutex::new(None);

pub fn init(app: &AppHandle) {
    if APP.set(app.clone()).is_ok() {
        thread::spawn(|| {
            if let Err(error) = run_hotkey_loop() {
                eprintln!("failed to initialize quick action shortcuts: {error}");
            }
        });
    }
}

fn change(items: Vec<QuickActionShortcut>) -> Result<(), String> {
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
        let mut pending = PENDING.lock().map_err(|error| error.to_string())?;
        if pending.is_some() {
            return Err("The shortcuts are being updated.".to_string());
        }
        *pending = Some((items, sender));
    }
    if let Err(error) = message_window::post_message(HWND(hwnd as *mut _), CHANGE_HOTKEY_MESSAGE) {
        *PENDING.lock().map_err(|error| error.to_string())? = None;
        return Err(format!("Could not update the shortcuts: {error}"));
    }
    receiver
        .recv_timeout(Duration::from_secs(2))
        .map_err(|error| format!("Shortcut update timed out: {error}"))?
}

fn run_hotkey_loop() -> Result<(), String> {
    let class_name = "Fly IslandQuickActionHotkey";
    let instance = message_window::module_instance().map_err(|error| error.to_string())?;
    if message_window::register_class::<QuickActionHotkeyWindow>(instance, class_name).is_err() {
        return Err("Could not register the quick action shortcut window.".to_string());
    }
    let hwnd = message_window::create_message_only_window(instance, class_name, "Fly Island Quick Action Hotkey")
        .map_err(|error| error.to_string())?;
    *HOTKEY_WINDOW.lock().map_err(|error| error.to_string())? = Some(hwnd.0 as isize);
    message_window::run_message_loop();
    let count = ACTIVE.lock().map(|items| items.len()).unwrap_or(0);
    for index in 0..count {
        let _ = win32::hotkey::unregister(hwnd, HOTKEY_ID_BASE + index as i32);
    }
    Ok(())
}

fn register_binding(hwnd: HWND, id: i32, binding: &ShortcutBinding) -> Result<(), String> {
    win32::hotkey::register(hwnd, id, binding.modifiers, binding.key_code)
        .map_err(|_| format!("{} 已被占用或无法注册。", binding.label))
}

fn apply_binding_change(hwnd: HWND) {
    let pending = PENDING.lock().ok().and_then(|mut value| value.take());
    let Some((items, sender)) = pending else {
        return;
    };
    let previous = ACTIVE.lock().map(|mut value| std::mem::take(&mut *value)).unwrap_or_default();
    for index in 0..previous.len() {
        let _ = win32::hotkey::unregister(hwnd, HOTKEY_ID_BASE + index as i32);
    }
    let mut next: Vec<(String, ShortcutBinding)> = Vec::new();
    let mut error: Option<String> = None;
    for item in items {
        let shortcut = item.shortcut.trim();
        if shortcut.is_empty() {
            continue;
        }
        let Some(binding) = crate::clipboard_history::parse_shortcut_binding(shortcut) else {
            error = Some("快捷键无效：至少需要一个修饰键，且不能使用 Alt+Tab、Win+L 等系统快捷键。".to_string());
            break;
        };
        let id = HOTKEY_ID_BASE + next.len() as i32;
        if let Err(failure) = register_binding(hwnd, id, &binding) {
            error = Some(failure);
            break;
        }
        next.push((item.id, binding));
    }
    if let Some(failure) = error {
        for index in 0..next.len() {
            let _ = win32::hotkey::unregister(hwnd, HOTKEY_ID_BASE + index as i32);
        }
        let mut restored = Vec::new();
        for (index, (id, binding)) in previous.into_iter().enumerate() {
            if register_binding(hwnd, HOTKEY_ID_BASE + index as i32, &binding).is_ok() {
                restored.push((id, binding));
            }
        }
        if let Ok(mut active) = ACTIVE.lock() {
            *active = restored;
        }
        let _ = sender.send(Err(failure));
        return;
    }
    if let Ok(mut active) = ACTIVE.lock() {
        *active = next;
    }
    let _ = sender.send(Ok(()));
}

struct QuickActionHotkeyWindow;

impl WindowMessages for QuickActionHotkeyWindow {
    fn handle(hwnd: HWND, message: u32, wparam: WPARAM, _: LPARAM) -> Option<LRESULT> {
        if message == WM_HOTKEY && wparam.0 >= HOTKEY_ID_BASE as usize {
            let index = (wparam.0 - HOTKEY_ID_BASE as usize) as i32;
            let action_id = ACTIVE.lock().ok().and_then(|items| items.get(index as usize).map(|(id, _)| id.clone()));
            if let (Some(action_id), Some(app)) = (action_id, APP.get()) {
                let _ = app.emit_to(crate::island::WINDOW_LABEL, QUICK_ACTION_SHORTCUT_EVENT, action_id);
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

#[tauri::command]
pub async fn set_quick_action_shortcuts(items: Vec<QuickActionShortcut>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || change(items))
        .await
        .map_err(|error| format!("Could not update quick action shortcuts: {error}"))?
}

macro_rules! tauri_commands {
    ($next:ident [$($done:tt)*] $($rest:tt)*) => {
        $next!([$($done)*
            crate::quick_action_hotkey::set_quick_action_shortcuts,
        ] $($rest)*)
    };
}
pub(crate) use tauri_commands;
