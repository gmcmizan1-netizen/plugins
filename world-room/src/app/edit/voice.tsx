"use client";
import { useState } from "react";

export type Command = [RegExp, (amount: number) => void];

export default function Voice({ commands, hint }: { commands: Command[]; hint: string }) {
  const [status, setStatus] = useState("");
  const [listening, setListening] = useState(false);

  const listen = () => {
    const Recognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Recognition) return setStatus("এই ব্রাউজারে ভয়েস কমান্ড চলে না। Chrome ব্যবহার করুন।");
    const recognition = new Recognition();
    recognition.lang = "bn-BD";
    recognition.onresult = (event: any) => {
      const heard: string = event.results[0][0].transcript;
      const plain = heard.replace(/[০-৯]/g, (digit) => String("০১২৩৪৫৬৭৮৯".indexOf(digit)));
      const amount = Number(plain.match(/\d+(\.\d+)?/)?.[0] ?? NaN);
      const command = commands.find(([pattern]) => pattern.test(heard));
      command?.[1](amount);
      setStatus(command ? `✅ ${heard}` : `বুঝিনি: ${heard}`);
    };
    recognition.onerror = () => setStatus("শুনতে পাইনি, আবার বলুন।");
    recognition.onend = () => setListening(false);
    setListening(true);
    setStatus("বলুন…");
    recognition.start();
  };

  return <>
    <button onClick={listen} disabled={listening}>🎤 মুখে বলে এডিট</button>
    <small role="status">{status || hint}</small>
  </>;
}
