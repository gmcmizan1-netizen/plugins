import type { Metadata } from "next";
import "./styles.css";
import "./help.css";
export const metadata: Metadata = { title: "World Room — a voice worldbuilding studio", description: "Speak a world into being." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
