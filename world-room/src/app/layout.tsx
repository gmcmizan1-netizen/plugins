import type { Metadata, Viewport } from "next";
import "./styles.css";
export const metadata: Metadata = { title: "GMC AI — a voice worldbuilding studio", description: "Speak a world into being." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#050816", interactiveWidget: "resizes-content" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
