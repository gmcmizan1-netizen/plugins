## Decision

**There is no Responses API implementation to migrate in the current checkout.** Launch Desk’s README describes a streamed `/api/plan` route, but the route and page are absent. Its checked-in agent definition already uses the Agents SDK, registers four tools, and selects `gpt-6.2-sol`; there is no checked-in `openai.responses.create()` call to replace.

So the practical recommendation is **not to start a migration yet**. First restore or locate the missing Launch Desk request path and verify what it actually uses. If that path is a direct Responses implementation that orchestrates the four tools, migrating that server workflow to the Agents SDK is likely justified. Keep World Room on its existing Realtime architecture.

OpenAI’s current guidance frames Responses as the direct-control API and the Agents SDK as the runtime for reusable agents, application-defined tools, and orchestration. Launch Desk’s task planning and tool workflow fit the latter if they are implemented as described. [Agents and runtime comparison](https://developers.openai.com/api/docs/guides/agents) · [Models catalog](https://developers.openai.com/api/docs/models)

## What is present

| Area | Checked-in state |
|---|---|
| Launch Desk request flow | No `src/app/page.tsx` or `src/app/api/plan/route.ts`. The README describes a browser SSE client and server-side streaming agent run, but neither implementation is present. |
| Launch Desk prompt/model | [agent.ts](/data/data/com.termux/files/home/plugins/launch-desk/src/lib/agent.ts) defines one “Launch Desk planner” agent, its detailed plan instructions, and an `OPENAI_MODEL` default of `gpt-6.2-sol`. |
| Launch Desk tools | [tools.ts](/data/data/com.termux/files/home/plugins/launch-desk/src/lib/tools.ts) defines four deterministic local tools: task extraction, readiness scoring, owner checklist generation, and channel-copy direction. Their inputs use Zod; the code does not define an agent final-output schema. |
| Launch Desk streaming/state | Not present in source. The README claims SDK events are transformed into safe progress/text SSE events, but that cannot be confirmed. No conversation/session persistence is visible. |
| Launch Desk tests | [tools.test.ts](/data/data/com.termux/files/home/plugins/launch-desk/tests/tools.test.ts) only asserts a documentation placeholder string. It does not execute tools, an agent, an API route, or a stream. |
| World Room | Already uses `RealtimeAgent` and `RealtimeSession` with WebRTC for voice in [page.tsx](/data/data/com.termux/files/home/plugins/world-room/src/app/page.tsx) and [agent.ts](/data/data/com.termux/files/home/plugins/world-room/src/lib/agent.ts). It is not a Responses API workflow and should remain on Realtime. |

No handoffs or agent-to-agent workflow are present in Launch Desk. There is no visible Responses API state chaining, `previous_response_id`, conversation storage, built-in Responses tool, or direct SDK call in the app source.

## Scoped migration plan, if the missing route is confirmed to use Responses

1. **Recover and document the real Launch Desk path.** Locate the intended page and `/api/plan` route or confirm they need to be rebuilt. Establish the exact request fields, response/SSE events, error behavior, and whether state is intentionally one-shot.
2. **Capture current behavior before replacing the runtime.** Add deterministic tests for the four tools and representative plans. Record the current prompt, expected user-visible plan format, and stream event contract.
3. **Keep the UI contract stable.** Preserve the form fields, progress labels, incremental text display, completion/error states, and retry affordance. Treat the browser SSE contract as a compatibility boundary.
4. **Use one server-side Agents SDK agent and runner for the planning workflow.** Register the existing local tools and run the agent with streaming. Translate only allowlisted tool-progress events and text deltas into the existing SSE contract; keep raw SDK events, tool arguments, and tool results on the server. OpenAI’s Responses streaming API also provides typed incremental events, so the migration should preserve UX rather than assume SDK streaming is automatically faster. [Streaming Responses](https://developers.openai.com/api/docs/guides/streaming-responses)
5. **Keep tools deterministic and local.** The current tool functions are rule-based application logic. Agents SDK adds value by managing the model/tool loop and stream orchestration; it does not require adding handoffs or hosted tools.
6. **Adopt structured final output only after checking the UI contract.** If the restored UI consumes a stable object, define and validate an output schema. If it renders free-form Markdown, keep that behavior initially and add a schema only as a separate, tested product change.
7. **Add tracing deliberately.** Use SDK tracing to diagnose model/tool steps only after deciding data retention and redaction rules. Avoid recording secrets or unnecessary user brief content. Tracing is useful for failures and latency attribution, but adds an observability and privacy surface.
8. **Upgrade the Agents SDK separately.** Launch Desk pins a very old range (`^0.4.0`) while World Room uses `^0.23.1`. Review release notes and runtime support, then upgrade in a separate change from the orchestration migration to make failures easier to isolate.

**Leave on Responses API:** Any simple, single-call utility that does not need the tool loop, reusable agent configuration, or orchestration can remain a direct Responses call. There is no evidence of such a utility in this checkout, so no hybrid boundary can be specified more precisely yet.

**Leave on Realtime:** World Room’s low-latency, full-duplex audio, interruption, and microphone session handling. Replacing it with a text-oriented Responses flow would change the product behavior. The Realtime guide specifically describes browser WebRTC sessions with ephemeral credentials for voice agents. [Realtime API guide](https://developers.openai.com/api/docs/guides/realtime)

## Model and architecture notes

- **Launch Desk:** `gpt-6.2-sol` is a reasonable current baseline. OpenAI lists it as a balance of intelligence and cost; evaluate GPT-6 Luna for lower-cost, high-volume use or GPT-6.3 Astra for difficult planning cases only if representative evaluations show a meaningful benefit. [Models catalog](https://developers.openai.com/api/docs/models)
- **Tools:** The four existing tools fit application-owned functions. Don’t introduce handoffs unless product scope grows to distinct specialists with independently managed instructions or authority boundaries.
- **State:** The described plan request appears to be one-shot, so an SDK session is not needed unless the product requires follow-up turns that retain prior plans. Decide that as a product behavior before adding persistence.
- **Streaming:** Agents SDK can orchestrate streamed agent/tool steps, but the route must explicitly filter and map events. Keep tool details private and ensure cancellation and stream failures reach the UI as terminal states.
- **Cost and latency:** Before changing models or adding caching, measure representative plan latency, tool count, output length, and cost. The prompt/tools are mostly static, but caching benefit depends on actual request volume and token profile.

## Rollback notes

Keep the public API/SSE schema unchanged during migration. If the restored Responses implementation exists, preserve it behind a temporary server-side runtime switch or retain a clean revert point until parity checks pass. Roll back the orchestration layer independently of tool logic and UI changes. Don’t deploy both paths without a clear traffic switch and cost monitoring.

## Validation checklist

- [ ] Confirm the missing Launch Desk route/page source and compare its real behavior with README claims.
- [ ] Unit-test each tool’s inputs, outputs, edge cases, and deterministic behavior.
- [ ] Use a scripted/fake model to verify tool-call sequencing and final output without API access.
- [ ] Check the streaming contract: progress events, text deltas, one terminal completion, and recoverable error behavior.
- [ ] Test client cancellation and server cleanup; confirm no raw tool arguments/results or API key appear in SSE or logs.
- [ ] Compare old and new implementations on a fixed set of briefs for factual grounding, completeness, formatting, latency, and cost.
- [ ] Run app tests and production builds; then run a live local request with `OPENAI_API_KEY` and verify the full SSE response.
- [ ] Confirm World Room still uses Realtime/WebRTC and that no migration changes its voice UX.

**Summary:** No migration is warranted from the code currently present because Launch Desk’s Responses request path is missing and its checked-in agent is already Agents SDK-based. Restore or locate that path first; if it is a direct Responses tool loop, migrate just the server orchestration to Agents SDK while preserving the UI stream contract. Keep World Room on Realtime.
