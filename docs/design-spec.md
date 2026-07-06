# URL Sentinel Design Spec

## Product Direction

URL Sentinel is a Chrome/Edge extension MVP for defense-demo scenarios. The first version should feel like a credible security product while clearly labeling mock risk analysis as mock output.

## Design System

- Tone: professional, calm, security-focused.
- Visual language: dark base, teal primary action, restrained violet accent, sharp information hierarchy.
- Components: shadcn/ui primitives with Radix accessibility behavior, Lucide icons, and Framer Motion for small state transitions.
- Layout rule: extension popup first, no dashboard framework, no marketing landing page.

## MVP Scope

- Browser extension frontend scaffold.
- FastAPI backend scaffold.
- Mock URL risk analysis response with a stable provider boundary.
- Demo flow documentation for defense presentation.

## Out of Scope

- Login, payment, cloud sync, account system.
- Real browsing to high-risk URLs.
- Claims that mock output is real model output.
- Direct integration with production model providers in this initialization pass.
