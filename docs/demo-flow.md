# Demo Flow

## Goal

Show a complete URL safety detection product loop without claiming real model inference.

## Suggested Sequence

1. Open the extension popup.
2. Paste a benign URL such as `https://github.com`.
3. Run detection and show a low-risk mock result.
4. Paste a safe synthetic suspicious URL such as `http://login.verify.example.test/account/update`.
5. Run demo detection and show medium/high-risk mock signals.
6. Explain that model provider integration is intentionally abstracted behind the backend agent layer.

## Demo Safety Rules

- Use synthetic or known-safe URLs.
- Do not open suspicious URLs.
- Keep mock labeling visible.
- Avoid screenshots of real phishing pages in the first defense demo.
