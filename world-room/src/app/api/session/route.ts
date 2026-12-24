import { NextResponse } from "next/server";
import { DEFAULT_REALTIME_MODEL, WORLD_ROOM_INSTRUCTIONS } from "@/lib/world-room-config";

export const runtime = "nodejs";

export async function POST() {
  const key = process.env.OPENAI_API_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!key) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY is not configured on the server." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const model = process.env.OPENAI_REALTIME_MODEL?.trim() || DEFAULT_REALTIME_MODEL;

  try {
    const response = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
      method: "POST",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        session: {
          type: "realtime",
          model,
          instructions: WORLD_ROOM_INSTRUCTIONS,
          audio: {
            input: {
              turn_detection: { type: "semantic_vad" },
              transcription: { model: "gpt-live-transcribe" },
            },
            output: { voice: "marin" },
          },
        },
      }),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      // Avoid reflecting provider response details into a public client route.
      console.error("Realtime client secret creation failed", response.status);
      return NextResponse.json(
        { error: `ভয়েস চালু হয়নি। OpenAI error ${response.status}: ${data?.error?.code || data?.error?.type || "unknown"}` },
        { status: response.status, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (typeof data?.value !== "string") {
      console.error("Realtime client secret response did not contain a value");
      return NextResponse.json(
        { error: "OpenAI returned an invalid session credential." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(
      { value: data.value, expires_at: data.expires_at, model },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Realtime client secret request failed", error instanceof Error ? error.name : "unknown error");
    return NextResponse.json(
      { error: "Could not reach the Realtime API. Please try again." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
