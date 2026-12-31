//! Start menu shortcuts for the search launcher. Read-only enumeration, no indexing.

use std::{
    fs,
    path::Path,
};

use serde::Serialize;

/// A shortcut the search window may launch. `id` is the full `.lnk` path and is validated against
/// a fresh enumeration before anything is opened.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchApp {
    pub id: String,
    pub name: String,
}

const MAX_DEPTH: u8 = 5;
const MAX_APPS: usize = 500;

/// User and common Start Menu shortcuts, sorted by name. One pass per call; no cache, no watcher.
pub(super) fn list() -> Vec<SearchApp> {
    let mut apps = Vec::new();
    for folder in crate::win32::known_folder::programs() {
        collect(&folder, MAX_DEPTH, &mut apps);
    }
    apps.sort_by(|left, right| {
        left.name
            .to_lowercase()
            .cmp(&right.name.to_lowercase())
            .then_with(|| left.id.cmp(&right.id))
    });
    apps.dedup_by(|left, right| left.id.eq_ignore_ascii_case(&right.id));
    apps.truncate(MAX_APPS);
    apps
}

fn collect(folder: &Path, depth: u8, apps: &mut Vec<SearchApp>) {
    let Ok(entries) = fs::read_dir(folder) else {
        return;
    };
    for entry in entries.flatten() {
        let Ok(kind) = entry.file_type() else {
            continue;
        };
        let path = entry.path();
        if kind.is_dir() && depth > 0 {
            collect(&path, depth - 1, apps);
        } else if kind.is_file() && path.extension().is_some_and(|ext| ext.eq_ignore_ascii_case("lnk")) {
            let Some(name) = path.file_stem().and_then(|stem| stem.to_str()) else {
                continue;
            };
            let name = name.trim();
            if name.is_empty() {
                continue;
            }
            apps.push(SearchApp { id: path.to_string_lossy().into_owned(), name: name.to_owned() });
        }
    }
}

/// Launches a shortcut only when a fresh enumeration still contains that exact `.lnk` path.
pub(super) fn open(app_id: &str) -> Result<(), String> {
    let known = list().into_iter().any(|app| app.id.eq_ignore_ascii_case(app_id));
    if !known {
        return Err("The shortcut is no longer in the Start Menu.".to_string());
    }
    if crate::win32::shell_open::open_file_without_ui(app_id) {
        Ok(())
    } else {
        Err("Could not open the Start Menu shortcut.".to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_folder(name: &str) -> PathBuf {
        let stamp = SystemTime::now().duration_since(UNIX_EPOCH).map(|time| time.as_nanos()).unwrap_or(0);
        let folder = std::env::temp_dir().join(format!("fly-island-search-{name}-{stamp}"));
        let _ = fs::create_dir_all(&folder);
        folder
    }

    #[test]
    fn shortcuts_are_collected_recursively_and_other_files_are_ignored() {
        let root = temp_folder("collect");
        let nested = root.join("Tools");
        let _ = fs::create_dir_all(&nested);
        let _ = fs::write(root.join("Zed.lnk"), b"");
        let _ = fs::write(nested.join("Alpha.lnk"), b"");
        let _ = fs::write(nested.join("readme.txt"), b"");
        let mut apps = Vec::new();
        collect(&root, 2, &mut apps);
        let names: Vec<_> = apps.iter().map(|app| app.name.as_str()).collect();
        assert_eq!(names.len(), 2);
        assert!(names.contains(&"Zed"));
        assert!(names.contains(&"Alpha"));
        assert!(apps.iter().all(|app| app.id.ends_with(".lnk")));
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn the_depth_limit_stops_recursion() {
        let root = temp_folder("depth");
        let nested = root.join("One").join("Two");
        let _ = fs::create_dir_all(&nested);
        let _ = fs::write(nested.join("Deep.lnk"), b"");
        let mut apps = Vec::new();
        collect(&root, 0, &mut apps);
        assert!(apps.is_empty());
        collect(&root, 2, &mut apps);
        assert_eq!(apps.len(), 1);
        let _ = fs::remove_dir_all(&root);
    }
}
