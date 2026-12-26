//! The DuMate session reader's tests: one store per case, no files opened.
//! Brought in by `#[cfg(test)] mod tests;` in `dumate_sessions.rs`.

use super::*;

fn store() -> Connection {
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch(
        "CREATE TABLE session (id TEXT, parent_id TEXT, title TEXT, directory TEXT, time_archived INTEGER, time_deleted INTEGER, time_updated INTEGER);
         CREATE TABLE message (id TEXT, session_id TEXT, data TEXT, time_created INTEGER, time_deleted INTEGER);
         CREATE TABLE part (id TEXT, message_id TEXT, session_id TEXT, data TEXT, time_created INTEGER, time_deleted INTEGER);
         CREATE TABLE todo (session_id TEXT, content TEXT, subject TEXT, status TEXT, position INTEGER, time_deleted INTEGER);",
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
    rows(db, i64::MIN).into_iter().map(|row| card(&summary(db, row), now)).collect()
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
fn a_failed_tool_call_is_failed() {    let db = store();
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

/// The island only reminds the user about a finished turn when something says the reply is ready
/// for an answer; DuMate says so by offering follow-up questions.
#[test]
fn a_reply_that_offers_follow_ups_is_the_users_turn() {
    let db = store();
    add_session(&db, None, Some("安全建议"), 3_100);
    add_message(&db, "m1", "user", None, 2_000);
    add_message(&db, "m2", "assistant", Some("glm-5"), 3_000);
    add_part(&db, "m2", "{\"type\":\"text\",\"text\":\"建议先设置密码。\"}", 2_500);
    add_part(&db, "m2", "{\"type\":\"follow-up\",\"items\":[{\"query\":\"如何设置密码\"}]}", 2_900);
    add_part(&db, "m2", "{\"type\":\"step-finish\"}", 3_100);
    let session = only(&db, 4_000);
    assert_eq!(session.phase, "completed");
    assert_eq!(session.reply_marker, Some("yourTurn"));
}

#[test]
fn a_reply_without_follow_ups_is_not_marked_as_awaiting_an_answer() {
    let db = store();
    add_session(&db, None, Some("构建"), 3_100);
    add_message(&db, "m1", "user", None, 2_000);
    add_message(&db, "m2", "assistant", Some("glm-5"), 3_000);
    add_part(&db, "m2", "{\"type\":\"text\",\"text\":\"已经改好了。\"}", 2_500);
    add_part(&db, "m2", "{\"type\":\"step-finish\"}", 3_100);
    let session = only(&db, 4_000);
    assert_eq!(session.phase, "completed");
    assert_eq!(session.reply_marker, None);
}

#[test]
fn a_turn_still_running_is_never_the_users_turn_even_with_follow_ups() {
    let db = store();
    add_session(&db, None, Some("进行中"), 3_200);
    add_message(&db, "m1", "user", None, 2_000);
    add_message(&db, "m2", "assistant", Some("glm-5"), 3_200);
    add_part(&db, "m2", "{\"type\":\"follow-up\",\"items\":[]}", 2_900);
    add_part(&db, "m2", "{\"type\":\"step-start\"}", 3_200);
    let session = only(&db, 4_000);
    assert_eq!(session.phase, "running");
    assert_eq!(session.reply_marker, None);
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

fn add_todo(db: &Connection, position: i64, content: &str, subject: Option<&str>, status: &str, deleted: bool) {
    db.execute(
        "INSERT INTO todo (session_id, content, subject, status, position, time_deleted) VALUES ('s1', ?1, ?2, ?3, ?4, ?5)",
        params![content, subject, status, position, if deleted { Some(9_000) } else { None }],
    ).unwrap();
}

#[test]
fn unfinished_todos_show_progress_and_skip_cancelled_and_deleted_steps() {
    let db = store();
    add_session(&db, None, Some("多步任务"), 3_000);
    add_message(&db, "m1", "assistant", None, 3_000);
    add_part(&db, "m1", "{\"type\":\"step-start\"}", 3_000);
    add_todo(&db, 0, "读代码", Some("读代码"), "completed", false);
    add_todo(&db, 1, "改接口", Some("改接口"), "completed", false);
    add_todo(&db, 2, "修复登录页跳转", Some("修复登录页跳转"), "in_progress", false);
    add_todo(&db, 3, "补测试", None, "pending", false);
    add_todo(&db, 4, "不做了", Some("不做了"), "cancelled", false);
    add_todo(&db, 5, "已删步骤", Some("已删步骤"), "pending", true);
    let session = only(&db, 4_000);
    let todos = session.todos.expect("unfinished list is shown");
    assert_eq!((todos.done, todos.total), (2, 4));
    assert_eq!(todos.current.as_deref(), Some("修复登录页跳转"));
}

#[test]
fn an_all_done_todo_list_is_not_shown() {
    let db = store();
    add_session(&db, None, Some("已完成清单"), 3_000);
    add_message(&db, "m1", "assistant", None, 3_000);
    add_part(&db, "m1", "{\"type\":\"step-finish\"}", 3_000);
    add_todo(&db, 0, "第一步", None, "completed", false);
    add_todo(&db, 1, "第二步", None, "completed", false);
    assert!(only(&db, 4_000).todos.is_none());
}

#[test]
fn a_store_without_the_todo_table_still_lists_sessions() {
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch(
        "CREATE TABLE session (id TEXT, parent_id TEXT, title TEXT, directory TEXT, time_archived INTEGER, time_deleted INTEGER, time_updated INTEGER);
         CREATE TABLE message (id TEXT, session_id TEXT, data TEXT, time_created INTEGER, time_deleted INTEGER);
         CREATE TABLE part (id TEXT, message_id TEXT, session_id TEXT, data TEXT, time_created INTEGER, time_deleted INTEGER);",
    ).unwrap();
    add_session(&db, None, Some("旧版库"), 3_000);
    add_message(&db, "m1", "user", None, 3_000);
    let session = only(&db, 4_000);
    assert_eq!(session.title.as_deref(), Some("旧版库"));
    assert!(session.todos.is_none());
}

#[test]
fn store_failure_logs_are_rate_limited_per_stage() {
    let mut logged = HashMap::new();
    let start = Instant::now();
    assert!(should_log_failure(&mut logged, "todos", start));
    assert!(!should_log_failure(&mut logged, "todos", start + Duration::from_secs(60)));
    assert!(should_log_failure(&mut logged, "open", start + Duration::from_secs(60)));
    assert!(should_log_failure(&mut logged, "todos", start + FAILURE_LOG_INTERVAL));
}

#[test]
fn an_empty_or_foreign_store_is_skipped() {
    let db = Connection::open_in_memory().unwrap();
    assert!(rows(&db, 0).is_empty());
    assert!(messages(&db, "missing").is_empty());
    assert!(parts(&db, "missing").is_empty());
    assert_eq!(list_from_databases(&[], 0, 7_200_000).len(), 0);
}

/// A store on disk, so the poll-time cache and its stamp are the ones under test.
#[test]
fn a_store_on_disk_is_cached_until_it_changes_and_the_window_still_filters() {
    let root = std::env::temp_dir().join(format!("fly-island-dumate-cache-{}", std::process::id()));
    let store = root.join("data").join("opencode").join("opencode.db");
    std::fs::create_dir_all(store.parent().unwrap()).unwrap();
    let now = 4_000;
    {
        let db = Connection::open(&store).unwrap();
        db.execute_batch(
            "CREATE TABLE session (id TEXT, parent_id TEXT, title TEXT, directory TEXT, time_archived INTEGER, time_deleted INTEGER, time_updated INTEGER);
             CREATE TABLE message (id TEXT, session_id TEXT, data TEXT, time_created INTEGER, time_deleted INTEGER);
             CREATE TABLE part (id TEXT, message_id TEXT, session_id TEXT, data TEXT, time_created INTEGER, time_deleted INTEGER);
             CREATE TABLE todo (session_id TEXT, content TEXT, subject TEXT, status TEXT, position INTEGER, time_deleted INTEGER);",
        ).unwrap();
        db.execute(
            "INSERT INTO session VALUES ('s1', NULL, '刚问的', 'D:\\work', NULL, NULL, 3000), ('s2', NULL, '很早的', NULL, NULL, NULL, 1000)",
            [],
        ).unwrap();
        db.execute(
            "INSERT INTO message VALUES ('m1', 's1', '{\"role\":\"user\"}', 3000, NULL)",
            [],
        ).unwrap();
    }
    let paths = [store.clone()];
    let listed = list_from_databases(&paths, now, 2_000);
    assert_eq!(listed.len(), 1, "only the session inside the window is listed");
    assert_eq!(listed[0].session_id, "s1");
    assert_eq!(listed[0].phase, "running");

    // The same store again is answered from the cache; the turn ages into stale on its own,
    // because the phase is worked out per poll rather than cached with the parse.
    let later = now + AGENT_RUNNING_STALE_AFTER_MS + 1;
    let again = list_from_databases(&paths, later, 7_200_000);
    let listed = again.iter().find(|session| session.session_id == "s1").expect("s1 is still listed");
    assert_eq!(listed.phase, "stale", "a cached parse still ages with the clock");

    // A newer prompt makes the store newer, so the cache cannot be what answers.
    {
        let db = Connection::open(&store).unwrap();
        db.execute("INSERT INTO message VALUES ('m2', 's1', '{\"role\":\"user\"}', ?1, NULL)", params![later]).unwrap();
        db.execute("UPDATE session SET time_updated = ?1 WHERE id = 's1'", params![later]).unwrap();
    }
    let refreshed = list_from_databases(&paths, later, 7_200_000);
    let listed = refreshed.iter().find(|session| session.session_id == "s1").expect("s1 is still listed");
    assert_eq!(listed.turn_started_at, Some(later), "a changed store is read again");
    assert_eq!(listed.phase, "running", "the newest prompt starts a new turn");
    let _ = std::fs::remove_dir_all(root);
}
