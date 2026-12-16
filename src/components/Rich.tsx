"use client"
import { Check, Copy } from "lucide-react"
import { useState, type ReactNode } from "react"

/** Models sometimes mix digit styles inside one number; in Persian text they all become Persian, codes and file names stay. */
export const tidy = (s: string) =>
  s.replace(/(?<![A-Za-z0-9_\-/.])[\d۰-۹][\d۰-۹٬,٫.:/]*(?![A-Za-z_\-])/g, (m) => m.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]).replace(/,/g, "٬"))

function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|`[^`]+`|SA-\d{4}|[a-z\-]+\/[\w\-.]+\.md|\b[\w\-]+\.md)/g).map((p, i) =>
    p.startsWith("**") ? <strong key={i}>{inline(p.slice(2, -2))}</strong>
    : p.startsWith("`") ? <code key={i} dir="ltr">{p.slice(1, -1)}</code>
    : /^(SA-\d{4}|.*\.md)$/.test(p) ? <bdi key={i} className="lat">{p}</bdi>
    : p)
}

/** The small part of Markdown that the agent and its files use: headings, lists, tables, bold. */
export function Rich({ text }: { text: string }) {
  const out: ReactNode[] = []
  const lines = text.split("\n")
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim()
    if (!l) continue
    if (/^\|/.test(l)) {
      const rows: string[][] = []
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        const cells = lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim())
        if (!cells.every((c) => /^:?-+:?$/.test(c))) rows.push(cells)
        i++
      }
      i--
      out.push(<div className="tbl" key={i}><table><thead><tr>{rows[0].map((c, k) => <th key={k}>{inline(c)}</th>)}</tr></thead><tbody>{rows.slice(1).map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}>{inline(c)}</td>)}</tr>)}</tbody></table></div>)
    } else if (/^#{1,4}\s/.test(l)) out.push(<h4 key={i}>{inline(l.replace(/^#+\s*/, ""))}</h4>)
    else if (/^([-•*]|[\d۰-۹]+[.)])\s/.test(l)) {
      const ordered = /^[\d۰-۹]/.test(l)
      const items: string[] = []
      while (i < lines.length && /^\s*([-•*]|[\d۰-۹]+[.)])\s/.test(lines[i])) items.push(lines[i++].trim().replace(/^([-•*]|[\d۰-۹]+[.)])\s+/, ""))
      i--
      const List = ordered ? "ol" : "ul"
      out.push(<List key={i}>{items.map((t, k) => <li key={k}>{inline(t)}</li>)}</List>)
    } else out.push(<p key={i}>{inline(l.replace(/^>\s*/, ""))}</p>)
  }
  return <div className="rich">{out}</div>
}

export function CopyButton({ text, label = "کپی" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button type="button" className="btn small" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600) }}>
      {done ? <Check size={15} /> : <Copy size={15} />}{done ? "کپی شد" : label}
    </button>
  )
}

/** An answer has up to three parts; the passenger message gets its own card because Negar copies it. */
export function Answer({ text }: { text: string }) {
  const clean = tidy(text)
  const parts = clean.split(/^\s*\**\s*(خلاصه برای تو|پیش‌نویس پیام مسافر|یادداشت داخلی)\s*:?\s*\**\s*:?/m)
  const out: ReactNode[] = []
  if (parts[0].trim()) out.push(<Rich key="lead" text={parts[0]} />)
  for (let i = 1; i < parts.length; i += 2) {
    const body = (parts[i + 1] ?? "").replace(/^\s*\*\*/, "").trim()
    if (!body) continue
    if (parts[i].startsWith("پیش")) out.push(
      <section className="slip" key={i}><header><b>پیش‌نویس پیام مسافر</b><CopyButton text={body.replace(/\*\*/g, "")} /></header><Rich text={body} /></section>)
    else out.push(<section key={i} className={parts[i].startsWith("یاد") ? "aside" : ""}>{parts[i].startsWith("یاد") && <b>یادداشت داخلی: </b>}<Rich text={body} /></section>)
  }
  return <>{out}</>
}
