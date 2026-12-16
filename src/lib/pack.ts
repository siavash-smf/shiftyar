import { readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import type { Doc, Pack, Skill } from "./types"

const ROOT = path.join(process.cwd(), "content")
const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8").replace(/^﻿/, "").trim()

function doc(rel: string): Doc {
  const raw = read(`knowledge/${rel}`)
  const [first, ...rest] = raw.split("\n")
  return { id: rel, title: first.replace(/^#\s*/, "").trim(), text: rest.join("\n").trim() }
}

function skill(name: string): Skill {
  const raw = read(`skills/${name}/SKILL.md`)
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  const description = m?.[1].match(/^description:\s*(.*)$/m)?.[1].trim() ?? ""
  return { name, description, body: (m?.[2] ?? raw).trim() }
}

let cached: Pack | null = null
/** The agent exactly as it came in the class pack: the state every visitor starts from. */
export function loadPack(): Pack {
  if (cached) return cached
  const [head, ...rows] = read("data/bookings.csv").split(/\r?\n/)
  const keys = head.split(",")
  cached = {
    card: read("agent-card.md"),
    instructions: read("instructions.md"),
    docs: [
      ...readdirSync(path.join(ROOT, "knowledge/airline-rules")).sort().map((f) => doc(`airline-rules/${f}`)),
      ...readdirSync(path.join(ROOT, "knowledge/circulars")).sort().map((f) => doc(`circulars/${f}`)),
      doc("faq.md"),
    ],
    skills: ["passenger-reply", "shift-handover"].map(skill),
    bookings: rows.filter(Boolean).map((r) => Object.fromEntries(r.split(",").map((v, i) => [keys[i], v]))),
  }
  return cached
}
