import { createHash } from "node:crypto"
import { gemini } from "./gemini"
import { fa, norm } from "./fa"
import type { Doc, Hit } from "./types"

// RAG in miniature: split the documents, search them by word and by meaning, return the best pieces with their source.

// A visitor may bring their own documents, so the number of pieces one search has to score is capped.
const MAX_CHUNKS = 400

type Chunk = { doc: string; title: string; date: string; text: string }

const dateOf = (d: Doc) => {
  const inName = d.id.match(/(1[34]\d\d)-(\d\d)-(\d\d)/)
  if (inName) return fa(`${inName[1]}/${inName[2]}/${inName[3]}`)
  const m = norm(`${d.title}\n${d.text}`).match(/1[34]\d\d\/\d{1,2}\/\d{1,2}/)
  return m ? fa(m[0]) : "بدون تاریخ"
}

export function chunk(docs: Doc[]): Chunk[] {
  const all = docs.flatMap((d) => {
    const base = { doc: d.id, title: d.title, date: dateOf(d) }
    const parts = d.text.length > 900 ? d.text.split(/\n(?=## )/) : [d.text]
    return parts.map((text) => ({ ...base, text: text.trim() })).filter((c) => c.text)
  })
  return all.slice(0, MAX_CHUNKS)
}

// Meaning vectors, remembered by text so a document is only embedded once per server instance.
const vectors = new Map<string, number[]>()
const keyOf = (s: string) => createHash("sha1").update(s).digest("base64")

async function embed(texts: string[], taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY"): Promise<number[][]> {
  const missing = [...new Set(texts)].filter((t) => !vectors.has(keyOf(taskType + t)))
  if (missing.length) {
    const r = await gemini().models.embedContent({ model: "gemini-embedding-001", contents: missing, config: { taskType, outputDimensionality: 768 } })
    r.embeddings?.forEach((e, i) => {
      const v = e.values ?? []
      const len = Math.hypot(...v) || 1
      if (vectors.size > 4000) vectors.clear()
      vectors.set(keyOf(taskType + missing[i]), v.map((x) => x / len))
    })
  }
  return texts.map((t) => vectors.get(keyOf(taskType + t)) ?? [])
}

const STOP = new Set(["از", "به", "در", "و", "را", "که", "با", "برای", "این", "آن", "است", "یا", "هم", "تا", "های", "ها", "می", "ی", "اگر"])
const words = (s: string) => norm(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !STOP.has(w))

export async function searchKnowledge(docs: Doc[], query: string, top = 4): Promise<Hit[]> {
  const chunks = chunk(docs)
  if (!chunks.length) return []
  const bodies = chunks.map((c) => `${c.title}\n${c.text}`)

  // By word (BM25)
  const bags = bodies.map(words)
  const avg = bags.reduce((s, b) => s + b.length, 0) / bags.length
  const q = [...new Set(words(query))]
  // Count once, up front: how often each query word is in each piece (tf), and in how many pieces it appears (df).
  const asked = new Set(q)
  const inPieces = new Map<string, number>()
  const counts = bags.map((bag) => {
    const tfs = new Map<string, number>()
    for (const w of bag) if (asked.has(w)) tfs.set(w, (tfs.get(w) ?? 0) + 1)
    for (const w of tfs.keys()) inPieces.set(w, (inPieces.get(w) ?? 0) + 1)
    return tfs
  })
  const byWord = bags.map((bag, i) =>
    q.reduce((sum, w) => {
      const tf = counts[i].get(w) ?? 0
      if (!tf) return sum
      const df = inPieces.get(w) ?? 0
      return sum + (Math.log(1 + (bags.length - df + 0.5) / (df + 0.5)) * tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * bag.length) / avg))
    }, 0),
  )
  const maxWord = Math.max(...byWord, 0.001)

  // By meaning (cosine). If the embedding service is down, word search still answers.
  let byMeaning = chunks.map(() => 0)
  try {
    const [docVecs, [qVec]] = await Promise.all([embed(bodies, "RETRIEVAL_DOCUMENT"), embed([query], "RETRIEVAL_QUERY")])
    byMeaning = docVecs.map((v) => v.reduce((s, x, i) => s + x * (qVec[i] ?? 0), 0))
  } catch (e) {
    console.error("embed", e)
  }
  const lo = Math.min(...byMeaning)
  const hi = Math.max(...byMeaning)

  return chunks
    .map((c, i) => {
      const w = byWord[i] / maxWord
      const m = hi > lo ? (byMeaning[i] - lo) / (hi - lo) : 0
      return { doc: c.doc, title: c.title, date: c.date, text: c.text, byWord: w, byMeaning: m, score: 0.5 * w + 0.5 * m }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, top)
}
