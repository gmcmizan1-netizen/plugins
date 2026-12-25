"use client";
import { useEffect, useRef, useState } from "react";
import { caption, presets } from "./presets";
import "./edit.css";
import Voice from "./voice";

const sliders = [["brightness", "উজ্জ্বলতা", 100], ["contrast", "কনট্রাস্ট", 100], ["saturate", "রং", 100], ["grayscale", "সাদাকালো", 0]] as const;
const defaults = { brightness: 100, contrast: 100, saturate: 100, grayscale: 0 };

export default function Edit() {
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [values, setValues] = useState(defaults);
  const [turns, setTurns] = useState(0);
  const [background, setBackground] = useState("");
  const [preset, setPreset] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiReply, setAiReply] = useState("");
  const runAiPhotoEdit = async () => {
    if (!aiPrompt.trim()) return;
    setBusy("AI এডিট করছে...");
    setError("");
    try {
      const r = await fetch("/api/ai-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt, mode: "photo" }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "AI edit failed");
      if (typeof d.preset === "string") setPreset(d.preset);
      if (typeof d.caption === "string" && d.caption) setText(d.caption);
      setAiReply(d.reply || "AI ফটো এডিট সম্পন্ন!");
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI edit error");
    } finally {
      setBusy("");
    }
  };
  const canvas = useRef<HTMLCanvasElement>(null);
  const original = useRef<Blob | null>(null);
  const [beforeUrl, setBeforeUrl] = useState("");
  const [compare, setCompare] = useState(50);
  const [showCompare, setShowCompare] = useState(false);
  useEffect(() => {
    if (!original.current) { setBeforeUrl(""); return; }
    const url = URL.createObjectURL(original.current);
    setBeforeUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  useEffect(() => {
    const target = canvas.current, context = target?.getContext("2d");
    if (!image || !target || !context) return;
    const side = turns % 2 === 1;
    target.width = side ? image.height : image.width;
    target.height = side ? image.width : image.height;
    if (background) { context.fillStyle = background; context.fillRect(0, 0, target.width, target.height); }
    context.filter = `brightness(${values.brightness}%) contrast(${values.contrast}%) saturate(${values.saturate}%) grayscale(${values.grayscale}%) ${preset}`;
    context.translate(target.width / 2, target.height / 2);
    context.rotate((turns * Math.PI) / 2);
    context.drawImage(image, -image.width / 2, -image.height / 2);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.filter = "none";
    caption(context, text);
  }, [image, values, turns, background, preset, text]);

  const load = async (blob: Blob) => {
    const full = await createImageBitmap(blob);
    const scale = Math.min(1, 2000 / Math.max(full.width, full.height));
    setImage(await createImageBitmap(full, { resizeWidth: Math.round(full.width * scale), resizeHeight: Math.round(full.height * scale), resizeQuality: "high" }));
  };
  const open = async (file?: File) => {
    if (!file) return;
    original.current = file;
    setValues(defaults); setTurns(0); setBackground(""); setPreset(""); setText(""); setError("");
    try { await load(file); } catch { setError("ছবিটি খোলা যায়নি।"); }
  };
  const remove = async () => {
    const source = original.current;
    if (!source) return;
    setError(""); setBusy("ব্যাকগ্রাউন্ড সরানো হচ্ছে… প্রথমবার বেশি সময় লাগবে।");
    try {
      const { removeBackground } = await import("@imgly/background-removal");
      const result = await removeBackground(source);
      if (original.current === source) await load(result);
    } catch (reason) {
      setError(`ব্যাকগ্রাউন্ড সরানো যায়নি: ${reason instanceof Error ? reason.message : "অজানা সমস্যা"}`);
    }
    setBusy("");
  };
  const save = () => canvas.current?.toBlob((blob) => {
    if (!blob) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "gmc-ai-photo.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  return <main className="edit"><div className="ai-magic-bar"><input value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && runAiPhotoEdit()} placeholder="✨ AI-কে বলুন (যেমন: স্টুডিও লাইট দিয়ে উজ্জ্বল করো)..." /><button type="button" onClick={runAiPhotoEdit}>✨ AI Edit</button>{aiReply && <span className="ai-reply">{aiReply}</span>}</div>
    <header><a href="/">← হোম</a><strong>🖼️ ছবি</strong><a href="/video">🎬 ভিডিও</a></header>
    <label className="pick">📁 ছবি বাছুন<input type="file" accept="image/*" disabled={!!busy} onChange={(event) => void open(event.target.files?.[0])}/></label>
    {image && <>
      <div className="compare-wrap">
        <div className="compare-stage">
          <canvas ref={canvas}/>
          {showCompare && beforeUrl && (
            <>
              <img src={beforeUrl} alt="Before" className="compare-before" style={{ clipPath: `inset(0 ${100 - compare}% 0 0)` }} />
              <div className="compare-line" style={{ left: `${compare}%` }} />
            </>
          )}
        </div>
        {image && (
          <div className="compare-controls">
            <button type="button" className="compare-toggle" onClick={() => setShowCompare((v) => !v)}>
              {showCompare ? "স্লাইডার বন্ধ করুন" : "Before / After তুলনা"}
            </button>
            {showCompare && (
              <input type="range" min={0} max={100} value={compare} onChange={(e) => setCompare(Number(e.target.value))} className="compare-range" aria-label="Before and After slider" />
            )}
          </div>
        )}
      </div>
      <Voice hint="যেমন: “ব্যাকগ্রাউন্ড সরাও”, “ঘোরাও”, “সিনেমা”, “সেভ করো”" commands={[
        [/ব্যাকগ্রাউন্ড|পেছন|পিছন/, () => { if (!busy) void remove(); }],
        [/ঘোরা|ঘুরা/, () => setTurns((value) => (value + 1) % 4)],
        [/সিনেমা/, () => setPreset(presets[1][1])],
        [/উজ্জ্বল/, () => setPreset(presets[2][1])],
        [/ভিনটেজ|পুরনো|পুরানো/, () => setPreset(presets[3][1])],
        [/সাদা ?কালো/, () => setPreset(presets[5][1])],
        [/আসল/, () => { setPreset(""); setValues(defaults); }],
        [/সেভ|সংরক্ষণ/, () => { if (!busy) save(); }],
      ]}/>
      <div className="row">
        <button onClick={remove} disabled={!!busy}>✂️ ব্যাকগ্রাউন্ড রিমুভ</button>
        <button onClick={() => setTurns((turns + 1) % 4)}>🔄 ঘোরান</button>
        <button onClick={save} disabled={!!busy}>⬇️ সেভ</button>
      </div>
      <div className="row">{["", "#ffffff", "#287bff", "#d92d20", "#12a150"].map((color) => <button key={color} className="swatch" style={{ background: color || "transparent" }} aria-label={color || "স্বচ্ছ"} onClick={() => setBackground(color)}>{color ? "" : "∅"}</button>)}</div>
      <div className="row">{presets.map(([name, value]) => <button key={name} aria-pressed={preset === value} onClick={() => setPreset(value)}>{name}</button>)}</div>
      <input className="text" placeholder="ছবির উপর লেখা…" value={text} onChange={(event) => setText(event.target.value)}/>
      {sliders.map(([key, name, start]) => <label key={key} className="slider">{name}<input type="range" min={0} max={start === 100 ? 200 : 100} value={values[key]} onChange={(event) => setValues({ ...values, [key]: Number(event.target.value) })}/></label>)}
    </>}
    {busy && <p role="status">{busy}</p>}
    {error && <p role="alert">{error}</p>}
  </main>;
}
