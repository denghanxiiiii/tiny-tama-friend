// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use std::collections::{HashMap, HashSet};
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

const PET_WINDOW_WIDTH: f64 = 340.0;
const PET_WINDOW_HEIGHT: f64 = 340.0;
const PET_WINDOW_MARGIN: f64 = 100.0;
const PET_HIT_PADDING: f64 = 6.0;
const MAX_PETS_PER_ADD: usize = 100;
const PET_IMAGE_COUNT: usize = 113;
const INITIAL_PETS_ENV: &str = "TINYTAMA_FRIEND_PETS";

static NEXT_PET_ID: AtomicUsize = AtomicUsize::new(2);
static NEXT_BACKUP_ID: AtomicU64 = AtomicU64::new(1);
static APP_FOCUS_TOKEN: AtomicU64 = AtomicU64::new(0);
static CUSTOM_PET_IMAGES: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();
static FOCUSED_WINDOWS: OnceLock<Mutex<HashSet<String>>> = OnceLock::new();
static LAST_IDLE_SLOT: OnceLock<Mutex<Option<Instant>>> = OnceLock::new();
static WINDOW_HIT_STATES: OnceLock<Mutex<HashMap<String, WindowHitState>>> = OnceLock::new();

#[derive(Clone, Default)]
struct WindowHitState {
    boxes: Vec<[f64; 4]>,
    keep_interactive: bool,
}

fn custom_pet_images() -> &'static Mutex<HashMap<String, String>> {
    CUSTOM_PET_IMAGES.get_or_init(|| Mutex::new(HashMap::new()))
}

fn focused_windows() -> &'static Mutex<HashSet<String>> {
    FOCUSED_WINDOWS.get_or_init(|| Mutex::new(HashSet::new()))
}

fn last_idle_slot() -> &'static Mutex<Option<Instant>> {
    LAST_IDLE_SLOT.get_or_init(|| Mutex::new(None))
}

fn window_hit_states() -> &'static Mutex<HashMap<String, WindowHitState>> {
    WINDOW_HIT_STATES.get_or_init(|| Mutex::new(HashMap::new()))
}

fn emit_pet_count(app: &AppHandle) {
    let _ = app.emit("pet-count-changed", pet_window_count(app));
}

#[tauri::command]
fn claim_idle_slot() -> bool {
    let min_gap = Duration::from_millis(1200);
    let Ok(mut last) = last_idle_slot().lock() else {
        return true;
    };
    let now = Instant::now();

    let allowed = last
        .map(|previous| now.duration_since(previous) >= min_gap)
        .unwrap_or(true);

    if allowed {
        *last = Some(now);
    }

    allowed
}

#[tauri::command]
fn set_window_hit_state(
    window: WebviewWindow,
    boxes: Vec<[f64; 4]>,
    keep_interactive: bool,
) {
    if let Ok(mut states) = window_hit_states().lock() {
        states.insert(
            window.label().to_string(),
            WindowHitState {
                boxes,
                keep_interactive,
            },
        );
    }
}

fn should_ignore_cursor(
    window: &WebviewWindow,
    label: &str,
    cursor_x: f64,
    cursor_y: f64,
) -> bool {
    let Ok(position) = window.outer_position() else {
        return false;
    };
    let Ok(size) = window.inner_size() else {
        return false;
    };
    let Ok(scale) = window.scale_factor() else {
        return false;
    };

    let (boxes, keep_interactive) = window_hit_states()
        .lock()
        .ok()
        .and_then(|states| states.get(label).cloned())
        .map(|state| (state.boxes, state.keep_interactive))
        .unwrap_or((Vec::new(), false));

    if keep_interactive {
        return false;
    }

    let x = (cursor_x - position.x as f64) / scale;
    let y = (cursor_y - position.y as f64) / scale;
    let width = size.width as f64 / scale;
    let height = size.height as f64 / scale;

    let pet_size = (width - PET_WINDOW_MARGIN * 2.0).max(1.0);
    let pet_hit_size = pet_size + PET_HIT_PADDING * 2.0;
    let pet_hit_x = (width - pet_size) / 2.0 - PET_HIT_PADDING;
    let pet_hit_y = (height - pet_size) / 2.0 - PET_HIT_PADDING;

    if x >= pet_hit_x
        && x <= pet_hit_x + pet_hit_size
        && y >= pet_hit_y
        && y <= pet_hit_y + pet_hit_size
    {
        return false;
    }

    let over_overlay = boxes.iter().any(|bounds| {
        x >= bounds[0]
            && y >= bounds[1]
            && x <= bounds[0] + bounds[2]
            && y <= bounds[1] + bounds[3]
    });

    !over_overlay
}

fn start_pet_hit_test_loop(app: AppHandle) {
    let _ = std::thread::Builder::new()
        .name("pet-hit-test".into())
        .spawn(move || {
            let mut last_ignore: HashMap<String, bool> = HashMap::new();

            loop {
                if let Ok(cursor) = app.cursor_position() {
                    let mut seen = HashSet::new();

                    for (label, window) in app.webview_windows() {
                        if !is_pet_window(&label) {
                            continue;
                        }

                        seen.insert(label.clone());
                        let ignore = should_ignore_cursor(
                            &window,
                            &label,
                            cursor.x,
                            cursor.y,
                        );

                        if last_ignore.get(&label).copied() != Some(ignore) {
                            let _ = window.set_ignore_cursor_events(ignore);
                            last_ignore.insert(label, ignore);
                        }
                    }

                    last_ignore.retain(|label, _| seen.contains(label));
                }

                std::thread::sleep(Duration::from_millis(16));
            }
        });
}

fn queue_app_focus_check(app: AppHandle) {
    let token = APP_FOCUS_TOKEN.fetch_add(1, Ordering::SeqCst) + 1;

    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(140));

        if APP_FOCUS_TOKEN.load(Ordering::SeqCst) != token {
            return;
        }

        let any_focused = focused_windows()
            .lock()
            .map(|focused| !focused.is_empty())
            .unwrap_or(true);

        if !any_focused {
            let _ = app.emit("app-focus-changed", false);
        }
    });
}

fn handle_app_focus(window: &tauri::Window, focused: bool) {
    let label = window.label().to_string();

    if let Ok(mut focused_windows) = focused_windows().lock() {
        if focused {
            focused_windows.insert(label);
        } else {
            focused_windows.remove(&label);
        }
    }

    if focused {
        APP_FOCUS_TOKEN.fetch_add(1, Ordering::SeqCst);
        let _ = window.app_handle().emit("app-focus-changed", true);
    } else {
        queue_app_focus_check(window.app_handle().clone());
    }
}

fn log_file_paths(app: &AppHandle) -> Vec<PathBuf> {
    let mut paths = Vec::new();

    if let Ok(dir) = app.path().app_log_dir() {
        paths.push(dir.join("tinytama.log"));
    }

    #[cfg(target_os = "windows")]
    if let Ok(desktop) = app.path().desktop_dir() {
        paths.push(desktop.join("TinyTamaLogs").join("tinytama.log"));
    }

    paths
}

fn append_log(app: &AppHandle, source: &str, label: Option<&str>, message: &str) {
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0);
    let line = format!(
        "[ts_ms={}] [{}][{}] {}\n",
        timestamp,
        source,
        label.unwrap_or("-"),
        message
    );

    for path in log_file_paths(app) {
        if let Some(parent) = path.parent() {
            let _ = fs::create_dir_all(parent);
        }

        if let Ok(mut file) = OpenOptions::new()
            .create(true)
            .append(true)
            .open(&path)
        {
            let _ = file.write_all(line.as_bytes());
            let _ = file.flush();
        }
    }
}

macro_rules! diag_log {
    ($app:expr, $label:expr, $($arg:tt)*) => {{
        let label: &str = $label;
        let message = format!($($arg)*);
        eprintln!("[TinyTama][Rust][{}] {}", label, message);
        append_log($app, "rust", Some(label), &message);
    }};
}

fn is_pet_window(label: &str) -> bool {
    label == "main" || label.starts_with("pet-")
}

fn pet_window_count(app: &AppHandle) -> usize {
    app.webview_windows()
        .keys()
        .filter(|label| is_pet_window(label))
        .count()
}

fn next_pet_label() -> String {
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0);
    format!(
        "pet-{}-{}",
        timestamp,
        NEXT_PET_ID.fetch_add(1, Ordering::Relaxed)
    )
}

fn build_pet_window(
    app: &AppHandle,
    label: &str,
    image_index: usize,
    position: Option<(f64, f64)>,
    has_custom_image: bool,
) -> tauri::Result<WebviewWindow> {
    let mut initialization_script =
        format!("window.__PET_INITIAL_INDEX__ = {};", image_index);
    if has_custom_image {
        initialization_script.push_str("window.__PET_HAS_CUSTOM_IMAGE__ = true;");
    }

    let mut builder = WebviewWindowBuilder::new(
        app,
        label,
        WebviewUrl::App("index.html".into()),
    )
    .title("TinyTama Friend")
    .inner_size(PET_WINDOW_WIDTH, PET_WINDOW_HEIGHT)
    .resizable(false)
    .decorations(false)
    .transparent(true)
    .always_on_top(true)
    .skip_taskbar(true)
    .accept_first_mouse(true)
    // Pass the initial material to the webview before the page starts loading.
    .initialization_script(initialization_script);

    builder = builder.shadow(false);

    if let Some((x, y)) = position {
        builder = builder.position(x, y);
    } else {
        builder = builder.center();
    }

    builder.build()
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

fn create_pet_windows(
    app: &AppHandle,
    caller_window: &WebviewWindow,
    caller_label: &str,
    count: usize,
    image_index: usize,
    image_data: Option<String>,
    started: Instant,
) -> Result<Vec<String>, String> {
    let scale_factor = caller_window.scale_factor().unwrap_or(1.0);
    let base_position = caller_window
        .outer_position()
        .ok()
        .map(|position| {
            (
                position.x as f64 / scale_factor,
                position.y as f64 / scale_factor,
            )
        });

    let work_area = caller_window.current_monitor().ok().flatten().map(|monitor| {
        let area = monitor.work_area();
        let scale = monitor.scale_factor();
        (
            area.position.x as f64 / scale,
            area.position.y as f64 / scale,
            area.size.width as f64 / scale,
            area.size.height as f64 / scale,
        )
    });

    diag_log!(
        app,
        caller_label,
        "spawn_pets geometry scale={} base_position={:?} work_area={:?}",
        scale_factor,
        base_position,
        work_area
    );

    let mut labels = Vec::with_capacity(count);

    for index in 0..count {
        let label = next_pet_label();
        diag_log!(
            app,
            caller_label,
            "spawn_pets building label={} index={}",
            label,
            index
        );

        let position = base_position.map(|(base_x, base_y)| {
            let mut x = base_x + 160.0 * (index as f64 + 1.0);
            let mut y = base_y + 160.0 * (index as f64 + 1.0);

            if let Some((area_x, area_y, area_width, area_height)) = work_area {
                let usable_width = (area_width - PET_WINDOW_WIDTH).max(0.0);
                let usable_height = (area_height - PET_WINDOW_HEIGHT).max(0.0);

                if usable_width > 0.0 {
                    x = area_x + (x - area_x).rem_euclid(usable_width);
                } else {
                    x = area_x;
                }

                if usable_height > 0.0 {
                    y = area_y + (y - area_y).rem_euclid(usable_height);
                } else {
                    y = area_y;
                }
            }

            (x, y)
        });

        if let Some(data) = image_data.as_ref() {
            if let Ok(mut images) = custom_pet_images().lock() {
                images.insert(label.clone(), data.clone());
            }
        }

        let created = match build_pet_window(
            app,
            &label,
            image_index,
            position,
            image_data.is_some(),
        ) {
            Ok(window) => window,
            Err(error) => {
                if image_data.is_some() {
                    if let Ok(mut images) = custom_pet_images().lock() {
                        images.remove(&label);
                    }
                }
                diag_log!(
                    app,
                    caller_label,
                    "spawn_pets build failed label={} error={}",
                    label,
                    error
                );
                return Err(format!("创建桌宠窗口失败：{error}"));
            }
        };

        diag_log!(
            app,
            caller_label,
            "spawn_pets built label={} elapsed_ms={}",
            label,
            started.elapsed().as_millis()
        );
        labels.push(created.label().to_string());
    }

    diag_log!(
        app,
        caller_label,
        "spawn_pets done labels={:?} elapsed_ms={}",
        labels,
        started.elapsed().as_millis()
    );

    emit_pet_count(app);
    Ok(labels)
}

#[tauri::command]
async fn spawn_pets(
    app: AppHandle,
    window: WebviewWindow,
    count: usize,
    image_index: usize,
    image_data: Option<String>,
) -> Result<Vec<String>, String> {
    let caller_label = window.label().to_string();
    let started = Instant::now();
    let worker_thread = std::thread::current();

    diag_log!(
        &app,
        &caller_label,
        "spawn_pets start thread={:?} count={} image_index={} has_image_data={} image_data_len={}",
        worker_thread.name().unwrap_or("unnamed"),
        count,
        image_index,
        image_data.is_some(),
        image_data.as_ref().map(|value| value.len()).unwrap_or(0)
    );

    if count == 0 {
        diag_log!(&app, &caller_label, "spawn_pets invalid count=0");
        return Err("添加数量必须大于 0".into());
    }
    if count > MAX_PETS_PER_ADD {
        diag_log!(
            &app,
            &caller_label,
            "spawn_pets invalid count={}",
            count
        );
        return Err(format!("单次最多添加 {} 个宠物", MAX_PETS_PER_ADD));
    }

    #[cfg(target_os = "windows")]
    {
        return create_pet_windows(
            &app,
            &window,
            &caller_label,
            count,
            image_index,
            image_data,
            started,
        );
    }

    #[cfg(not(target_os = "windows"))]
    {
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    let app_for_main = app.clone();
    let window_for_main = window.clone();
    let label_for_main = caller_label.clone();

    app.run_on_main_thread(move || {
        let main_thread = std::thread::current();
        diag_log!(
            &app_for_main,
            &label_for_main,
            "spawn_pets main dispatch start thread={:?}",
            main_thread.name().unwrap_or("unnamed")
        );

        let result = create_pet_windows(
            &app_for_main,
            &window_for_main,
            &label_for_main,
            count,
            image_index,
            image_data,
            started,
        );

        diag_log!(
            &app_for_main,
            &label_for_main,
            "spawn_pets main dispatch done elapsed_ms={}",
            started.elapsed().as_millis()
        );

        let _ = tx.try_send(result);
    })
    .map_err(|error| format!("调度主线程创建窗口失败：{error}"))?;

    match rx.recv().await {
        Some(result) => result,
        None => {
            diag_log!(
                &app,
                &caller_label,
                "spawn_pets channel closed"
            );
            Err("创建桌宠窗口任务被取消".into())
        }
    }
    }
}

#[tauri::command]
fn close_pet(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    let label = window.label().to_string();

    if pet_window_count(&app) <= 1 {
        diag_log!(&app, &label, "close_pet blocked: last pet");
        return Err("至少保留一个桌宠".into());
    }

    diag_log!(&app, &label, "close_pet start");
    let result = window.close().map_err(|error| format!("关闭桌宠失败：{error}"));

    if result.is_ok() {
        if let Ok(mut images) = custom_pet_images().lock() {
            images.remove(&label);
        }
        diag_log!(&app, &label, "close_pet cleaned up");
    } else if let Err(error) = &result {
        diag_log!(&app, &label, "close_pet failed error={}", error);
    }

    result
}

#[tauri::command]
fn get_pet_image_data(window: WebviewWindow) -> Option<String> {
    custom_pet_images()
        .lock()
        .ok()
        .and_then(|images| images.get(window.label()).cloned())
}

#[tauri::command]
fn quit_app(app: AppHandle, window: WebviewWindow) {
    let label = window.label().to_string();
    let window_count = app.webview_windows().len();

    diag_log!(
        &app,
        &label,
        "quit_app requested windows={}",
        window_count
    );

    if let Ok(mut images) = custom_pet_images().lock() {
        images.clear();
    }

    app.exit(0);
}

#[tauri::command]
fn write_diagnostic_log(app: AppHandle, window: WebviewWindow, message: String) {
    append_log(&app, "frontend", Some(window.label()), &message);
}

#[tauri::command]
fn pet_count(app: AppHandle) -> usize {
    pet_window_count(&app)
}

#[tauri::command]
fn list_pet_labels(app: AppHandle) -> Vec<String> {
    let mut labels: Vec<String> = app
        .webview_windows()
        .keys()
        .filter(|label| is_pet_window(label))
        .cloned()
        .collect();
    labels.sort();
    labels
}

#[tauri::command]
fn restore_pet_windows(
    app: AppHandle,
    window: WebviewWindow,
    labels: Vec<String>,
    image_indices: Vec<usize>,
) -> Result<Vec<String>, String> {
    if labels.len() != image_indices.len() {
        return Err("恢复桌宠参数不匹配".into());
    }

    let scale_factor = window.scale_factor().unwrap_or(1.0);
    let base_position = window.outer_position().ok().map(|position| {
        (
            position.x as f64 / scale_factor,
            position.y as f64 / scale_factor,
        )
    });
    let work_area = window.current_monitor().ok().flatten().map(|monitor| {
        let area = monitor.work_area();
        let scale = monitor.scale_factor();
        (
            area.position.x as f64 / scale,
            area.position.y as f64 / scale,
            area.size.width as f64 / scale,
            area.size.height as f64 / scale,
        )
    });

    let mut created = Vec::new();
    let mut seen = HashSet::new();
    for (index, label) in labels.iter().enumerate() {
        if !is_pet_window(label)
            || !seen.insert(label.clone())
            || app.get_webview_window(label).is_some()
        {
            continue;
        }

        let position = base_position.map(|(base_x, base_y)| {
            let mut x = base_x + 160.0 * (index as f64 + 1.0);
            let mut y = base_y + 160.0 * (index as f64 + 1.0);

            if let Some((area_x, area_y, area_width, area_height)) = work_area {
                let usable_width = (area_width - PET_WINDOW_WIDTH).max(0.0);
                let usable_height = (area_height - PET_WINDOW_HEIGHT).max(0.0);

                if usable_width > 0.0 {
                    x = area_x + (x - area_x).rem_euclid(usable_width);
                } else {
                    x = area_x;
                }
                if usable_height > 0.0 {
                    y = area_y + (y - area_y).rem_euclid(usable_height);
                } else {
                    y = area_y;
                }
            }

            (x, y)
        });

        build_pet_window(
            &app,
            label,
            image_indices[index] % PET_IMAGE_COUNT,
            position,
            false,
        )
        .map_err(|error| format!("恢复桌宠窗口失败：{error}"))?;
        created.push(label.clone());
    }

    if !created.is_empty() {
        emit_pet_count(&app);
    }

    Ok(created)
}

#[tauri::command]
fn write_pet_backup(app: AppHandle, snapshot: String) -> Result<String, String> {
    let parsed: serde_json::Value = serde_json::from_str(&snapshot)
        .map_err(|error| format!("备份数据无效：{error}"))?;
    let object = parsed
        .as_object()
        .ok_or_else(|| "备份数据必须是 JSON 对象".to_string())?;
    if !object.get("registry").map(|value| value.is_array()).unwrap_or(false)
        || !object
            .get("storage")
            .map(|value| value.is_object())
            .unwrap_or(false)
    {
        return Err("备份数据缺少 registry 或 storage".into());
    }

    let backups_dir = app
        .path()
        .app_local_data_dir()
        .map_err(|error| format!("获取用户数据目录失败：{error}"))?
        .join("backups");
    fs::create_dir_all(&backups_dir)
        .map_err(|error| format!("创建备份目录失败：{error}"))?;

    let millis = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0);
    let id = NEXT_BACKUP_ID.fetch_add(1, Ordering::Relaxed);
    let file_name = format!("pet-backup-{:013}-{:04}.json", millis, id);
    let final_path = backups_dir.join(&file_name);
    let temp_path = backups_dir.join(format!(".{file_name}.tmp"));

    fs::write(&temp_path, snapshot.as_bytes())
        .map_err(|error| format!("写入备份失败：{error}"))?;
    if let Err(error) = fs::rename(&temp_path, &final_path) {
        let _ = fs::remove_file(&temp_path);
        return Err(format!("保存备份失败：{error}"));
    }

    if let Ok(entries) = fs::read_dir(&backups_dir) {
        let mut backups: Vec<PathBuf> = entries
            .filter_map(Result::ok)
            .map(|entry| entry.path())
            .filter(|path| {
                path.file_name()
                    .and_then(|name| name.to_str())
                    .map(|name| {
                        name.starts_with("pet-backup-") && name.ends_with(".json")
                    })
                    .unwrap_or(false)
            })
            .collect();
        backups.sort();
        while backups.len() > 3 {
            let oldest = backups.remove(0);
            let _ = fs::remove_file(oldest);
        }
    }

    Ok(final_path.to_string_lossy().to_string())
}

#[tauri::command]
async fn open_emoji_settings(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("emoji-settings") {
        let _ = window.show();
        let _ = window.set_focus();
        return Ok(());
    }

    WebviewWindowBuilder::new(
        &app,
        "emoji-settings",
        WebviewUrl::App("emoji-settings.html".into()),
    )
    .title("Emoji 特效")
    .inner_size(380.0, 620.0)
    .resizable(false)
    .always_on_top(true)
    .center()
    .build()
    .map(|_| ())
    .map_err(|error| format!("打开 Emoji 设置失败：{error}"))
}

fn spawn_initial_pets(app: &AppHandle) {
    let requested_count = match std::env::var(INITIAL_PETS_ENV) {
        Ok(value) => value.trim().parse::<usize>().unwrap_or(1),
        Err(_) => return,
    };
    let total = requested_count.min(MAX_PETS_PER_ADD);

    if total <= 1 {
        return;
    }

    let monitor = app.primary_monitor().ok().flatten();
    let (area_x, area_y, area_width, area_height) = monitor
        .map(|monitor| {
            let area = monitor.work_area();
            let scale = monitor.scale_factor();
            (
                area.position.x as f64 / scale,
                area.position.y as f64 / scale,
                area.size.width as f64 / scale,
                area.size.height as f64 / scale,
            )
        })
        .unwrap_or((0.0, 0.0, 0.0, 0.0));

    let spacing_x = 280.0;
    let spacing_y = 320.0;
    let columns = if area_width > 40.0 {
        ((area_width - 40.0) / spacing_x).floor().max(1.0) as usize
    } else {
        1
    };

    for index in 1..total {
        let label = next_pet_label();
        let column = index % columns;
        let row = index / columns;

        let mut x = area_x + 20.0 + column as f64 * spacing_x;
        let mut y = area_y + 20.0 + row as f64 * spacing_y;

        if area_width > 0.0 {
            let max_x = area_x + (area_width - PET_WINDOW_WIDTH).max(0.0);
            if max_x >= area_x {
                x = x.clamp(area_x, max_x);
            }
        }

        if area_height > 0.0 {
            let max_y = area_y + (area_height - PET_WINDOW_HEIGHT).max(0.0);
            if max_y >= area_y {
                y = y.clamp(area_y, max_y);
            }
        }

        // Give each initial pet a different starting material when possible.
        let image_index = index % PET_IMAGE_COUNT;

        if let Err(error) =
            build_pet_window(app, &label, image_index, Some((x, y)), false)
        {
            eprintln!("创建初始桌宠失败：{error}");
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .on_window_event(|window, event| match event {
            tauri::WindowEvent::Focused(focused) => handle_app_focus(window, *focused),
            tauri::WindowEvent::Destroyed => {
                let label = window.label().to_string();
                if let Ok(mut focused) = focused_windows().lock() {
                    focused.remove(&label);
                }
                if let Ok(mut states) = window_hit_states().lock() {
                    states.remove(&label);
                }
                queue_app_focus_check(window.app_handle().clone());
                emit_pet_count(window.app_handle());
            }
            _ => {}
        })
        .setup(|app| {
            for (label, window) in app.webview_windows() {
                if window.is_focused().unwrap_or(false) {
                    if let Ok(mut focused) = focused_windows().lock() {
                        focused.insert(label);
                    }
                }
            }

            diag_log!(app.handle(), "main", "app started");
            spawn_initial_pets(app.handle());

            #[cfg(not(target_os = "windows"))]
            start_pet_hit_test_loop(app.handle().clone());

            #[cfg(target_os = "windows")]
            for (_, window) in app.webview_windows() {
                let _ = window.set_ignore_cursor_events(false);
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            spawn_pets,
            get_pet_image_data,
            write_diagnostic_log,
            claim_idle_slot,
            set_window_hit_state,
            quit_app,
            close_pet,
            pet_count,
            list_pet_labels,
            restore_pet_windows,
            write_pet_backup,
            open_emoji_settings
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
