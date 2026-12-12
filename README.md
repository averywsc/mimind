# mimind

A desktop workspace for switching between multiple **Claude**, **Gemini**, **ChatGPT**, and custom web accounts with isolated browser sessions, live AI completion alerts, smart rate-limit cooldown timers, split view, prompt snippets, and multi-AI broadcast.

## Features

- **Isolated Sessions**: Every profile keeps its own cookies, login, and local storage across restarts.
- **Browser-Style Open Tabs & Split View**: Instantly see which tab you are on, or view two accounts side-by-side (`Ctrl+\`) with a draggable split divider.
- **Live AI Working & Completion Alerts**: Detects when an AI starts streaming (`Working`), lights up the tab and sidebar with a `Ready` badge when it finishes, plays a soft chime, and notifies you when you are in another app.
- **Highlight-to-Set Cooldown Timers**: Highlight any rate-limit message inside Claude or ChatGPT (like `"Resets at 4:00 PM"` or `"in 3 hours 20 minutes"`) and press **`Ctrl+Shift+L`** (or right-click -> **Set cooldown**) to start an automatic countdown and jump to the next free profile (`Ctrl+Shift+N`).
- **Prompt Snippets & Ask Multiple**: Save reusable instructions (`Ctrl+Shift+P`) to insert into any account in one click, or broadcast a prompt to multiple AIs simultaneously (`Ctrl+Shift+M`).
- **System Tray & Global Hotkey**: Summon or hide `mimind` from anywhere in Windows with **`Alt+Space`**, and optionally keep it running in the system tray.

## Run

Double-click **`mimind.lnk`** or **`launch.bat`**, or run:

```bash
npm install
npm start
```

## Build Windows `.exe`

```bash
npm run build:win
```

Outputs a standalone portable `.exe` and a Windows installer inside `dist/`. Pushing a git tag like `v1.1.0` also runs the GitHub Actions workflow to build and attach the `.exe` to GitHub Releases automatically.

## Shortcuts

- `Ctrl+Shift+L` : Capture cooldown timer from highlighted reset text (or open picker)
- `Ctrl+Shift+N` : Jump to next available (non-cooled-down) profile
- `Ctrl+J` : Jump to next ready or updated tab
- `Ctrl+\` : Toggle side-by-side split view
- `Ctrl+Shift+P` : Open prompt snippets
- `Ctrl+Shift+M` : Ask multiple AIs at once
- `Ctrl+K` / `Ctrl+T` : Quick switcher / open profile tab
- `Ctrl+Tab` / `Ctrl+Shift+Tab` : Cycle open tabs
- `Ctrl+1` to `Ctrl+9` : Jump to tab 1 through 9
- `Ctrl+W` : Close current tab (keeps login)
- `Ctrl+B` : Hide or show sidebar
- `Alt+Space` : Global summon / hide from anywhere in Windows
