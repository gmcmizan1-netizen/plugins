"use client";
import { useEffect, useRef, useState } from "react";
import { caption, presets } from "../edit/presets";
import "../edit/edit.css";
import Voice from "../edit/voice";

const ratios = [["আসল", 0], ["রিল 9:16", 9 / 16], ["বর্গ 1:1", 1], ["ইউটিউব 16:9", 16 / 9]] as const;

export default function VideoEditor() {
  const [url, setUrl] = useState("");
  const [length, setLength] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [filter, setFilter] = useState("");
  const [ratio, setRatio] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [muted, setMuted] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ url: string; type: string } | null>(null);
  const [error, setError] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiReply, setAiReply] = useState("");
  const runAiVideoEdit = async () => {
    if (!aiPrompt.trim()) return;
    setBusy("AI এডিট করছে...");
    setError("");
    try {
      const r = await fetch("/api/ai-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt, mode: "video" }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "AI edit failed");
      if (typeof d.filter === "string") setFilter(d.filter);
      if (typeof d.ratio === "number") setRatio(d.ratio);
      if (typeof d.speed === "number" && d.speed > 0) setSpeed(d.speed);
      if (typeof d.muted === "boolean") setMuted(d.muted);
      if (typeof d.caption === "string" && d.caption) setText(d.caption);
      setAiReply(d.reply || "AI ভিডিও এডিট সম্পন্ন!");
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI edit error");
    } finally {
      setBusy("");
    }
  };
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const audio = useRef<{ context: AudioContext; source: MediaElementAudioSourceNode } | null>(null);

  const draw = () => {
    const source = video.current, target = canvas.current, context = target?.getContext("2d");
    if (!source?.videoWidth || !target || !context) return;
    const scale = Math.min(1, 1280 / Math.max(source.videoWidth, source.videoHeight));
    const sw = source.videoWidth, sh = source.videoHeight;
    const cw = ratio ? Math.min(sw, sh * ratio) : sw;
    const ch = ratio ? Math.min(sh, sw / ratio) : sh;
    const width = Math.round(cw * scale), height = Math.round(ch * scale);
    if (target.width !== width || target.height !== height) { target.width = width; target.height = height; }
    context.filter = filter || "none";
    context.drawImage(source, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, width, height);
    context.filter = "none";
    caption(context, text);
  };
  const drawRef = useRef(draw);
  drawRef.current = draw;

  useEffect(() => {
    let frame = 0;
    const loop = () => { drawRef.current(); frame = requestAnimationFrame(loop); };
    loop();
    return () => cancelAnimationFrame(frame);
  }, []);

  const open = (file?: File) => {
    if (!file) return;
    if (url) URL.revokeObjectURL(url);
    setUrl(URL.createObjectURL(file)); setResult(null); setError("");
  };

  const exportVideo = async () => {
    const source = video.current, target = canvas.current;
    if (!source || !target) return;
    setBusy(true); setError(""); setResult(null);
    try {
      if (!audio.current) {
        const context = new AudioContext();
        const node = context.createMediaElementSource(source);
        node.connect(context.destination);
        audio.current = { context, source: node };
      }
      await audio.current.context.resume();
      const stream = target.captureStream(30);
      const sink = audio.current.context.createMediaStreamDestination();
      if (!muted) { audio.current.source.connect(sink); sink.stream.getAudioTracks().forEach((track) => stream.addTrack(track)); }
      const type = ["video/mp4", "video/webm"].find((item) => MediaRecorder.isTypeSupported(item)) || "";
      const recorder = new MediaRecorder(stream, { mimeType: type || undefined, videoBitsPerSecond: 5_000_000 });
      const parts: Blob[] = [];
      recorder.ondataavailable = (event) => { parts.push(event.data); };
      const done = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });
      source.pause();
      await new Promise<void>((resolve) => { source.onseeked = () => resolve(); source.currentTime = start; });
      source.playbackRate = speed;
      recorder.start();
      await source.play();
      await new Promise<void>((resolve) => {
        const timer = window.setInterval(() => { if (source.currentTime >= end || source.ended) { clearInterval(timer); resolve(); } }, 50);
      });
      source.pause();
      recorder.stop();
      await done;
      setResult({ url: URL.createObjectURL(new Blob(parts, { type: recorder.mimeType })), type: recorder.mimeType.includes("mp4") ? "mp4" : "webm" });
    } catch (reason) {
      setError(`ভিডিও তৈরি হয়নি: ${reason instanceof Error ? reason.message : "অজানা সমস্যা"}`);
    }
    setBusy(false);
  };

  return <main className="edit"><div className="ai-magic-bar"><input value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && runAiVideoEdit()} placeholder="✨ AI-কে বলুন (যেমন: রিল 9:16 করে নিওন সাইবার দাও)..." /><button type="button" onClick={runAiVideoEdit}>✨ AI Edit</button>{aiReply && <span className="ai-reply">{aiReply}</span>}</div>
    <header><a href="/">← হোম</a><a href="/edit">🖼️ ছবি</a><strong>🎬 ভিডিও</strong></header>
    <label className="pick">📁 ভিডিও বাছুন<input type="file" accept="video/*" disabled={busy} onChange={(event) => open(event.target.files?.[0])}/></label>
    <video ref={video} src={url || undefined} playsInline controls={!busy} muted={muted} hidden={!url} onLoadedMetadata={(event) => { const total = event.currentTarget.duration; setLength(total); setStart(0); setEnd(total); }}/>
    <canvas ref={canvas} hidden={!url}/>
    {url && <fieldset disabled={busy}>
      <Voice hint="যেমন: “শুরু ৩”, “শেষ ১০”, “শব্দ বন্ধ”, “সিনেমা”, “রিল”, “ভিডিও বানাও”" commands={[
        [/শুরু/, (n) => { if (n >= 0) setStart(Math.min(n, end - 0.1)); }],
        [/শেষ/, (n) => { if (n >= 0) setEnd(Math.max(Math.min(n, length), start + 0.1)); }],
        [/(শব্দ|সাউন্ড).*(চালু|অন)/, () => setMuted(false)],
        [/শব্দ|সাউন্ড|মিউট/, () => setMuted(true)],
        [/রিল|শর্ট/, () => setRatio(9 / 16)],
        [/বর্গ|স্কয়ার/, () => setRatio(1)],
        [/ইউটিউব/, () => setRatio(16 / 9)],
        [/সিনেমা/, () => setFilter(presets[1][1])],
        [/উজ্জ্বল/, () => setFilter(presets[2][1])],
        [/ভিনটেজ|পুরনো|পুরানো/, () => setFilter(presets[3][1])],
        [/সাদা ?কালো/, () => setFilter(presets[5][1])],
        [/আসল/, () => { setFilter(""); setRatio(0); }],
        [/বানাও|তৈরি/, () => void exportVideo()],
      ]}/>
      <label className="slider">শুরু {start.toFixed(1)}s<input type="range" min={0} max={length} step={0.1} value={start} onChange={(event) => setStart(Math.min(Number(event.target.value), end - 0.1))}/></label>
      <label className="slider">শেষ {end.toFixed(1)}s<input type="range" min={0} max={length} step={0.1} value={end} onChange={(event) => setEnd(Math.max(Number(event.target.value), start + 0.1))}/></label>
      <div className="row">{ratios.map(([name, value]) => <button key={name} aria-pressed={ratio === value} onClick={() => setRatio(value)}>{name}</button>)}</div>
      <div className="row">{presets.map(([name, value]) => <button key={name} aria-pressed={filter === value} onClick={() => setFilter(value)}>{name}</button>)}</div>
      <div className="row">{[0.5, 1, 1.5, 2].map((value) => <button key={value} aria-pressed={speed === value} onClick={() => setSpeed(value)}>{value}x</button>)}<button aria-pressed={muted} onClick={() => setMuted(!muted)}>🔇 শব্দ বন্ধ</button></div>
      <input className="text" placeholder="ভিডিওর উপর লেখা…" value={text} onChange={(event) => setText(event.target.value)}/>
      <button className="pick" onClick={exportVideo}>{busy ? "তৈরি হচ্ছে… অ্যাপ বন্ধ করবেন না" : "✨ ভিডিও তৈরি করুন"}</button>
    </fieldset>}
    {result && <a className="pick" href={result.url} download={`gmc-ai-video.${result.type}`}>⬇️ ভিডিও সেভ করুন</a>}
    {error && <p role="alert">{error}</p>}
  </main>;
}
