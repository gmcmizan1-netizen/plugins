"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines, CircleHelp, Headphones, LoaderCircle, Mic, Plus, Radio, Sparkles, Volume2, X } from "lucide-react";
import { createWorldRoomSession } from "@/lib/agent";
import type { RealtimeSession } from "@openai/agents/realtime";

type Line = { role: "you" | "room"; text: string };
type Status = "idle" | "connecting" | "live" | "error";
const seeds = ["A city built inside a sleeping giant", "A lighthouse that shines into other timelines", "A desert where people trade their shadows"];

function transcriptFromHistory(history: RealtimeSession["history"]): Line[] {
  const lines: Line[] = [];
  for (const item of history) {
    if (item.type !== "message" || (item.role !== "user" && item.role !== "assistant")) continue;
    const text = item.content.map((part) => "text" in part ? part.text : "transcript" in part ? part.transcript : "").filter(Boolean).join(" ").trim();
    if (text) lines.push({ role: item.role === "user" ? "you" : "room", text });
  }
  return lines;
}

export default function Home() {
  const [status, setStatus] = useState<Status>("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const [draft, setDraft] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const sessionRef = useRef<RealtimeSession | null>(null);

  useEffect(() => () => {
    const session = sessionRef.current;
    sessionRef.current = null;
    session?.close();
  }, []);

  const stop = () => {
    const session = sessionRef.current;
    sessionRef.current = null;
    session?.close();
    setStatus("idle"); setMuted(false); setSpeaking(false);
  };

  const resetWorld = () => {
    stop();
    setLines([]);
    setDraft("");
    setError("");
  };

  const connect = async () => {
    setError(""); setStatus("connecting");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Microphone access needs HTTPS or localhost in a supported browser.");
      const tokenResponse = await fetch("/api/session", { method: "POST" });
      const credentials = await tokenResponse.json().catch(() => null) as { value?: string; model?: string; error?: string } | null;
      if (!tokenResponse.ok) throw new Error(credentials?.error || "Session setup failed.");
      if (!credentials?.value || !credentials.model) throw new Error("The server returned incomplete session details.");
      const session = createWorldRoomSession(credentials.model);
      sessionRef.current = session;
      session.on("history_updated", (history) => setLines(transcriptFromHistory(history)));
      session.on("audio_start", () => setSpeaking(true));
      session.on("audio_interrupted", () => setSpeaking(false));
      session.on("agent_end", () => setSpeaking(false));
      session.on("error", () => {
        if (sessionRef.current !== session) return;
        sessionRef.current = null;
        session.close();
        setSpeaking(false);
        setMuted(false);
        setError("The live connection hit a snag. Reconnect to try again.");
        setStatus("error");
      });
      await session.connect({ apiKey: credentials.value });
      setStatus("live");
    } catch (reason) {
      const session = sessionRef.current;
      sessionRef.current = null;
      session?.close();
      setError(reason instanceof Error ? reason.message : "Unable to start the room."); setStatus("error");
    }
  };

  const sendText = (text: string) => {
    const clean = text.trim(); if (!clean || status !== "live" || !sessionRef.current) return;
    try {
      sessionRef.current.sendMessage(clean);
      setDraft("");
    } catch {
      const session = sessionRef.current;
      sessionRef.current = null;
      session?.close();
      setSpeaking(false);
      setMuted(false);
      setError("That thought could not be sent. Reconnect and try again.");
      setStatus("error");
    }
  };
  const toggleMute = () => {
    const next = !muted;
    try {
      sessionRef.current?.mute(next);
      setMuted(next);
    } catch {
      const session = sessionRef.current;
      sessionRef.current = null;
      session?.close();
      setSpeaking(false);
      setMuted(false);
      setError("Microphone control failed. Reconnect to restore the session.");
      setStatus("error");
    }
  };
  return <main className="app-shell">
    <header className="topbar"><a className="brand" href="#home" aria-label="World Room home"><span className="brand-mark"><Radio size={19}/></span><span>world<span className="brand-light">room</span></span></a><span className="top-note"><span className="live-dot"/> A small room for big worlds</span><button className="help-button" title="About World Room" aria-label="About World Room" aria-expanded={helpOpen} onClick={() => setHelpOpen(true)}><CircleHelp size={18}/></button></header>
    <div className="workspace">
      <aside className="sidebar"><div className="side-heading">YOUR WORLDS <button className="icon-button" aria-label="New world" onClick={resetWorld}><Plus size={16}/></button></div><div className="world-row active" aria-current="true"><span className="world-symbol">✳</span><span><b>Untitled world</b><small>Just beginning</small></span><span className="row-more">···</span></div><div className="sidebar-bottom"><span className="avatar">W</span><span><b>Worldbuilder</b><small>Guest session</small></span></div></aside>
      <section className="room" id="home"><div className="room-top"><span className="room-title"><span className="tiny-orbit"/> THE WORLD ROOM</span><button className="quiet-button" onClick={resetWorld}><Plus size={15}/> Fresh canvas</button></div>
        <div className="stage"><div className={`orb ${status === "live" ? "orb-live" : ""} ${status === "connecting" ? "orb-loading" : ""}`}><div className="orb-inner"><span className="orb-glyph">✳</span></div><div className="orb-ring ring-one"/><div className="orb-ring ring-two"/><div className="orb-spark spark-one"/><div className="orb-spark spark-two"/></div>
          <div className="stage-copy"><h1>{status === "live" ? speaking ? "The room is speaking." : "The room is yours." : status === "connecting" ? "Opening the door…" : "Nothing exists yet."}</h1><p>{status === "live" ? "Say the first thing that comes to mind. We’ll build from there." : status === "connecting" ? "Warming up a voice and finding a little quiet." : "A voice, an idea, a place that wasn’t there before."}</p></div>
          {lines.length === 0 && status === "idle" && <div className="seed-list">{seeds.map((seed) => <button key={seed} className="seed" onClick={() => setDraft(seed)}><Sparkles size={14}/>{seed}<span>↗</span></button>)}</div>}
          {lines.length > 0 && <div className="transcript" aria-live="polite">{lines.map((line, index) => <article className={`transcript-line ${line.role}`} key={`${index}-${line.text}`}><span className="speaker">{line.role === "you" ? "YOU" : "ROOM"}</span><p>{line.text}</p></article>)}</div>}
          {error && <div className="error-message" role="alert">{error}<button onClick={() => {setError("");setStatus("idle");}} aria-label="Dismiss"><X size={14}/></button></div>}
        </div>
        <div className="composer-wrap"><div className={`composer ${status === "live" ? "composer-live" : ""}`}><button className={`mic-button ${status === "live" && !muted ? "mic-on" : ""}`} title={status === "live" ? muted ? "Resume microphone" : "Pause microphone" : "Start voice conversation"} onClick={status === "live" ? toggleMute : connect} disabled={status === "connecting"}>{status === "connecting" ? <LoaderCircle className="spin" size={19}/> : status === "live" && !muted ? <AudioLines size={19}/> : <Mic size={19}/>}</button><input value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") sendText(draft); }} placeholder={status === "live" ? "Add a thought, or just speak…" : "Plant a first idea…"} aria-label="Worldbuilding idea"/><button className="send-button" onClick={() => status === "live" ? sendText(draft) : connect()} disabled={status === "connecting"}>{status === "live" ? "Send ↗" : status === "error" ? "Reconnect ↗" : "Enter room ↗"}</button></div><div className="composer-footer"><span><Headphones size={13}/> Voice works best with headphones</span><button onClick={status === "live" ? stop : connect} className="session-link">{status === "live" ? "Leave room" : status === "error" ? "Try again" : "Start with voice"}</button></div></div>
      </section>
      <aside className="right-rail"><div className="rail-block"><div className="rail-label">ROOM STATUS</div><div className="status-box"><span className={`status-light ${status}`}/><span><b>{status === "live" ? "Live and listening" : status === "connecting" ? "Connecting" : status === "error" ? "Needs a reconnect" : "Waiting for a spark"}</b><small>{status === "live" ? muted ? "Mic paused" : "Your companion is here" : "Your next world is one idea away"}</small></span></div></div><div className="rail-block"><div className="rail-label">A FEW PLACES TO BEGIN</div><div className="prompt-card"><span className="prompt-art art-sun">☼</span><div><b>Start with a place</b><p>What does this world feel like under your feet?</p></div></div><div className="prompt-card"><span className="prompt-art art-eye">◉</span><div><b>Give it a secret</b><p>What does everyone know, but no one says?</p></div></div><div className="prompt-card"><span className="prompt-art art-flame">✹</span><div><b>Make something collide</b><p>Who wants something the world won’t allow?</p></div></div></div><div className="rail-note"><Volume2 size={15}/><p>Talk naturally. You can interrupt, change direction, or let a strange idea wander.</p></div></aside>
    </div><footer className="footer"><span>WORLD ROOM <span className="footer-sep">/</span> A COLLABORATIVE IMAGINATION SPACE</span><span><span className="footer-dot"/> READY WHEN YOU ARE</span></footer>
    {helpOpen && <div className="help-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setHelpOpen(false); }}><section className="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title"><button className="help-close" onClick={() => setHelpOpen(false)} aria-label="Close help"><X size={17}/></button><span className="world-symbol">✳</span><h2 id="help-title">A world starts with one detail.</h2><p>Choose a seed, enter the room, then speak naturally. World Room will help you shape a place, its people, and the trouble waiting there. You can interrupt at any time or type a thought instead.</p><button className="send-button" onClick={() => setHelpOpen(false)}>Got it</button></section></div>}
  </main>;
}
