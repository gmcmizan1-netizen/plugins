export const presets = [
  ["আসল", ""],
  ["সিনেমা", "contrast(120%) saturate(85%) sepia(20%)"],
  ["উজ্জ্বল", "brightness(112%) saturate(135%)"],
  ["ভিন্টেজ", "sepia(55%) contrast(90%)"],
  ["ঠান্ডা", "hue-rotate(15deg) saturate(110%)"],
  ["সাদাকালো", "grayscale(100%) contrast(125%)"],
  ["স্টুডিও", "contrast(115%) brightness(108%) saturate(118%)"],
  ["নিওন সাইবার", "contrast(135%) saturate(175%) hue-rotate(-15deg)"],
  ["পোর্ট্রেট", "brightness(106%) contrast(108%) saturate(105%)"],
  ["ড্রিম ব্লার", "blur(1.5px) brightness(110%) saturate(125%)"],
  ["গোল্ডেন আওয়ার", "sepia(28%) saturate(145%) brightness(108%) contrast(108%)"],
  ["হাই কন্ট্রাস্ট", "contrast(145%) brightness(98%) saturate(120%)"],
] as const;

export function caption(context: CanvasRenderingContext2D, text: string) {
  if (!text) return;
  const { width, height } = context.canvas;
  const size = Math.round(width / 14);
  context.font = `700 ${size}px "Hind Siliguri", sans-serif`;
  context.textAlign = "center";
  context.lineWidth = size / 6;
  context.strokeStyle = "rgba(0,0,0,.75)";
  context.fillStyle = "#fff";
  context.strokeText(text, width / 2, height - size, width * 0.94);
  context.fillText(text, width / 2, height - size, width * 0.94);
}
