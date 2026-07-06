# Architecture

## Frontend

- Plasmo extension.
- React + TypeScript popup entry.
- Tailwind CSS design tokens.
- shadcn/ui component files under `components/ui`.
- Lucide icons and Framer Motion installed for later UI work.

## Backend

- FastAPI app under `backend/main.py`.
- Agent orchestration under `backend/agent/orchestrator.py`.
- Tool layer extracts URL features, checks a local benign-domain list, and runs simple rules.
- Model layer is currently mock-only and can later call Qwen, Doubao, DeepSeek, or OpenRouter.
- Decision engine produces stable risk response fields for the frontend.

## API

- `GET /health`
- `POST /detect`
- `POST /demo-detect`

## Provider Boundary

Future model adapters should return a normalized review object with:

- `base_score`
- `summary`
- `reviewer`
- provider metadata

The frontend should not depend on provider-specific response shapes.
