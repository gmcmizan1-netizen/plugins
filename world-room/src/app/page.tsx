"use client";

import "./hacker-jarvis.css";
import { useEffect, useRef, useState } from "react";
import { AudioLines, CircleHelp, Headphones, LoaderCircle, Mic, Plus, Sparkles, X } from "lucide-react";
import Camera from "./camera";
import { createWorldRoomSession, type Line } from "@/lib/agent";

type Status = "idle" | "connecting" | "live" | "error";
const seeds = ["A city built inside a sleeping giant", "A lighthouse that shines into other timelines", "A desert where people trade their shadows"];

export default function Home() {
  const [status, setStatus] = useState<Status>("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const [draft, setDraft] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [creatorMode, setCreatorMode] = useState(true);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("gmc_creator_mode");
      if (saved !== null) setCreatorMode(saved === "true");
    } catch {}
  }, []);
  const toggleCreatorMode = () => {
    const next = !creatorMode;
    setCreatorMode(next);
    try { localStorage.setItem("gmc_creator_mode", String(next)); } catch {}
    if (status === "live" && sessionRef.current) {
      sessionRef.current.sendMessage(next ? "[System Note: Your creator জিএমসি মিজান ভাই is speaking now.]" : "[System Note: A guest user is speaking now, not Mizan.]");
    }
  };
  const sessionRef = useRef<ReturnType<typeof createWorldRoomSession> | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [attachment, setAttachment] = useState<{ url: string; type: "image" | "video"; name: string } | null>(null);
  const [outputUrl, setOutputUrl] = useState<string>("");
  const [popupImage, setPopupImage] = useState<{ url: string; name: string } | null>(null);
  const applyQuickOutputFilter = (filterCss: string) => {
    if (!attachment || attachment.type !== "image") return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.filter = filterCss;
        ctx.drawImage(img, 0, 0);
        setOutputUrl(c.toDataURL("image/png"));
      }
    };
    img.src = attachment.url;
  };
  const clearAttachment = () => {
    if (attachment?.url) URL.revokeObjectURL(attachment.url);
    setAttachment(null);
    setOutputUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };
  const sendImageFile = (file: File) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const b64 = c.toDataURL("image/jpeg", 0.85).split(",")[1];
        if (b64 && sessionRef.current) sessionRef.current.sendFrame(b64);
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };
  const sendVideoFile = (file: File) => {
    const vid = document.createElement("video");
    const url = URL.createObjectURL(file);
    vid.muted = true;
    vid.playsInline = true;
    vid.src = url;
    vid.onloadeddata = () => { vid.currentTime = Math.min(0.5, vid.duration / 2 || 0); };
    vid.onseeked = () => {
      const scale = Math.min(1, 768 / Math.max(vid.videoWidth || 768, vid.videoHeight || 768));
      const c = document.createElement("canvas");
      c.width = Math.round((vid.videoWidth || 640) * scale);
      c.height = Math.round((vid.videoHeight || 360) * scale);
      const ctx = c.getContext("2d");
      if (ctx) {
        ctx.drawImage(vid, 0, 0, c.width, c.height);
        const b64 = c.toDataURL("image/jpeg", 0.8).split(",")[1];
        if (b64 && sessionRef.current) sessionRef.current.sendFrame(b64);
      }
      URL.revokeObjectURL(url);
    };
  };
  const handleFileSelect = (file?: File) => {
    if (!file) return;
    const isVideo = file.type.startsWith("video/");
    const previewUrl = URL.createObjectURL(file);
    if (attachment?.url) URL.revokeObjectURL(attachment.url);
    setAttachment({ url: previewUrl, type: isVideo ? "video" : "image", name: file.name });
    setOutputUrl(isVideo ? "" : previewUrl);
    if (!isVideo) setPopupImage({ url: previewUrl, name: file.name });
    if (status === "live" && sessionRef.current) {
      if (isVideo) sendVideoFile(file);
      else sendImageFile(file);
    }
  };
  useEffect(() => {
    try {
      const saved = localStorage.getItem("gmc_ai_history");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length) setLines(parsed);
      }
    } catch {}
  }, []);
  useEffect(() => {
    try {
      if (lines.length) localStorage.setItem("gmc_ai_history", JSON.stringify(lines));
    } catch {}
  }, [lines]);
  useEffect(() => { if (lines.length) endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [lines]);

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
    setLines([]); try { localStorage.removeItem("gmc_ai_history"); } catch {}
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
      session.on("history_updated", (history) => setLines(history));
      session.on("audio_start", () => setSpeaking(true));
      session.on("audio_interrupted", () => setSpeaking(false));
      session.on("agent_end", () => setSpeaking(false));
      session.on("error", (detail) => {
        if (sessionRef.current !== session) return;
        sessionRef.current = null;
        session.close();
        setSpeaking(false);
        setMuted(false);
        setError(`সংযোগ কেটে গেছে: ${detail}`);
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

  const [isDragging, setIsDragging] = useState(false);
  const [roomDrops, setRoomDrops] = useState<Array<{ id: number; url: string; name: string; type: string; caption?: string }>>([]);

  const toPermanentMediaUrl = (url: string, isImage: boolean): Promise<string> =>
    new Promise((resolve) => {
      if (!isImage) {
        fetch(url)
          .then((r) => r.blob())
          .then((blob) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : url);
            reader.onerror = () => resolve(url);
            reader.readAsDataURL(blob);
          })
          .catch(() => resolve(url));
        return;
      }
      const img = new window.Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const maxW = 1024;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL("image/jpeg", 0.85));
            return;
          }
        } catch {}
        resolve(url);
      };
      img.onerror = () => resolve(url);
      img.src = url;
    });

  const handleRoomDrop = (file: File) => {
    const isImg = file.type.startsWith("image/");
    const isVid = file.type.startsWith("video/");
    if (!isImg && !isVid) return;
    if (status !== "live") {
      handleFileSelect(file);
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const rawUrl = typeof reader.result === "string" ? reader.result : "";
      if (!rawUrl) return;
      const permUrl = isImg ? await toPermanentMediaUrl(rawUrl, true) : rawUrl;
      setRoomDrops((prev) => [
        ...prev,
        { id: Date.now(), url: permUrl, name: file.name, type: isImg ? "image" : "video" },
      ]);
      if (status === "live" && sessionRef.current) {
        if (isImg) sessionRef.current.sendFrame(permUrl);
        sessionRef.current.sendMessage(`আমি রুমের স্ক্রিনে একটি ${isImg ? "ছবি" : "ভিডিও"} (${file.name}) ড্রপ করেছি।`);
      }
    };
    reader.readAsDataURL(file);
  };

  const dropHandlerRef = useRef<(file: File) => void>(() => {});
  dropHandlerRef.current = handleRoomDrop;

  useEffect(() => {
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
      setIsDragging(true);
    };
    const onDragLeave = (e: DragEvent) => {
      if (e.relatedTarget === null) setIsDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const f = e.dataTransfer?.files?.[0];
      if (f) dropHandlerRef.current(f);
    };
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  const sendText = async (text: string) => {
    const clean = text.trim();
    const hasAttachment = Boolean(attachment);
    if ((!clean && !hasAttachment) || status !== "live" || !sessionRef.current) return;
    try {
      if (attachment) {
        const permUrl = await toPermanentMediaUrl(attachment.url, attachment.type === "image");
        if (attachment.type === "image") {
          sessionRef.current.sendFrame(permUrl);
        }
        setRoomDrops((prev) => [
          ...prev,
          { id: Date.now(), url: permUrl, name: attachment.name, type: attachment.type, caption: clean || undefined },
        ]);
        const sentName = attachment.name;
        const sentType = attachment.type;
        clearAttachment();
        sessionRef.current.sendMessage(clean || `আমি একটি ${sentType === "image" ? "ছবি" : "ভিডিও"} (${sentName}) পাঠিয়েছি।`);
        setDraft("");
        return;
      }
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
  const statusText = status === "live" ? muted ? "Mic paused" : speaking ? "Speaking" : "Listening" : status === "connecting" ? "Connecting" : status === "error" ? "Reconnect needed" : "Ready";

  return <main className="app-shell">
    <header className="topbar"><a className="brand" href="#home" aria-label="GMC AI home"><span className="brand-mark" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="6" width="16" height="13" rx="3"/><path d="M12 2v4"/><circle cx="12" cy="2" r="1"/><path d="M2 12h2"/><path d="M20 12h2"/><circle cx="9" cy="11" r="1.5" fill="currentColor"/><circle cx="15" cy="11" r="1.5" fill="currentColor"/><path d="M9 15.5h6"/></svg></span><span>GMC Ai<span className="brand-light"> এআই</span></span></a><span className="status-pill" role="status"><span className={`status-light ${status}`}/>{statusText}</span><a className="icon-button" href="/edit" aria-label="ছবি এডিটর" style={{ textDecoration: "none" }}>🖼️</a><a className="icon-button" href="/video" aria-label="ভিডিও এডিটর" style={{ textDecoration: "none" }}>🎬</a><button className="icon-button mobile-only" aria-label="New world" onClick={resetWorld}><Plus size={18}/></button><button className="icon-button" aria-label="About GMC AI" aria-expanded={helpOpen} onClick={() => setHelpOpen(true)}><CircleHelp size={18}/></button></header>
    <div className="workspace">
      <aside className="sidebar"><nav><button className="nav-item primary" onClick={resetWorld}><Plus size={18}/> New world</button><button className="nav-item" onClick={status === "live" ? stop : connect} disabled={status === "connecting"}><Mic size={18}/> {status === "live" ? "End voice" : "Voice chat"}</button><button className="nav-item" onClick={() => setHelpOpen(true)}><CircleHelp size={18}/> Help</button></nav><p className="sidebar-note"><Headphones size={16}/> Voice works best with headphones.</p></aside>
      <section className={`room ${lines.length ? "has-chat" : ""}`} id="home">
        <div className="stage"><div className={`orb ${status === "live" ? "orb-live" : ""} ${status === "connecting" ? "orb-loading" : ""}`}><div className="orb-inner"><div className={`gmc-hacker-core ${speaking ? "is-talking" : ""} ${status === "live" ? "is-live" : ""}`}>
  <svg viewBox="0 0 320 170" className="gmc-logo-svg" aria-label="GMC AI Core">
    <defs>
      <filter id="hackerGlow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="2.5" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>

    {/* Jarvis Rotating HUD Rings */}
    <circle cx="160" cy="85" r="76" fill="none" stroke="#00ff66" strokeOpacity="0.18" strokeWidth="1" strokeDasharray="6 6" className="hud-ring-cw" />
    <circle cx="160" cy="85" r="64" fill="none" stroke="#00ff66" strokeOpacity="0.28" strokeWidth="1.2" strokeDasharray="18 10 4 10" className="hud-ring-ccw" />

    {/* Coding Frame & Brackets */}
    <path d="M36 56 L18 85 L36 114" fill="none" stroke="#00ff66" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" filter="url(#hackerGlow)" />
    <path d="M284 56 L302 85 L284 114" fill="none" stroke="#00ff66" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" filter="url(#hackerGlow)" />
    <line x1="274" y1="54" x2="262" y2="116" stroke="#00ff66" strokeOpacity="0.7" strokeWidth="2.5" strokeLinecap="round" />

    {/* Core Box */}
    <rect x="48" y="28" width="224" height="114" rx="14" fill="#020b05" fillOpacity="0.92" stroke="#00ff66" strokeWidth="1.6" strokeOpacity="0.65" />
    <text x="160" y="44" textAnchor="middle" fill="#00ff66" fillOpacity="0.65" fontSize="8.5" fontFamily="monospace" letterSpacing="2">
      SYS://0x474D43_JARVIS_HUD
    </text>

    {/* GMC AI Coding Letters with Embedded Face */}
    <text x="160" y="88" textAnchor="middle" fill="none" stroke="#00ff66" strokeWidth="1.4" fontSize="42" fontWeight="900" fontFamily="monospace" letterSpacing="5" filter="url(#hackerGlow)">
      GMC AI
    </text>
    <text x="160" y="88" textAnchor="middle" fill="#00ff66" fillOpacity="0.2" fontSize="42" fontWeight="900" fontFamily="monospace" letterSpacing="5">
      GMC AI
    </text>

    {/* Cyber Eyes Built Inside the GMC AI Letters */}
    <g className="gmc-eyes">
      <rect x="98" y="64" width="16" height="6" rx="2" fill="#00ff66" filter="url(#hackerGlow)" />
      <rect x="206" y="64" width="16" height="6" rx="2" fill="#00ff66" filter="url(#hackerGlow)" />
    </g>

    {/* Talking Mouth Built Inside the GMC AI Emblem */}
    <g className="gmc-mouth-wrap">
      <rect x="112" y="100" width="96" height="24" rx="6" fill="#011208" stroke="#00ff66" strokeOpacity="0.45" strokeWidth="1" />
      <g className="gmc-mouth-bars">
        <rect x="122" y="108" width="6" height="8" rx="2" fill="#00ff66" className="mb b1" />
        <rect x="134" y="106" width="6" height="12" rx="2" fill="#00ff66" className="mb b2" />
        <rect x="146" y="104" width="6" height="16" rx="2" fill="#00ff66" className="mb b3" />
        <rect x="158" y="104" width="6" height="16" rx="2" fill="#00ff66" className="mb b4" />
        <rect x="170" y="104" width="6" height="16" rx="2" fill="#00ff66" className="mb b5" />
        <rect x="182" y="106" width="6" height="12" rx="2" fill="#00ff66" className="mb b6" />
        <rect x="194" y="108" width="6" height="8" rx="2" fill="#00ff66" className="mb b7" />
      </g>
    </g>

    {/* Live Status Readout */}
    <text x="160" y="136" textAnchor="middle" fill="#00ff66" fontSize="8.5" fontFamily="monospace" letterSpacing="1.6">
      {speaking ? ">> SPEAKING_OUTPUT_ACTIVE <<" : status === "live" ? ">> LINK_ONLINE // LISTENING <<" : ">> KERNEL_STANDBY <<"}
    </text>
  </svg>
</div></div><div className="orb-ring ring-one"/><div className="orb-ring ring-two"/><div className="orb-spark spark-one"/><div className="orb-spark spark-two"/></div>
          {status === "live" && <Camera send={(data) => sessionRef.current?.sendFrame(data)}/>}
          {status === "live" && <div className={`wave ${speaking ? "talking" : ""} ${muted ? "paused" : ""}`} aria-hidden="true">{Array.from({ length: 21 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 7) * -0.13}s` }}/>)}</div>}
          <div className="stage-copy"><h1>Your Intelligence.<br/><span>Your Universe.</span></h1><p>{status === "live" ? speaking ? "GMC AI is speaking. Interrupt any time." : "Speak or type. We’ll build from there." : status === "connecting" ? "Warming up a voice…" : "A voice, an idea, a world that wasn’t there before."}</p></div>
          {lines.length === 0 && status === "idle" && <div className="seed-list">{seeds.map((seed) => <button key={seed} className="seed" onClick={() => setDraft(seed)}><Sparkles size={16}/>{seed}</button>)}</div>}
          {attachment && (
      <div className="io-card">
        <div className="io-grid">
          <div className="io-box">
            <span className="io-label">📥 Input</span>
            {attachment.type === "image" ? (
              <img src={attachment.url} alt="Input" className="io-media" />
            ) : (
              <video src={attachment.url} controls className="io-media" />
            )}
          </div>
          <div className="io-box">
            <span className="io-label">📤 Output</span>
            {attachment.type === "image" ? (
              <img src={outputUrl || attachment.url} alt="Output" className="io-media" />
            ) : (
              <video src={attachment.url} controls className="io-media" />
            )}
          </div>
        </div>
        <div className="io-actions">
          {attachment.type === "image" && (
            <>
              <button type="button" className="quick-pill" onClick={() => applyQuickOutputFilter("contrast(115%) brightness(108%) saturate(120%)")}>✨ Studio</button>
              <button type="button" className="quick-pill" onClick={() => applyQuickOutputFilter("contrast(135%) saturate(175%) hue-rotate(-15deg)")}>⚡ Neon</button>
              <button type="button" className="quick-pill" onClick={() => applyQuickOutputFilter("grayscale(100%) contrast(125%)")}>🖤 B&W</button>
              <button type="button" className="quick-pill" onClick={() => setOutputUrl(attachment.url)}>↺ Reset</button>
            </>
          )}
          <a
            href={outputUrl || attachment.url}
            download={attachment.type === "image" ? "gmc-ai-output.png" : attachment.name}
            className="io-download-btn"
          >
            ⬇️ Download
          </a>
        </div>
      </div>
    )}
    {lines.length > 0 && <div className="transcript" aria-live="polite">{lines.map((line, index) => <article className={`transcript-line ${line.role}`} key={index}><span className="speaker">{line.role === "you" ? "YOU" : "GMC AI"}</span><p>{line.text}</p><button type="button" className="copy-msg-btn" onClick={() => navigator.clipboard?.writeText(line.text)}>Copy</button></article>)}<div ref={endRef}/></div>}
          {isDragging && (<div style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(15,23,42,0.78)", border: "3px dashed #38bdf8", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: "18px", fontWeight: 700, pointerEvents: "none" }}>📷 ছবি রুমের স্ক্রিনে ড্রপ করুন</div>)}
{roomDrops.length > 0 && (<div className="transcript" style={{ marginTop: "10px" }}>{roomDrops.map((item) => (<article className="transcript-line you" key={item.id}><span className="speaker">YOU</span>{item.caption && <p>{item.caption}</p>}{item.type === "image" ? (<img src={item.url} alt={item.name} onClick={() => setPopupImage({ url: item.url, name: item.name })} style={{ maxWidth: "100%", maxHeight: "260px", objectFit: "contain", borderRadius: "12px", marginTop: "6px", cursor: "pointer", display: "block" }} title="বড় করে দেখতে ক্লিক করুন" />) : (<video src={item.url} controls style={{ maxWidth: "100%", maxHeight: "260px", borderRadius: "12px", marginTop: "6px", display: "block" }} />)}</article>))}</div>)}
{error && <div className="error-message" role="alert">{error}<button onClick={() => {setError("");setStatus("idle");}} aria-label="Dismiss"><X size={14}/></button></div>}
        </div>
        <div className="quick-tools"><button type="button" className="quick-pill" onClick={toggleCreatorMode}>{creatorMode ? "👑 Creator: Mizan" : "👤 Guest Mode"}</button><button type="button" className="quick-pill" onClick={() => setDraft("Help me write clean TypeScript/Next.js code for...")}>💻 Coding</button><a href="/edit" className="quick-pill">🎨 Photo Studio</a><a href="/video" className="quick-pill">🎬 Video AI</a><button type="button" className="quick-pill" onClick={() => setDraft("Troubleshoot this error step by step:")}>🛠️ Troubleshoot</button><button type="button" className="quick-pill" onClick={() => setDraft("Give me UI/UX design feedback for...")}>✨ Design</button></div><div className="composer-wrap">{attachment && (<div className="attach-preview">{attachment.type === "image" ? <img src={attachment.url} alt={attachment.name} onClick={() => setPopupImage({ url: attachment.url, name: attachment.name })} style={{ cursor: "pointer" }} title="Click to preview" /> : <video src={attachment.url} controls muted />}<span className="attach-name">{attachment.name}</span><button type="button" className="attach-remove" onClick={clearAttachment}>✕</button></div>)}<div className={`composer ${status === "live" ? "composer-live" : ""}`}><input ref={fileInputRef} type="file" accept="image/*,video/*" style={{ display: "none" }} onChange={(e) => handleFileSelect(e.target.files?.[0])} /><button type="button" className="attach-button" title="Attach image or video" onClick={() => fileInputRef.current?.click()}>📎</button><button className={`mic-button ${status === "live" && !muted ? "mic-on" : ""}`} title={status === "live" ? muted ? "Resume microphone" : "Pause microphone" : "Start voice conversation"} onClick={status === "live" ? toggleMute : connect} disabled={status === "connecting"}>{status === "connecting" ? <LoaderCircle className="spin" size={19}/> : status === "live" && !muted ? <AudioLines size={19}/> : <Mic size={19}/>}</button><input value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") sendText(draft); }} placeholder={status === "live" ? "Add a thought, or just speak…" : "আইডিয়া লিখুন…"} aria-label="Worldbuilding idea"/><button className="send-button" onClick={() => status === "live" ? sendText(draft) : connect()} disabled={status === "connecting"}>{status === "live" ? "Send ↗" : status === "error" ? "Reconnect ↗" : "Enter room ↗"}</button></div><div className="composer-footer"><span><Headphones size={13}/> Voice works best with headphones</span><button onClick={status === "live" ? stop : connect} className="session-link">{status === "live" ? "Leave room" : status === "error" ? "Try again" : "Start with voice"}</button></div></div>
      </section>
    </div>
    {popupImage && (<div onMouseDown={(e) => { if (e.target === e.currentTarget) setPopupImage(null); }} style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,0.82)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}><div style={{ position: "relative", maxWidth: "92vw", maxHeight: "90vh", background: "#14161f", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "16px", padding: "12px", display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}><button type="button" onClick={() => setPopupImage(null)} aria-label="Close preview" style={{ position: "absolute", top: "10px", right: "10px", width: "32px", height: "32px", borderRadius: "999px", border: "1px solid rgba(255,255,255,0.2)", background: "rgba(0,0,0,0.65)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><X size={17} /></button><img src={popupImage.url} alt={popupImage.name} style={{ maxWidth: "88vw", maxHeight: "76vh", objectFit: "contain", borderRadius: "10px" }} /><div style={{ fontSize: "13px", color: "#cbd5e1", maxWidth: "85vw", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{popupImage.name}</div></div></div>)}
      {helpOpen && <div className="help-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setHelpOpen(false); }}><section className="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title"><button className="help-close" onClick={() => setHelpOpen(false)} aria-label="Close help"><X size={17}/></button><span className="brand-mark" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="6" width="16" height="13" rx="3"/><path d="M12 2v4"/><circle cx="12" cy="2" r="1"/><path d="M2 12h2"/><path d="M20 12h2"/><circle cx="9" cy="11" r="1.5" fill="currentColor"/><circle cx="15" cy="11" r="1.5" fill="currentColor"/><path d="M9 15.5h6"/></svg></span><h2 id="help-title">A world starts with one detail.</h2><p>Choose a seed, enter the room, then speak naturally. GMC AI will help you shape a place, its people, and the trouble waiting there. You can interrupt at any time or type a thought instead.</p><button className="send-button" onClick={() => setHelpOpen(false)}>Got it</button></section></div>}
  </main>;
}
