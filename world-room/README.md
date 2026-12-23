# World Room

A playful, voice-first worldbuilding companion for inventing settings, characters, conflicts, and scene hooks together. The browser runs a `RealtimeAgent` in a `RealtimeSession` using the Agents SDK’s WebRTC transport for low-latency, full-duplex audio.

## Requirements and local setup

- Node.js 20.9+ and npm
- A supported OpenAI Realtime model available to your API project
- A browser with WebRTC and microphone support; mic permissions require localhost or HTTPS

```sh
npm install
cp .env.example .env.local
```

Set `OPENAI_API_KEY` in `.env.local` (never use a `NEXT_PUBLIC_` prefix). Then run:

```sh
npm run dev
```

Open http://localhost:3000 and choose **Enter room**. Approve microphone access. For production, deploy the Next.js app on a Node.js host over HTTPS and put `OPENAI_API_KEY` in the host’s secret manager.

## Architecture

```text
src/app/page.tsx              Browser UI, RealtimeSession lifecycle, transcript and controls
src/lib/agent.ts              RealtimeAgent instructions and RealtimeSession configuration
src/lib/world-room-config.ts  Shared model selection and companion instructions
src/app/api/session/route.ts  Server-only short-lived client secret minting
src/app/styles.css            Responsive interface and visual system
src/app/help.css              Help dialog styling
```

### Client/server boundary

The server route uses the long-lived `OPENAI_API_KEY` to call `POST /v1/realtime/client_secrets`; it returns only the short-lived token, its expiry, and the selected model. Responses are marked `Cache-Control: no-store`. The browser asks for that token after the user starts a session, constructs a `RealtimeSession` with the same model, and connects using `session.connect({ apiKey: value })`. On supported browsers, the SDK’s default WebRTC transport manages microphone capture and model audio playback. The standard key must never appear in client code or logs.

Before exposing the token route to other users, add application authentication, authorization, request throttling, abuse monitoring, privacy/retention controls, and HTTPS. A client secret is a short-lived bearer credential.

## Session behavior

- Model and companion prompt are in `src/lib/world-room-config.ts`; voice, transcription, reasoning, output modalities, and turn detection are in `src/lib/agent.ts`.
- `OPENAI_REALTIME_MODEL` is optional and is returned by the session route so the server-issued client secret and browser `RealtimeSession` use the same model.
- The current model is `gpt-realtime-2.1`; check OpenAI’s [model catalog](https://developers.openai.com/api/docs/models) before changing it.
- Semantic VAD provides natural hands-free turn-taking and interruption. Low reasoning effort helps keep spoken replies responsive.
- Session history updates drive transcript rendering; `sendMessage()` supports typed additions while remaining in the voice conversation.
- `session.mute()` pauses the microphone. `session.close()` ends the connection; the SDK owns WebRTC media lifecycle for its default browser transport.
- The API currently limits a single Realtime session to 60 minutes. Reconnect by starting a fresh session and minting a fresh client secret.
- Use headphones to reduce echo. The app requests microphone permission only after a user action. Permission failures and connection errors show recovery actions.
- For latency diagnosis, inspect time to token, connect/ICE establishment, time to first audio, and interruption response. Keep raw audio and ephemeral credentials out of logs. SDK tracing can be configured through Agents SDK tracing settings; decide this before connection.

## Extend the app

`src/lib/agent.ts` is the place to adjust the companion prompt, voice, model, transcription, and VAD settings. Add Realtime function tools on `worldRoomAgent` when the companion needs a concrete action. Function tools run in the same environment as the session; put privileged logic behind authenticated server routes and validate requests there.

## Validation checklist

### Permissions and connection

- [ ] Microphone permission appears only after pressing Enter room.
- [ ] Denied permission shows a readable error and a working retry path.
- [ ] A valid key connects over browser WebRTC and the status changes to live.
- [ ] Model audio plays; headphones reduce echo and feedback.
- [ ] Mute pauses input and resume restores it.
- [ ] Leave room closes the SDK session; browser mic indicator turns off.
- [ ] Network loss or a rejected connection shows a recoverable error; a fresh session can reconnect.

### Conversation quality

- [ ] Test setting, character, conflict, and scene-hook prompts.
- [ ] Confirm the companion builds on established details, asks a useful follow-up, and keeps turns concise.
- [ ] Interrupt a long response and speak again; confirm natural barge-in behavior.
- [ ] Confirm user and assistant transcripts update from session history.
- [ ] Test silence, pauses, background noise, and a mid-turn change of direction.

### API boundary and runtime

- [ ] With no `OPENAI_API_KEY`, `/api/session` returns a clear server error without exposing credentials.
- [ ] With a valid server key, connect through the UI and confirm only the ephemeral secret reaches the browser.
- [ ] Confirm the standard key is absent from page source, client bundles, and logs.
- [ ] Run `npm run build`, then validate on HTTPS in target browsers.
- [ ] Perform at least one live session against the configured model; a successful page load alone is not API verification.

## Official references

- [Realtime API guide](https://developers.openai.com/api/docs/guides/realtime)
- [Agents SDK voice quickstart](https://openai.github.io/openai-agents-js/guides/voice-agents/quickstart/)
- [Building voice agents and session configuration](https://openai.github.io/openai-agents-js/guides/voice-agents/build/)
- [OpenAI model catalog](https://developers.openai.com/api/docs/models)
