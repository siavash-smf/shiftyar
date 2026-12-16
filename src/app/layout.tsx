import type { Metadata, Viewport } from "next"
import { Handjet, IBM_Plex_Sans_Arabic, Vazirmatn } from "next/font/google"
import "./globals.css"

const body = Vazirmatn({ subsets: ["arabic", "latin"], variable: "--f-body", display: "swap" })
const sign = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["600", "700"], variable: "--f-sign", display: "swap" })
const board = Handjet({ subsets: ["arabic", "latin"], weight: ["500", "600"], variable: "--f-board", display: "swap" })

export const metadata: Metadata = {
  title: "شیفت‌یار: یک ایجنت، از درون",
  description: "با شیفت‌یار حرف بزن، بخش‌های یک ایجنت را ببین و عوض کن، و یاد بگیر چطور امتحان، بهتر و امنش کنی.",
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { themeColor: "#dfe7ed", width: "device-width", initialScale: 1 }

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={`${body.variable} ${sign.variable} ${board.variable}`}>
      <body>{children}</body>
    </html>
  )
}
