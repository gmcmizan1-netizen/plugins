import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { DEFAULT_REALTIME_MODEL } from "@/lib/world-room-config";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };

export async function POST() {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return NextResponse.json({ error: "GEMINI_API_KEY সার্ভারে নেই।" }, { status: 503, headers });
  const model = process.env.GEMINI_LIVE_MODEL?.trim() || DEFAULT_REALTIME_MODEL;
  try {
    const ai = new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion: "v1alpha" } });
    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime: new Date(Date.now() + 30 * 60_000).toISOString(),
        newSessionExpireTime: new Date(Date.now() + 5 * 60_000).toISOString(),
      },
    });
    return NextResponse.json({ value: token.name, model }, { headers });
  } catch (error) {
    const status = (error as { status?: number }).status ?? 502;
    console.error("Gemini token request failed", status);
    return NextResponse.json({ error: `ভয়েস চালু হয়নি। Gemini error ${status}` }, { status, headers });
  }
}
