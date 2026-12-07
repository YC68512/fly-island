//! DuMate (百度搭子) desktop sessions, read from its local agent store without writing to it.
//!
//! The desktop app keeps an OpenCode-shaped SQLite store at
//! `%APPDATA%\qianfan-desktop-app\qianfan_desk_xdg\<install>\data\opencode\opencode.db`: `session`
//! holds one row per conversation, `message` its turns and `part` the streaming pieces of a turn
//! (`reasoning`, `tool`, `step-start`, `step-finish`). The newest turn and its parts tell one that
//! is still working from one that has answered or failed. Nothing here writes to the store or
//! installs hooks, so approvals stay in DuMate itself, the same arrangement as WorkBuddy.

use std::{collections::HashMap, env, fs, path::PathBuf};

use rusqlite::{params, Connection};
use serde_json::Value;

use super::{
    markers::AGENT_RUNNING_STALE_AFTER_MS,
    session_host::SessionHost,
    sessions::{session_phase, AgentSessionSummary, TurnState},
    sqlite_read,
    title::{folder_title, shorten},
    window_focus::{self, SessionHints},
};

/// The app data folder, the per-install folder and the store inside it. A reinstall gets a new
/// install id, so every folder is read and the newest copy of a session wins.
const APP_FOLDER: &str = "qianfan-desktop-app";
const INSTALLS_FOLDER: &str = "qianfan_desk_xdg";
/// The desktop program, as `window_focus::app_name` spells it.
const DESKTOP_APP: &str = "dumate";
const HOST_NAME: &str = "DuMate";
const HOST_EXE: &str = "dumate.exe";
/// Newest conversations looked at per scan.
const MAX_SESSIONS: i64 = 12;
/// Newest turns of a conversation read: enough to find the newest prompt and how the turn ended.
const MAX_MESSAGES: i64 = 40;
/// Newest parts of the newest turn read: enough to see a running tool, an error or `step-finish`.
const MAX_PARTS: i64 = 80;

fn store_in(root: PathBuf) -> PathBuf {
    root.join("data").join("opencode").join("opencode.db")
}

/// `DUMATE_HOME`, then every install folder under `%APPDATA%\qianfan-desktop-app\qianfan_desk_xdg`.
fn databases() -> Vec<PathBuf> {
    let mut paths = Vec::new();
    if let Some(root) = env::var_os("DUMATE_HOME").map(PathBuf::from) {
        paths.push(store_in(root));
    }
    let installs = env::var_os("APPDATA").map(PathBuf::from).map(|app| fs::read_dir(app.join(APP_FOLDER).join(INSTALLS_FOLDER)));
    paths.extend(installs.into_iter().flatten().flatten().filter_map(|entry| {
        let entry = entry.ok()?;
        entry.file_type().ok()?.is_dir().then(|| store_in(entry.path()))
    }));
    let mut paths: Vec<_> = paths.into_iter().filter_map(|path| path.canonicalize().ok()).collect();
    paths.sort_unstable();
    paths.dedup();
    paths
}

struct Row {
    id: String,
    title: Option<String>,
    cwd: Option<String>,
    updated_at: i64,
}

/// Root conversations only: a subagent's conversation is part of its parent's turn.
const QUERY: &str = "SELECT id, title, directory, time_updated FROM session \
     WHERE parent_id IS NULL AND time_deleted IS NULL AND time_archived IS NULL AND time_updated >= ?1 \
     ORDER BY time_updated DESC LIMIT ?2";

fn rows(db: &Connection, since: i64) -> Vec<Row> {
    db.prepare(QUERY).and_then(|mut statement| {
        statement.query_map(params![since, MAX_SESSIONS], |row| Ok(Row {
            id: row.get(0)?,
            title: row.get::<_, Option<String>>(1)?.filter(|title| !title.trim().is_empty()),
            cwd: row.get::<_, Option<String>>(2)?.filter(|cwd| !cwd.is_empty()),
            updated_at: row.get::<_, Option<i64>>(3)?.unwrap_or(0),
        })).map(|rows| rows.flatten().collect())
    }).unwrap_or_default()
}

/// One turn of a conversation. `model` is the model it called, from the turn's own record.
struct Message {
    id: String,
    role: String,
    model: Option<String>,
    at: i64,
}

const MESSAGES: &str = "SELECT id, data, time_created FROM message \
     WHERE session_id = ?1 AND time_deleted IS NULL ORDER BY time_created DESC LIMIT ?2";

fn messages(db: &Connection, session_id: &str) -> Vec<Message> {
    db.prepare(MESSAGES).and_then(|mut statement| {
        statement.query_map(params![session_id, MAX_MESSAGES], |row| {
            let data: String = row.get(1)?;
            let parsed: Value = serde_json::from_str(&data).unwrap_or(Value::Null);
            Ok(Message {
                id: row.get(0)?,
                role: parsed["role"].as_str().unwrap_or_default().to_string(),
                model: parsed["modelID"].as_str().filter(|model| !model.is_empty()).map(str::to_string),
                at: row.get::<_, Option<i64>>(2)?.unwrap_or(0),
            })
        }).map(|rows| rows.flatten().collect())
    }).unwrap_or_default()
}

const PARTS: &str = "SELECT data FROM part \
     WHERE message_id = ?1 AND time_deleted IS NULL ORDER BY time_created DESC LIMIT ?2";

/// A turn's parts, newest first. Records of another shape are skipped rather than reported.
fn parts(db: &Connection, message_id: &str) -> Vec<Value> {
    db.prepare(PARTS).and_then(|mut statement| {
        statement.query_map(params![message_id, MAX_PARTS], |row| {
            let data: String = row.get(0)?;
            Ok(serde_json::from_str::<Value>(&data).unwrap_or(Value::Null))
        }).map(|rows| rows.flatten().filter(|part| !part.is_null()).collect())
    }).unwrap_or_default()
}

/// How the newest turn stands, from its parts (newest first).
///
/// A prompt with no reply yet is still the user's turn to wait on a model. A `step-finish` ends
/// the turn; anything else after it (text, reasoning, a tool) means the model is still writing.
/// The newest tool call that failed decides a failure, so a retry that succeeded reads as done.
/// A tool that waits for the user would be `TurnState::AwaitingUser`; the store does not say which
/// ones do, so DuMate sessions never report "waiting" yet.
fn turn_state(role: &str, parts: &[Value]) -> TurnState {
    if role == "user" {
        return TurnState::Working;
    }
    let newest_tool = parts.iter().find(|part| part["type"].as_str() == Some("tool"));
    if newest_tool.is_some_and(|part| part.pointer("/state/status").and_then(Value::as_str) == Some("error")) {
        return TurnState::Failed;
    }
    match parts.first().and_then(|part| part["type"].as_str()) {
        Some("step-finish") => TurnState::Done,
        Some(_) => TurnState::Working,
        None => TurnState::Unknown,
    }
}

/// The newest text a turn wrote, shortened for the card under the session's title.
fn reply_text(parts: &[Value]) -> Option<String> {
    parts.iter()
        .filter(|part| part["type"].as_str() == Some("text"))
        .filter_map(|part| part["text"].as_str())
        .map(str::trim)
        .find(|text| !text.is_empty())
        .and_then(|text| shorten(text, 200))
}

fn summary(db: &Connection, row: Row, now: i64) -> AgentSessionSummary {
    let messages = messages(db, &row.id);
    let newest = messages.first();
    let prompt = messages.iter().find(|message| message.role == "user");
    let newest_parts = newest.map(|message| parts(db, &message.id)).unwrap_or_default();
    let prompt_text = prompt.and_then(|message| reply_text(&parts(db, &message.id)).and_then(|text| shorten(&text, 80)));
    let state = newest.map_or(TurnState::Unknown, |message| turn_state(&message.role, &newest_parts));
    let updated_at = row.updated_at.max(newest.map_or(0, |message| message.at));
    let phase = session_phase(state, now.saturating_sub(updated_at), AGENT_RUNNING_STALE_AFTER_MS);
    AgentSessionSummary {
        title: row.title.or_else(|| prompt_text.clone()).or_else(|| row.cwd.as_deref().and_then(folder_title)),
        last_prompt: prompt_text,
        last_message: if newest.is_some_and(|message| message.role == "assistant") { reply_text(&newest_parts) } else { None },
        turn_started_at: prompt.map(|message| message.at),
        owner_prompt_at: prompt.map(|message| message.at),
        host: Some(SessionHost { name: HOST_NAME.to_string(), exe: Some(HOST_EXE.to_string()), kind: "app" }),
        model: newest.and_then(|message| message.model.clone()),
        cwd: row.cwd,
        phase,
        updated_at,
        ..AgentSessionSummary::blank("dumate", row.id)
    }
}

pub(super) fn list_sessions(now: i64, window_ms: i64) -> Vec<AgentSessionSummary> {
    list_from_databases(&databases(), now, window_ms)
}

fn list_from_databases(paths: &[PathBuf], now: i64, window_ms: i64) -> Vec<AgentSessionSummary> {
    let mut sessions: HashMap<String, AgentSessionSummary> = HashMap::new();
    for db in paths.iter().filter_map(|path| sqlite_read::open(path)) {
        for row in rows(&db, now.saturating_sub(window_ms)) {
            let session = summary(&db, row, now);
            if sessions.get(&session.session_id).is_none_or(|previous| previous.updated_at < session.updated_at) {
                sessions.insert(session.session_id.clone(), session);
            }
        }
    }
    let mut sessions: Vec<_> = sessions.into_values().collect();
    sessions.sort_unstable_by(|left, right| right.updated_at.cmp(&left.updated_at).then_with(|| left.session_id.cmp(&right.session_id)));
    sessions
}

/// Brings the DuMate window forward. The app does not say which conversation its window shows,
/// and its store keeps no window handle, so the frontmost window of the program is the best match.
pub(super) fn focus_desktop() -> bool {
    window_focus::focus_session_window(&SessionHints::default(), &[], Some(DESKTOP_APP)).is_some()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn store() -> Connection {
        let db = Connection::open_in_memory().unwrap();
        db.execute_batch(
            "CREATE TABLE session (id TEXT, parent_id TEXT, title TEXT, directory TEXT, time_archived INTEGER, time_deleted INTEGER, time_updated INTEGER);
             CREATE TABLE message (id TEXT, session_id TEXT, data TEXT, time_created INTEGER, time_deleted INTEGER);
             CREATE TABLE part (id TEXT, message_id TEXT, session_id TEXT, data TEXT, time_created INTEGER, time_deleted INTEGER);",
        ).unwrap();
        db
    }

    fn add_session(db: &Connection, parent: Option<&str>, title: Option<&str>, updated: i64) {
        db.execute(
            "INSERT INTO session (id, parent_id, title, directory, time_archived, time_deleted, time_updated) \
             VALUES ('s1', ?1, ?2, 'D:\\work\\app', NULL, NULL, ?3)",
            params![parent, title, updated],
        ).unwrap();
    }

    fn add_message(db: &Connection, id: &str, role: &str, model: Option<&str>, at: i64) {
        let data = serde_json::json!({ "role": role, "modelID": model }).to_string();
        db.execute(
            "INSERT INTO message (id, session_id, data, time_created, time_deleted) VALUES (?1, 's1', ?2, ?3, NULL)",
            params![id, data, at],
        ).unwrap();
    }

    fn add_part(db: &Connection, message: &str, data: &str, at: i64) {
        db.execute(
            "INSERT INTO part (id, message_id, session_id, data, time_created, time_deleted) VALUES (?1, ?2, 's1', ?3, ?4, NULL)",
            params![format!("p{at}"), message, data, at],
        ).unwrap();
    }

    fn only(db: &Connection, now: i64) -> AgentSessionSummary {
        let found = list_from_databases_rows(db, now);
        assert_eq!(found.len(), 1, "one root session expected");
        found.into_iter().next().unwrap()
    }

    /// `list_from_databases` opens files; the tests hold an in-memory store instead.
    fn list_from_databases_rows(db: &Connection, now: i64) -> Vec<AgentSessionSummary> {
        rows(db, now - 7_200_000).into_iter().map(|row| summary(db, row, now)).collect()
    }

    #[test]
    fn a_prompt_without_a_reply_is_running() {
        let db = store();
        add_session(&db, None, Some("移植解析器"), 3_000);
        add_message(&db, "m1", "user", None, 3_000);
        let session = only(&db, 4_000);
        assert_eq!(session.phase, "running");
        assert_eq!(session.provider, "dumate");
        assert_eq!(session.title.as_deref(), Some("移植解析器"));
        assert_eq!(session.model.as_deref(), None);
        assert_eq!(session.turn_started_at, Some(3_000));
    }

    #[test]
    fn a_finished_step_is_completed_and_shows_the_reply() {
        let db = store();
        add_session(&db, None, None, 3_100);
        add_message(&db, "m1", "user", None, 2_000);
        add_message(&db, "m2", "assistant", Some("glm-5"), 3_000);
        add_part(&db, "m1", "{\"type\":\"text\",\"text\":\"把构建修好\"}", 2_100);
        add_part(&db, "m2", "{\"type\":\"text\",\"text\":\"  已经改好了。 \"}", 2_500);
        add_part(&db, "m2", "{\"type\":\"step-finish\"}", 3_100);
        let session = only(&db, 4_000);
        assert_eq!(session.phase, "completed");
        assert_eq!(session.last_message.as_deref(), Some("已经改好了。"));
        assert_eq!(session.last_prompt.as_deref(), Some("把构建修好"));
        assert_eq!(session.model.as_deref(), Some("glm-5"));
        assert_eq!(session.title.as_deref(), Some("把构建修好"));
    }

    #[test]
    fn a_failed_tool_call_is_failed() {
        let db = store();
        add_session(&db, None, Some("构建"), 3_000);
        add_message(&db, "m1", "assistant", Some("glm-5"), 3_000);
        add_part(&db, "m1", "{\"type\":\"step-start\"}", 2_900);
        add_part(&db, "m1", "{\"type\":\"tool\",\"tool\":\"bash\",\"state\":{\"status\":\"error\"}}", 3_000);
        let session = only(&db, 4_000);
        assert_eq!(session.phase, "failed");
    }

    #[test]
    fn a_retry_that_succeeded_is_not_failed() {
        let db = store();
        add_session(&db, None, Some("构建"), 3_200);
        add_message(&db, "m1", "assistant", Some("glm-5"), 3_200);
        add_part(&db, "m1", "{\"type\":\"tool\",\"tool\":\"bash\",\"state\":{\"status\":\"error\"}}", 3_000);
        add_part(&db, "m1", "{\"type\":\"tool\",\"tool\":\"bash\",\"state\":{\"status\":\"completed\"}}", 3_100);
        add_part(&db, "m1", "{\"type\":\"step-finish\"}", 3_200);
        assert_eq!(only(&db, 4_000).phase, "completed");
    }

    #[test]
    fn a_silent_running_turn_goes_stale() {
        let db = store();
        add_session(&db, None, None, 1_000);
        add_message(&db, "m1", "user", None, 1_000);
        let late = 1_000 + AGENT_RUNNING_STALE_AFTER_MS + 1;
        assert_eq!(only(&db, late).phase, "stale");
    }

    #[test]
    fn subagent_sessions_and_archived_ones_stay_out() {
        let db = store();
        add_session(&db, None, Some("父会话"), 3_000);
        add_message(&db, "m1", "user", None, 3_000);
        db.execute(
            "INSERT INTO session (id, parent_id, title, directory, time_archived, time_deleted, time_updated) \
             VALUES ('child', 's1', '子会话', NULL, NULL, NULL, 4000), ('old', NULL, '归档', NULL, 5000, NULL, 5000), ('gone', NULL, '删掉', NULL, NULL, 6000, 6000)",
            [],
        ).unwrap();
        let found = list_from_databases_rows(&db, 4_000);
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].session_id, "s1");
    }

    #[test]
    fn an_empty_or_foreign_store_is_skipped() {
        let db = Connection::open_in_memory().unwrap();
        assert!(rows(&db, 0).is_empty());
        assert!(messages(&db, "missing").is_empty());
        assert!(parts(&db, "missing").is_empty());
        assert_eq!(list_from_databases(&[], 0, 7_200_000).len(), 0);
    }
}