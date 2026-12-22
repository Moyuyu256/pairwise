use std::fs;
use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::Manager;

/// 画像の一覧から除外し、負けた画像の移動先にもなるフォルダ名
const REJECTED_DIR: &str = "rejected";

/// 対応する拡張子（小文字で比較する）
const IMAGE_EXTS: &[&str] = &["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif"];

/// 画面側へ返すエラー。文言は画面側（src/i18n.ts の err.*）で言語に合わせて作る
#[derive(Debug, Serialize)]
#[serde(tag = "code", rename_all = "snake_case")]
enum AppError {
    NotFound { path: String },
    NoParent { path: String },
    Unreadable { path: String, detail: String },
    MkdirFailed { detail: String },
    MoveFailed { detail: String },
    OriginExists { path: String },
    ScopeFailed { detail: String },
}

fn shown(p: &Path) -> String {
    p.to_string_lossy().into_owned()
}

#[derive(Serialize)]
struct Listing {
    /// 見ているディレクトリ
    dir: String,
    /// 画像のフルパス（並び順はフロント側で決める）
    files: Vec<String>,
}

fn is_image(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| IMAGE_EXTS.contains(&e.to_ascii_lowercase().as_str()))
        .unwrap_or(false)
}

/// ファイルならその親、ディレクトリならそのものを返す
fn resolve_dir(path: &Path) -> Result<PathBuf, AppError> {
    let meta = fs::metadata(path).map_err(|_| AppError::NotFound { path: shown(path) })?;
    if meta.is_dir() {
        Ok(path.to_path_buf())
    } else {
        path.parent()
            .map(Path::to_path_buf)
            .ok_or_else(|| AppError::NoParent { path: shown(path) })
    }
}

/// ディレクトリ直下の画像を列挙する。サブフォルダ（rejected を含む）は辿らない
fn list_dir(dir: &Path) -> Result<Vec<String>, AppError> {
    let entries = fs::read_dir(dir)
        .map_err(|e| AppError::Unreadable { path: shown(dir), detail: e.to_string() })?;
    let mut files = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(ft) = entry.file_type() else { continue };
        if ft.is_file() && is_image(&path) {
            files.push(path.to_string_lossy().into_owned());
        }
    }
    Ok(files)
}

/// `dir` の中で、`name` と衝突しない名前を返す。`photo.jpg` → `photo (2).jpg` → `photo (3).jpg` …
fn unique_target(dir: &Path, name: &str) -> PathBuf {
    let first = dir.join(name);
    if !first.exists() {
        return first;
    }
    let p = Path::new(name);
    let stem = p.file_stem().and_then(|s| s.to_str()).unwrap_or(name);
    let ext = p.extension().and_then(|s| s.to_str());
    (2u32..)
        .map(|n| match ext {
            Some(ext) => dir.join(format!("{stem} ({n}).{ext}")),
            None => dir.join(format!("{stem} ({n})")),
        })
        .find(|c| !c.exists())
        .expect("連番が尽きることはない")
}

/// 画像を同じフォルダ直下の rejected へ移し、移動先のパスを返す。既存ファイルは上書きしない
fn reject_file(src: &Path) -> Result<PathBuf, AppError> {
    if !src.is_file() {
        return Err(AppError::NotFound { path: shown(src) });
    }
    let parent = src.parent().ok_or_else(|| AppError::NoParent { path: shown(src) })?;
    let name = src
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| AppError::Unreadable { path: shown(src), detail: "file name".into() })?;
    let rejected = parent.join(REJECTED_DIR);
    fs::create_dir_all(&rejected).map_err(|e| AppError::MkdirFailed { detail: e.to_string() })?;
    let dest = unique_target(&rejected, name);
    fs::rename(src, &dest).map_err(|e| AppError::MoveFailed { detail: e.to_string() })?;
    Ok(dest)
}

/// rejected へ移した画像を元の場所へ戻す。元の場所に同名のファイルがあれば戻さない
fn restore_file(from: &Path, to: &Path) -> Result<(), AppError> {
    if !from.is_file() {
        return Err(AppError::NotFound { path: shown(from) });
    }
    if to.exists() {
        return Err(AppError::OriginExists { path: shown(to) });
    }
    fs::rename(from, to).map_err(|e| AppError::MoveFailed { detail: e.to_string() })
}

#[tauri::command]
fn open_location(app: tauri::AppHandle, path: String) -> Result<Listing, AppError> {
    let dir = resolve_dir(Path::new(&path))?;
    // 見ているディレクトリの画像だけを asset プロトコルで読めるようにする
    app.asset_protocol_scope()
        .allow_directory(&dir, false)
        .map_err(|e| AppError::ScopeFailed { detail: e.to_string() })?;
    let files = list_dir(&dir)?;
    Ok(Listing { dir: dir.to_string_lossy().into_owned(), files })
}

#[tauri::command]
fn reject(path: String) -> Result<String, AppError> {
    reject_file(Path::new(&path)).map(|p| p.to_string_lossy().into_owned())
}

#[tauri::command]
fn restore(from: String, to: String) -> Result<(), AppError> {
    restore_file(Path::new(&from), Path::new(&to))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![open_location, reject, restore])
        .run(tauri::generate_context!())
        .expect("error while running Pairwise");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn touch(p: &Path, body: &str) {
        fs::write(p, body).unwrap();
    }

    #[test]
    fn lists_only_images_and_skips_rejected() {
        let tmp = tempfile::tempdir().unwrap();
        let d = tmp.path();
        touch(&d.join("a.JPG"), "a");
        touch(&d.join("b.png"), "b");
        touch(&d.join("c.avif"), "c");
        touch(&d.join("notes.txt"), "x");
        fs::create_dir(d.join(REJECTED_DIR)).unwrap();
        touch(&d.join(REJECTED_DIR).join("old.jpg"), "o");

        let mut names: Vec<String> = list_dir(d)
            .unwrap()
            .iter()
            .map(|p| Path::new(p).file_name().unwrap().to_string_lossy().into_owned())
            .collect();
        names.sort();
        assert_eq!(names, ["a.JPG", "b.png", "c.avif"]);
    }

    #[test]
    fn resolve_dir_of_file_is_parent() {
        let tmp = tempfile::tempdir().unwrap();
        let f = tmp.path().join("x.jpg");
        touch(&f, "x");
        assert_eq!(resolve_dir(&f).unwrap(), tmp.path());
        assert_eq!(resolve_dir(tmp.path()).unwrap(), tmp.path());
    }

    #[test]
    fn reject_numbers_duplicates_and_never_overwrites() {
        let tmp = tempfile::tempdir().unwrap();
        let d = tmp.path();
        let rej = d.join(REJECTED_DIR);
        fs::create_dir(&rej).unwrap();
        touch(&rej.join("p.jpg"), "existing");
        touch(&rej.join("p (2).jpg"), "existing2");
        touch(&d.join("p.jpg"), "new");

        let dest = reject_file(&d.join("p.jpg")).unwrap();
        assert_eq!(dest, rej.join("p (3).jpg"));
        assert_eq!(fs::read_to_string(&dest).unwrap(), "new");
        assert_eq!(fs::read_to_string(rej.join("p.jpg")).unwrap(), "existing");
        assert_eq!(fs::read_to_string(rej.join("p (2).jpg")).unwrap(), "existing2");
        assert!(!d.join("p.jpg").exists());

        // 取り消しは元の名前で元の場所へ戻す
        restore_file(&dest, &d.join("p.jpg")).unwrap();
        assert_eq!(fs::read_to_string(d.join("p.jpg")).unwrap(), "new");
        assert!(!dest.exists());
    }

    #[test]
    fn reject_creates_folder_and_restore_refuses_to_overwrite() {
        let tmp = tempfile::tempdir().unwrap();
        let d = tmp.path();
        touch(&d.join("q.png"), "q");
        let dest = reject_file(&d.join("q.png")).unwrap();
        assert_eq!(dest, d.join(REJECTED_DIR).join("q.png"));

        touch(&d.join("q.png"), "someone else");
        assert!(restore_file(&dest, &d.join("q.png")).is_err());
        assert_eq!(fs::read_to_string(d.join("q.png")).unwrap(), "someone else");
        assert!(dest.exists());
    }
}
