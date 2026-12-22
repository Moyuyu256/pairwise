# Pairwise

English | [日本語](README.ja.md)

A Windows viewer for comparing images side by side and keeping the better one. Built with Tauri 2 and plain TypeScript.

![Two images compared side by side](docs/screenshot.png)

- Shows 1, 2 or 4 images at a time. Each tile moves through the folder on its own, while zoom and pan stay in sync across all tiles.
- Moves the images you reject to a `rejected` folder, if you turn that on. It never deletes or overwrites files, and Ctrl+Z puts them back.
- Available in English, Japanese and Simplified Chinese. It follows the OS language, and you can change it from the bottom bar.

## Download

Get `Pairwise_x.y.z_x64-setup.exe` from [Releases](../../releases/latest) and run it. Requires 64-bit Windows 10 or 11. Administrator rights are not needed.

The installer is not code-signed, so Windows SmartScreen may show a warning. Check that you downloaded it from this repository's Releases page, then choose "More info" and "Run anyway". It will not run on PCs where Smart App Control is on.

Your images stay on your PC and are not sent anywhere. If Microsoft Edge WebView2, which Pairwise uses for display, is missing, the installer downloads it from Microsoft.

## Usage

Open a folder, or drop an image onto the window. Dropping an image loads the whole folder it is in, starting from that image.

Supported formats: JPG, PNG, WebP, GIF, BMP and AVIF. Subfolders, including `rejected`, are not listed.

![Four images compared in a grid](docs/screenshot-4up.png)

### Mouse

| Input | Action |
| --- | --- |
| Click the right / left half of a tile | Next / previous image in that tile |
| Drag | Pan all tiles |
| Wheel | Zoom all tiles around the cursor |
| Middle click | Switch between fit and actual size |

### Keyboard

Keys act on the active tile, which has a thin outline.

| Key | Action |
| --- | --- |
| → / ← | Next / previous image |
| Tab / Shift+Tab | Change the active tile |
| 1 / 2 / 4 | Number of tiles |
| + / - | Zoom |
| Shift+arrow keys | Pan |
| 0 | Fit to tile |
| Z | Switch between fit and actual size |
| X / Delete | Move the image to `rejected` (only while "Move to rejected" is on) |
| Ctrl+Z | Undo the last move; press again to go further back |
| F | Full screen |

### Rejected images

The "Move to rejected" switch is off by default. While it is off, X and Delete do not touch your files.

While it is on, they move the image to a `rejected` folder inside the folder you are viewing. If a file with the same name is already there, a number is added, as in `photo (2).jpg`. Undo restores the original name and location.

## Development

Requires Node.js, Rust and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for Windows.

```bash
npm install
npm run tauri dev     # run the development version
npm run tauri build   # build the installer (src-tauri/target/release/bundle/nsis)
cd src-tauri && cargo test   # test the file operations
```

After updating dependencies, run `npm run licenses` to regenerate `THIRD-PARTY-LICENSES.txt`.

## License

[MIT](LICENSE). Licenses of the bundled dependencies are in [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt).
