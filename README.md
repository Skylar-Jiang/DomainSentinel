# URL Sentinel

URL Sentinel is a Chrome/Edge browser extension and local web console for pre-visit URL risk analysis. It combines a Plasmo extension, React product pages, and a local FastAPI backend that routes URL evidence through rule checks, trusted-domain knowledge, and configurable model review.

The project is designed to run locally. API keys stay in the backend environment and are not bundled into the browser extension.

## Features

- Browser extension popup for active-tab and manual URL checks.
- Product web entry at `tabs/home.html`.
- Explainable high-risk block page at `tabs/block.html`.
- Local dashboard at `tabs/dashboard.html` for detection logs and feedback.
- Configurable screening and review models through the backend.
- Mock fallback when provider keys are missing, with clear labels in the UI.
- Chrome storage integration for local result, log, and feedback state.

## Project Structure

```text
.
├── assets/                 Extension assets
├── backend/                FastAPI backend and model-routing logic
├── components/             Shared React and UI components
├── docs/                   Project architecture and usage notes
├── lib/                    Frontend storage, risk theme, and utility helpers
├── styles/                 Tailwind global styles
├── tabs/                   Extension pages: home, block, dashboard, status
├── background.ts           Extension background worker
├── popup.tsx               Extension popup
├── package.json            Frontend/build scripts
└── start-url-sentinel.ps1  Windows local launcher
```

## Requirements

- Node.js 18+
- Python 3.10+
- Chrome or Microsoft Edge

## Install

```bash
npm install
```

Create the backend virtual environment and install Python dependencies:

```bash
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

## Backend Configuration

For real model calls, set provider keys in the same shell that starts the backend:

```powershell
$env:DASHSCOPE_API_KEY="your_dashscope_key"
$env:OPENROUTER_API_KEY="your_openrouter_key"
```

Optional local model profiles can be configured by copying:

```text
backend\data\model_profiles.example.json
```

to:

```text
backend\data\model_profiles.local.json
```

`backend/data/model_profiles.local.json` is ignored by Git. Do not commit real API keys.

## Run Locally

Start the backend:

```bash
cd backend
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8001
```

Health check:

```bash
curl http://127.0.0.1:8001/health
```

Start the extension dev server:

```bash
npm run dev
```

## Build

```bash
npm run build
```

The loadable Chrome/Edge extension is generated at:

```text
build\chrome-mv3-prod
```

## Load The Extension

1. Open `chrome://extensions/` or `edge://extensions/`.
2. Enable `Developer mode`.
3. Click `Load unpacked`.
4. Select `build\chrome-mv3-prod`.
5. Pin `URL Sentinel`.
6. Keep the backend running at `http://127.0.0.1:8001`.

## One-Click Windows Launcher

After building once, you can use:

```powershell
.\start-url-sentinel.ps1
```

The launcher starts the backend on `8001`, serves the built product web entry on `4173`, and opens:

```text
http://127.0.0.1:4173/tabs/home.html
```

## Scripts

```text
npm run dev      Start Plasmo development mode
npm run build    Build the Chrome MV3 extension
npm run package  Package the extension
```

## Notes

- Generated folders such as `node_modules/`, `build/`, `.plasmo/`, `.venv/`, and local environment files are ignored by Git.
- The backend can run with mock fallback logic when provider keys are unavailable.
- The extension expects the local backend at `http://127.0.0.1:8001` by default.
