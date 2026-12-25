import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { prompt, mode } = await req.json();
    if (!prompt || typeof prompt !== "string") {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GEMINI_API_KEY is not configured" }, { status: 500 });
    }

    const ai = new GoogleGenAI({ apiKey });
    const systemPrompt =
      mode === "video"
        ? `You are GMC Ai Video Editor. Convert the user's request (Bangla or English) into JSON:
{
  "filter": CSS filter string like "contrast(135%) saturate(175%) hue-rotate(-15deg)" or "" for original,
  "ratio": number (0 for original, 0.5625 for 9:16 reel/tiktok, 1 for 1:1 square, 1.7777 for 16:9 youtube),
  "speed": number (0.5 for slow-mo, 1 for normal, 1.5 or 2 for fast),
  "muted": boolean,
  "caption": string (only if user asked to add text/caption, else ""),
  "reply": short confirmation in Bangla
}
Return ONLY valid JSON.`
        : `You are GMC Ai Photo Editor. Convert the user's request (Bangla or English) into JSON:
{
  "preset": CSS filter string like "contrast(120%) saturate(85%) sepia(20%)" or "contrast(135%) saturate(175%) hue-rotate(-15deg)" or "brightness(112%) saturate(135%)" or "grayscale(100%) contrast(125%)" or "",
  "caption": string (only if user asked to add text/caption, else ""),
  "reply": short confirmation in Bangla
}
Return ONLY valid JSON.`;

    const res = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `${systemPrompt}\n\nUser request: ${prompt}`,
      config: { responseMimeType: "application/json" },
    });

    const data = JSON.parse(res.text || "{}");
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI edit failed" },
      { status: 500 }
    );
  }
}
