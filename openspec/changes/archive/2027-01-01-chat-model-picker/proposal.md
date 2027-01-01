# Chat Model Picker

## Purpose
Add a chat model picker to the web UI that offers the DevWeft free router's real free models, allows per-chat route and model selection, remembers the last choice per project (localStorage), and preserves the free-only policy.

## Motivation
Users need visibility and control over which model each chat uses, especially for the free router which now offers real models from connected sources. They also want their preferences remembered across sessions.

## Description
- Fetch real models from `GET /v1/router/models` and include them in the router route.
- Allow users to select any route and any model from that route's available models.
- Persist the chosen route and model per project in localStorage.
- Keep the free-only rule (paid/unknown models are refused when active).
- Add helper text under the picker explaining "Auto" and the Connections link.

## Success Metrics
- Router shows real models in picker; `devweft/auto` is first.
- Users can change route/model and the selection persists per project.
- Free-only policy still refuses paid/unknown models.
- Helper text is visible and helpful.
