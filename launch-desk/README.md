# Launch Desk

Launch Desk turns an engineering launch idea into a prioritized release plan, a risk register, an owner checklist, channel-specific copy suggestions, and focused follow-up questions. It is a Next.js full-stack app using the current OpenAI Agents SDK for TypeScript (`@openai/agents`) and the Responses API through the SDK’s OpenAI provider. It does not use Assistants API or Chat Completions.

## Local setup

Requires Node.js 20.9+, npm, and an OpenAI API key with access to the selected model.

```bash
cd launch-desk
npm install
cp .env.example .env.local
```

Set the server-only key in `.env.local`:

```env
OPENAI_API_KEY=your_api_key_here
OPENAI_MODEL=gpt-6.2-sol
```

Keep `.env.local` out of source control. Then run:

```bash
npm run dev
```

Open http://localhost:3000. Set `OPENAI_API_KEY` in your deployment provider’s secret manager and deploy the Next.js app on a Node.js host. The `/api/plan` route requires a streaming-capable deployment with sufficient request duration (up to 120 seconds).

## Architecture

```text
src/app/page.tsx              Responsive brief form, progress UI, SSE reader, plan view
src/app/styles.css            Visual design system and responsive layout
src/app/api/plan/route.ts     Validates request and streams safe progress/text events
src/lib/agent.ts              Launch Desk agent instructions, model, and tool registration
src/lib/tools.ts              Task extraction, readiness rubric, owner checklist, channel copy
tests/tools.test.ts           Vitest placeholder for adding deterministic tool tests
```

### Client/server boundary

The browser collects the launch inputs and reads a Server-Sent Events stream from `/api/plan`. The server validates the brief and runs the Agents SDK agent with local function tools. `OPENAI_API_KEY`, tool execution, and raw SDK events stay server-side. The route forwards only approved progress labels and model text deltas; it does not expose tool arguments/results. SDK tracing is enabled by default in Node runtimes. Add authentication, user authorization, rate limits, privacy/retention controls, and request-size limits before making this public.

## Agent and tool patterns

The agent is defined in `src/lib/agent.ts`. It has explicit guidance to make assumptions visible, identify unknowns, avoid inventing claims or owners, and still return a draft alongside high-impact questions.

`src/lib/tools.ts` contains four tools:

- `extract_launch_tasks`: creates prioritized tasks and recognizes migration-specific work.
- `check_launch_readiness`: scores scope, QA, operations, communications, and timeline signals, returning gaps.
- `generate_owner_checklist`: converts tasks into owner/status items and marks broad roles needing named owners.
- `draft_channel_copy`: sets channel-specific copy direction and anchors it to provided brief language.

To add a tool, define a Zod schema and `tool({ name, description, parameters, execute })` in `tools.ts`, register it with the agent, and add an allowlisted progress message in the SSE route. Keep tools deterministic where possible and test their outputs without live model requests.

## Streaming and tracing

The route calls `run(agent, input, { stream: true })`, iterates SDK events, maps function `tool_called` events to UI progress, forwards Responses `response.output_text.delta` text as SSE, awaits `stream.completed`, and sends a terminal event. Raw SDK events stay on the server because they can include tool arguments and results. The SDK’s built-in traces include model and tool steps in supported environments; configure the Agents SDK tracing environment/settings for your organization and avoid adding secrets or unnecessary user data to traces.

## Validation checklist

### Agent behavior

- [ ] With a minimal brief, it returns a useful draft and asks only decision-relevant follow-ups.
- [ ] It does not invent launch dates, named owners, product claims, metrics, or customer proof.
- [ ] Risk entries include likelihood, impact, mitigation, and a trigger; unknowns remain explicit.
- [ ] It uses readiness gaps and task outputs in the final plan.
- [ ] With migration, security, or rollout constraints, the tasks and risks reflect those signals.

### Frontend flow

- [ ] Brief and audience are required; optional date, constraints, assets, and channels are accepted.
- [ ] Submit shows progress states as the SSE stream arrives and disables repeat submission.
- [ ] Model text renders incrementally; errors show a retry action.
- [ ] Test responsive layout on desktop and narrow mobile widths.
- [ ] Copy plan uses clipboard when browser permission is available.

### Tool outputs

- [ ] Task extractor returns P0/P1 priorities, owners/roles, and relative due dates.
- [ ] Readiness score matches the rubric’s five checks and missing evidence is flagged.
- [ ] Checklist items have stable IDs, statuses, and explicit broad-owner flags.
- [ ] Copy suggestions remain grounded in brief content and selected channels.

### Live streamed verification (required before release)

With a valid server-side key, run the app and post a representative brief through the local API route. Read the response as SSE until both a `tool_progress` event and a `text_delta` event arrive, then confirm a terminal `done` event. Example:

```bash
curl -N http://localhost:3000/api/plan \
  -H 'Content-Type: application/json' \
  -d '{"product":"Atlas API v2","brief":"A versioned API release with a safer key rotation workflow and migration guide.","audience":"Platform engineers","launchDate":"2026-09-10","constraints":"Keep existing clients working; gradual rollout only.","assets":["migration guide","demo"],"channels":["Release notes","Email"]}'
```

Do not treat a healthy Next.js server or unit tests as proof the live model call works. The verification must observe tool progress, a model text delta, and completion in the streamed API response. Ensure the server process has network access to the OpenAI API.

## Model and prompt tuning

`OPENAI_MODEL` selects the Responses model; the default `gpt-6.2-sol` is the current everyday-work model listed in OpenAI’s [models guide](https://developers.openai.com/api/docs/models). Change it after checking the current catalog and evaluating latency, quality, and cost for representative briefs. Agent instructions live in `src/lib/agent.ts`; tool schemas and business logic live in `src/lib/tools.ts`. Keep the progress labels in the route aligned with tool names.

## Official references

- [OpenAI Agents SDK for TypeScript](https://openai.github.io/openai-agents-js/)
- [Streaming agent runs](https://openai.github.io/openai-agents-js/guides/streaming/)
- [Agents SDK tools](https://openai.github.io/openai-agents-js/guides/tools/)
- [Tracing](https://openai.github.io/openai-agents-js/guides/tracing/)
- [OpenAI model catalog](https://developers.openai.com/api/docs/models)
