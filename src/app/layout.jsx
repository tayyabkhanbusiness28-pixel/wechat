import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Providers from "@/context/Providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "ChatWave — Real-Time Messaging, Voice & Video",
  description: "Secure, fast real-time chat, group messaging, stories, and WebRTC audio/video calling.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-canvas text-fg-primary font-sans selection:bg-accent-soft selection:text-accent">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
