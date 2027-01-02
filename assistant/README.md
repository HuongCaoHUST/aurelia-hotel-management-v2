# Gemini Live Assistant

This copy of `realtime/` runs as the `assistant` Docker service. The only Gemini key source is the repository root `.env`; Compose passes `GEMINI_API_KEY` to the server container and never to the browser.

The app is available at `/assistant/`. The microphone WebSocket is proxied through `/assistant/ws/live` and device state through `/assistant/api/devices`.

Set `GEMINI_API_KEY` in the root `.env`, then start the local stack with `docker compose up -d --build`. For the deployment stack, the same key belongs in the root deployment `.env`; the workflow publishes `aurelia-assistant:latest` with the other services.
