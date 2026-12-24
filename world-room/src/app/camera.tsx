"use client";
import { useEffect, useRef, useState } from "react";

export default function Camera({ send }: { send: (data: string) => void }) {
  const [facing, setFacing] = useState<"" | "user" | "environment">("");
  const [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const sendRef = useRef(send);
  sendRef.current = send;

  useEffect(() => {
    if (!facing) return;
    let stream: MediaStream | undefined, timer = 0, stopped = false;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: facing } }).then((result) => {
      if (stopped) return result.getTracks().forEach((track) => track.stop());
      stream = result;
      if (video.current) video.current.srcObject = result;
      setError("");
      timer = window.setInterval(() => {
        const source = video.current;
        if (!source?.videoWidth) return;
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = Math.round((640 * source.videoHeight) / source.videoWidth);
        canvas.getContext("2d")?.drawImage(source, 0, 0, canvas.width, canvas.height);
        sendRef.current(canvas.toDataURL("image/jpeg", 0.6).split(",")[1]);
      }, 1000);
    }).catch(() => { setError("ক্যামেরা চালু হয়নি। অনুমতি দিন।"); setFacing(""); });
    return () => { stopped = true; clearInterval(timer); stream?.getTracks().forEach((track) => track.stop()); };
  }, [facing]);

  return <div className="camera">
    {facing && <video ref={video} autoPlay playsInline muted style={facing === "user" ? { transform: "scaleX(-1)" } : undefined}/>}
    {error && <span role="alert">{error}</span>}
    <div>
      <button onClick={() => setFacing(facing ? "" : "user")}>{facing ? "ক্যামেরা বন্ধ" : "📷 আমাকে দেখো"}</button>
      {facing && <button aria-label="ক্যামেরা ঘোরাও" onClick={() => setFacing(facing === "user" ? "environment" : "user")}>🔄</button>}
    </div>
  </div>;
}
