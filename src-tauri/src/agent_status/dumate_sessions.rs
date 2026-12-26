//! DuMate (百度搭子) desktop sessions, read from its local agent store without writing to it.
//!
//! The desktop app keeps an OpenCode-shaped SQLite store at
//! `%APPDATA%\qianfan-desktop-app\qianfan_desk_xdg\<install>\data\opencode\opencode.db`: `session`
//! holds one row per conversation, `message` its turns and `part` the streaming pieces of a turn
//! (`reasoning`, `tool`, `step-start`, `step-finish`). The newest turn and its parts tell one that
//! is still working from one that has answered or failed; `todo` holds the session's task list.
//! Nothing here writes to the store or installs hooks, so approvals stay in DuMate itself, the
//! same arrangement as WorkBuddy.

use std::{
    collections::HashMap,
    env, fs,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{Duration, Instant},
};

use rusqlite::{params, Connection, ErrorCode};
use serde_json::Value;

use super::{
    markers::AGENT_RUNNING_STALE_AFTER_MS,
    session_host::SessionHost,
    sessions::{session_phase, AgentSessionSummary, TurnState},
    sqlite_read,
    title::{folder_title, shorten},
    todo_list::{progress, unfinished, TodoProgress},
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
/// Databases whose parsed sessions are kept between polls.
const CACHE_LIMIT: usize = 16;
/// Task steps read per session, ordered by `position`.
const MAX_TODOS: i64 = 100;
/// One failing stage logs at most once per interval, instead of on every 1 s poll.
const FAILURE_LOG_INTERVAL: Duration = Duration::from_secs(300);

/// What one database said, before the turn's age is considered: `phase` depends on when the read
/// happens, so it is worked out per poll rather than cached.
#[derive(Clone)]
struct Parsed {
    session_id: String,
    title: Option<String>,
    prompt_text: Option<String>,
    last_message: Option<String>,
    model: Option<String>,
    cwd: Option<String>,
    turn_started_at: Option<i64>,
    updated_at: i64,
    state: TurnState,
    /// The reply offered follow-up questions, which DuMate only writes once a turn has finished
    /// and is handing the conversation back: the user's turn to answer.
    offers_follow_up: bool,
    todos: Option<TodoProgress>,
}

/// Length and write time of one file.
type FileStamp = Option<(u64, i64)>;

/// Size and write time of the store and of its WAL. A WAL-mode store writes there first, so the
/// main file alone would look unchanged while a turn is running.
#[derive(Clone, Copy, PartialEq, Eq)]
struct Stamp {
    main: FileStamp,
    wal: FileStamp,
}

/// What one store said, with the stamp it was read at.
type CachedStore = (Stamp, Vec<Parsed>);

static CACHE: Mutex<Option<HashMap<PathBuf, CachedStore>>> = Mutex::new(None);
static FAILURE_LOGGED_AT: Mutex<Option<HashMap<&'static str, Instant>>> = Mutex::new(None);

/// A failed poll returns an empty result by design; leave a content-free trace so a DuMate schema
/// change is distinguishable from DuMate simply having no sessions. Busy contention is labelled
/// separately from SQL/schema failures because brief locks are normal.
fn should_log_failure(logged: &mut HashMap<&'static str, Instant>, stage: &'static str, now: Instant) -> bool {
    if logged.get(stage).is_some_and(|last| now.saturating_duration_since(*last) < FAILURE_LOG_INTERVAL) {
        return false;
    }
    logged.insert(stage, now);
    true
}

fn log_store_failure(stage: &'static str, reason: &'static str) {
    let should_log = {
        let mut guard = FAILURE_LOGGED_AT.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        should_log_failure(guard.get_or_insert_with(HashMap::new), stage, Instant::now())
    };
    if should_log {
        crate::app_log::event(crate::app_log::Category::Agent, "dumate_store", &[("stage", stage), ("reason", reason)]);
    }
}

fn failure_reason(error: &rusqlite::Error) -> &'static str {
    match error.sqlite_error_code() {
        Some(ErrorCode::DatabaseBusy | ErrorCode::DatabaseLocked) => "busy",
        _ => "query_failed",
    }
}

fn stamp_of(path: &Path) -> Stamp {
    let one = |path: PathBuf| {
        let metadata = fs::metadata(&path).ok()?;
        let modified = metadata.modified().ok()?.duration_since(std::time::UNIX_EPOCH).ok()?;
        Some((metadata.len(), modified.as_millis() as i64))
    };
    let wal = path.with_extension("db-wal");
    Stamp { main: one(path.to_path_buf()), wal: one(wal) }
}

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
    let result = db.prepare(QUERY).and_then(|mut statement| {
        statement.query_map(params![since, MAX_SESSIONS], |row| Ok(Row {
            id: row.get(0)?,
            title: row.get::<_, Option<String>>(1)?.filter(|title| !title.trim().is_empty()),
            cwd: row.get::<_, Option<String>>(2)?.filter(|cwd| !cwd.is_empty()),
            updated_at: row.get::<_, Option<i64>>(3)?.unwrap_or(0),
        })).map(|rows| rows.flatten().collect())
    });
    match result {
        Ok(rows) => rows,
        Err(error) => { log_store_failure("sessions", failure_reason(&error)); Vec::new() }
    }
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
    let result = db.prepare(MESSAGES).and_then(|mut statement| {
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
    });
    match result {
        Ok(messages) => messages,
        Err(error) => { log_store_failure("messages", failure_reason(&error)); Vec::new() }
    }
}

const PARTS: &str = "SELECT data FROM part \
     WHERE message_id = ?1 AND time_deleted IS NULL ORDER BY time_created DESC LIMIT ?2";

/// A turn's parts, newest first. Records of another shape are skipped rather than reported.
fn parts(db: &Connection, message_id: &str) -> Vec<Value> {
    let result = db.prepare(PARTS).and_then(|mut statement| {
        statement.query_map(params![message_id, MAX_PARTS], |row| {
            let data: String = row.get(0)?;
            Ok(serde_json::from_str::<Value>(&data).unwrap_or(Value::Null))
        }).map(|rows| rows.flatten().filter(|part| !part.is_null()).collect())
    });
    match result {
        Ok(parts) => parts,
        Err(error) => { log_store_failure("parts", failure_reason(&error)); Vec::new() }
    }
}

/// The session's task list from `todo`, skipping cancelled steps so they never count against
/// progress. A store from an older DuMate without `todo` simply has no list to show.
fn todo_progress(db: &Connection, session_id: &str) -> Option<TodoProgress> {
    const SQL: &str = "SELECT COALESCE(NULLIF(subject, ''), content), status FROM todo \
         WHERE session_id = ?1 AND time_deleted IS NULL AND status != 'cancelled' \
         ORDER BY position ASC LIMIT ?2";
    let rows = db.prepare(SQL).and_then(|mut statement| {
        statement.query_map(params![session_id, MAX_TODOS], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        }).and_then(|rows| rows.collect::<Result<Vec<_>, _>>())
    });
    match rows {
        Ok(list) => unfinished(progress(list.iter().map(|(text, status)| (text.as_str(), None, status.as_str())))),
        Err(error) => { log_store_failure("todos", failure_reason(&error)); None }
    }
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

/// Whether a finished turn offered follow-up questions. DuMate writes them as a `follow-up` part
/// once the answer is complete, to suggest what to ask next; a turn that offers none is either
/// still working or ended without handing over.
fn offers_follow_up(parts: &[Value]) -> bool {
    parts.iter().any(|part| part["type"].as_str() == Some("follow-up"))
}

fn summary(db: &Connection, row: Row) -> Parsed {
    let messages = messages(db, &row.id);
    let newest = messages.first();
    let prompt = messages.iter().find(|message| message.role == "user");
    let newest_parts = newest.map(|message| parts(db, &message.id)).unwrap_or_default();
    let prompt_text = prompt.and_then(|message| reply_text(&parts(db, &message.id)).and_then(|text| shorten(&text, 80)));
    let state = newest.map_or(TurnState::Unknown, |message| turn_state(&message.role, &newest_parts));
    Parsed {
        title: row.title.or_else(|| prompt_text.clone()).or_else(|| row.cwd.as_deref().and_then(folder_title)),
        prompt_text,
        last_message: if newest.is_some_and(|message| message.role == "assistant") { reply_text(&newest_parts) } else { None },
        model: newest.and_then(|message| message.model.clone()),
        cwd: row.cwd,
        turn_started_at: prompt.map(|message| message.at),
        updated_at: row.updated_at.max(newest.map_or(0, |message| message.at)),
        state,
        offers_follow_up: newest.is_some_and(|message| message.role == "assistant") && offers_follow_up(&newest_parts),
        todos: todo_progress(db, &row.id),
        session_id: row.id,
    }
}

/// The cached read of one store, re-parsed only when the store or its WAL changed.
fn parsed(path: &Path) -> Vec<Parsed> {
    let stamp = stamp_of(path);
    let mut cache = CACHE.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
    let entries = cache.get_or_insert_with(HashMap::new);
    if let Some((_, parsed)) = entries.get(path).filter(|(known, _)| *known == stamp) {
        return parsed.clone();
    }
    let parsed = match sqlite_read::open(path) {
        Some(db) => rows(&db, i64::MIN).into_iter().map(|row| summary(&db, row)).collect::<Vec<_>>(),
        None => { log_store_failure("open", "open_failed"); Vec::new() }
    };
    if entries.len() >= CACHE_LIMIT {
        entries.clear();
    }
    entries.insert(path.to_path_buf(), (stamp, parsed.clone()));
    parsed
}

/// Builds the card for one session now: the age of its turn decides running, stale or done.
///
/// A finished turn that offers follow-ups is marked `yourTurn`, so the island says the reply is
/// ready and reminds the user the same way it does for the sources that report it: without this
/// DuMate answers finished silently, and the one moment worth a look never reaches the island.
fn card(parsed: &Parsed, now: i64) -> AgentSessionSummary {
    let phase = session_phase(parsed.state, now.saturating_sub(parsed.updated_at), AGENT_RUNNING_STALE_AFTER_MS);
    let answered = phase == "completed" && parsed.offers_follow_up;
    AgentSessionSummary {
        title: parsed.title.clone(),
        last_prompt: parsed.prompt_text.clone(),
        last_message: parsed.last_message.clone(),
        turn_started_at: parsed.turn_started_at,
        owner_prompt_at: parsed.turn_started_at,
        host: Some(SessionHost { name: HOST_NAME.to_string(), exe: Some(HOST_EXE.to_string()), kind: "app" }),
        model: parsed.model.clone(),
        cwd: parsed.cwd.clone(),
        phase,
        updated_at: parsed.updated_at,
        reply_marker: answered.then_some("yourTurn"),
        reply_asks: answered,
        todos: parsed.todos.clone(),
        ..AgentSessionSummary::blank("dumate", parsed.session_id.clone())
    }
}

pub(super) fn list_sessions(now: i64, window_ms: i64) -> Vec<AgentSessionSummary> {
    list_from_databases(&databases(), now, window_ms)
}

fn list_from_databases(paths: &[PathBuf], now: i64, window_ms: i64) -> Vec<AgentSessionSummary> {
    let since = now.saturating_sub(window_ms);
    let mut sessions: HashMap<String, AgentSessionSummary> = HashMap::new();
    for path in paths {
        for parsed in parsed(path).iter().filter(|parsed| parsed.updated_at >= since) {
            let session = card(parsed, now);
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
#[path = "dumate_sessions_tests.rs"]
mod tests;
