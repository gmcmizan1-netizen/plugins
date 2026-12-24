import { RealtimeAgent, RealtimeSession } from "@openai/agents/realtime";
import { DEFAULT_REALTIME_MODEL, WORLD_ROOM_INSTRUCTIONS } from "./world-room-config";

export const worldRoomAgent = new RealtimeAgent({
  name: "World Room Companion",
  voice: "marin",
  instructions: WORLD_ROOM_INSTRUCTIONS,
});

export function createWorldRoomSession(model = DEFAULT_REALTIME_MODEL) {
  return new RealtimeSession(worldRoomAgent, {
    model,
    config: {
      outputModalities: ["audio", "text"],
      reasoning: { effort: "low" },
      audio: {
        input: {
          turnDetection: {
            type: "semantic_vad",
            eagerness: "medium",
            createResponse: true,
            interruptResponse: true,
          },
          transcription: {
            model: "gpt-live-transcribe",
            delay: "low",
            prompt: "The speaker mostly talks in Bangla (Bengali), sometimes English. Worldbuilding conversation about settings, characters, conflicts, and scene ideas.",
            languages: ["bn", "en"],
          },
        },
      },
    },
  });
}
