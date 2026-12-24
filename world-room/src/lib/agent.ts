import { GoogleGenAI, Modality, type LiveServerMessage, type Session } from "@google/genai";
import { WORLD_ROOM_INSTRUCTIONS } from "./world-room-config";

export type Line = { role: "you" | "room"; text: string };

export function createWorldRoomSession(model: string) {
  const handlers: Record<string, (data?: any) => void> = {};
  const emit = (name: string, data?: unknown) => handlers[name]?.(data);
  const lines: Line[] = [];
  let live: Session | undefined, mic: MediaStream | undefined, input: AudioContext | undefined, output: AudioContext | undefined;
  let muted = false, closed = false, nextTime = 0, turnOpen = false;
  const playing = new Set<AudioBufferSourceNode>();

  const add = (role: Line["role"], text: string) => {
    const last = lines[lines.length - 1];
    if (turnOpen && last?.role === role) lines[lines.length - 1] = { role, text: last.text + text };
    else lines.push({ role, text });
    turnOpen = true;
    emit("history_updated", [...lines]);
  };
  const hush = () => { playing.forEach((node) => node.stop()); playing.clear(); nextTime = 0; };
  const play = (data: string) => {
    if (!output) return;
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const pcm = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
    const buffer = output.createBuffer(1, pcm.length, 24000);
    buffer.getChannelData(0).set(Float32Array.from(pcm, (v) => v / 32768));
    const node = output.createBufferSource();
    node.buffer = buffer;
    node.connect(output.destination);
    nextTime = Math.max(nextTime, output.currentTime);
    node.start(nextTime);
    nextTime += buffer.duration;
    playing.add(node);
    node.onended = () => { playing.delete(node); if (!playing.size) emit("agent_end"); };
    emit("audio_start");
  };
  const receive = (message: LiveServerMessage) => {
    const content = message.serverContent;
    if (!content) return;
    if (content.interrupted) { hush(); turnOpen = false; emit("audio_interrupted"); }
    if (content.inputTranscription?.text) add("you", content.inputTranscription.text);
    if (content.outputTranscription?.text) add("room", content.outputTranscription.text);
    for (const part of content.modelTurn?.parts ?? []) if (part.inlineData?.data) play(part.inlineData.data);
    if (content.turnComplete) turnOpen = false;
  };
  const close = () => {
    closed = true;
    hush();
    mic?.getTracks().forEach((track) => track.stop());
    void input?.close(); void output?.close();
    live?.close();
  };

  return {
    on(name: string, handler: (data?: any) => void) { handlers[name] = handler; },
    async connect({ apiKey }: { apiKey: string }) {
      mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      input = new AudioContext({ sampleRate: 16000 });
      output = new AudioContext({ sampleRate: 24000 });
      await Promise.all([input.resume(), output.resume()]);
      const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1alpha" } });
      live = await ai.live.connect({
        model,
        config: { responseModalities: [Modality.AUDIO], systemInstruction: WORLD_ROOM_INSTRUCTIONS, inputAudioTranscription: {}, outputAudioTranscription: {} },
        callbacks: {
          onmessage: receive,
          onerror: (event) => { if (!closed) emit("error", event.message); },
          onclose: (event) => { if (!closed) emit("error", event.reason || `code ${event.code}`); },
        },
      });
      const processor = input.createScriptProcessor(2048, 1, 1);
      processor.onaudioprocess = (event) => {
        if (muted || closed) return;
        const samples = event.inputBuffer.getChannelData(0);
        const pcm = Int16Array.from(samples, (v) => Math.max(-1, Math.min(1, v)) * 32767);
        const data = btoa(String.fromCharCode(...new Uint8Array(pcm.buffer)));
        live?.sendRealtimeInput({ audio: { data, mimeType: "audio/pcm;rate=16000" } });
      };
      input.createMediaStreamSource(mic).connect(processor);
      processor.connect(input.destination);
    },
    sendMessage(text: string) { turnOpen = false; add("you", text); turnOpen = false; live?.sendRealtimeInput({ text }); },
    mute(value: boolean) { muted = value; if (value) live?.sendRealtimeInput({ audioStreamEnd: true }); },
    sendFrame(data: string) { if (!closed) live?.sendRealtimeInput({ video: { data, mimeType: "image/jpeg" } }); },
    close,
  };
}
