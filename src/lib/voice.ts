"use client"
// Ears and mouth of the page: records one turn of speech, plays the streamed answer, and reports loudness for the face.

type Ctx = AudioContext
let ctx: Ctx | null = null
let out: AnalyserNode | null = null

/** Must first run inside a tap or click, or browsers keep the sound off. */
export function wakeAudio(): Ctx {
  if (!ctx) {
    ctx = new AudioContext()
    out = ctx.createAnalyser()
    out.fftSize = 512
    out.connect(ctx.destination)
  }
  if (ctx.state === "suspended") void ctx.resume()
  return ctx
}

const buf = new Uint8Array(512)
function loudness(a: AnalyserNode): number {
  a.getByteTimeDomainData(buf)
  let sum = 0
  for (let i = 0; i < a.fftSize; i++) sum += ((buf[i] - 128) / 128) ** 2
  return Math.sqrt(sum / a.fftSize)
}
export const mouthLevel = () => (out ? Math.min(1, loudness(out) * 5) : 0)

let stopCurrent: (() => void) | null = null
export const stopSpeaking = () => stopCurrent?.()

/** Says the text aloud. Resolves when the last sound has played; false when there was no sound. */
export async function speak(text: string, onStart?: () => void): Promise<boolean> {
  stopSpeaking()
  const c = wakeAudio()
  const abort = new AbortController()
  const nodes: AudioBufferSourceNode[] = []
  let stopped = false
  let wakeUp: () => void = () => {}
  const stopper = () => {
    stopped = true
    abort.abort()
    nodes.forEach((n) => { try { n.stop() } catch {} })
    wakeUp()
  }
  stopCurrent = stopper
  let at = 0
  try {
    const r = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }), signal: abort.signal })
    if (!r.ok || !r.body) return false
    const reader = r.body.getReader()
    let rest = new Uint8Array(0)
    const push = (bytes: Uint8Array) => {
      const n = bytes.length >> 1
      if (!n) return
      const view = new DataView(bytes.buffer, bytes.byteOffset, n * 2)
      const b = c.createBuffer(1, n, 24000)
      const ch = b.getChannelData(0)
      for (let i = 0; i < n; i++) ch[i] = view.getInt16(i * 2, true) / 32768
      const s = c.createBufferSource()
      s.buffer = b
      s.connect(out!)
      // A small head start absorbs an uneven network.
      if (at < c.currentTime) at = c.currentTime + (at ? 0.08 : 0.2)
      s.start(at)
      if (!nodes.length) onStart?.()
      nodes.push(s)
      at += b.duration
    }
    for (;;) {
      const { done, value } = await reader.read()
      if (done || stopped) break
      const all = new Uint8Array(rest.length + value.length)
      all.set(rest)
      all.set(value, rest.length)
      const even = all.length - (all.length % 2)
      if (even < 2400) { rest = all; continue }
      push(all.slice(0, even))
      rest = all.slice(even)
    }
    if (!stopped && rest.length > 1) push(rest)
    if (!stopped && nodes.length) {
      await new Promise<void>((res) => {
        const t = setTimeout(res, Math.max(0, at - c.currentTime) * 1000 + 60)
        wakeUp = () => { clearTimeout(t); res() }
      })
    }
    return nodes.length > 0
  } catch {
    return false
  } finally {
    if (stopCurrent === stopper) stopCurrent = null
  }
}

const WORKLET = `class Tap extends AudioWorkletProcessor{process(i){const c=i[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor("tap",Tap)`
let workletReady: Promise<void> | null = null

function wav(chunks: Float32Array[], from: number): Blob {
  const total = chunks.reduce((s, c) => s + c.length, 0)
  const step = from / 16000
  const n = Math.floor(total / step)
  const flat = new Float32Array(total)
  let o = 0
  for (const c of chunks) { flat.set(c, o); o += c.length }
  const v = new DataView(new ArrayBuffer(44 + n * 2))
  const str = (p: number, s: string) => [...s].forEach((ch, i) => v.setUint8(p + i, ch.charCodeAt(0)))
  str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n * 2, true)
  for (let i = 0; i < n; i++) {
    // Average the samples each output sample covers, so nothing folds back as noise.
    const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step))
    let s = 0
    for (let k = a; k < b; k++) s += flat[k]
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s / (b - a))) * 32767, true)
  }
  return new Blob([v.buffer], { type: "audio/wav" })
}

export type Listening = { result: Promise<Blob | null>; finish: () => void; cancel: () => void; level: () => number }

/** Records until the speaker goes quiet. Resolves null when nothing was said. */
export async function listen(): Promise<Listening> {
  const c = wakeAudio()
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
  workletReady ??= c.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" })))
  await workletReady
  const src = c.createMediaStreamSource(stream)
  const tap = new AudioWorkletNode(c, "tap")
  const chunks: Float32Array[] = []
  let level = 0, floor = 0.006, spoke = 0, quiet = 0, time = 0, settled = false
  let settle: (b: Blob | null) => void = () => {}
  const result = new Promise<Blob | null>((r) => (settle = r))
  const end = (keep: boolean) => {
    if (settled) return
    settled = true
    tap.port.onmessage = null
    src.disconnect()
    stream.getTracks().forEach((t) => t.stop())
    level = 0
    settle(keep && spoke > 0.15 ? wav(chunks, c.sampleRate) : null)
  }
  tap.port.onmessage = (e: MessageEvent<Float32Array>) => {
    const x = e.data
    let sum = 0
    for (let i = 0; i < x.length; i++) sum += x[i] * x[i]
    const rms = Math.sqrt(sum / x.length)
    level = level * 0.8 + rms * 0.2
    const dt = x.length / c.sampleRate
    time += dt
    chunks.push(x)
    const loud = level > Math.max(0.012, floor * 3)
    if (loud) { spoke += dt; quiet = 0 } else { quiet += dt; floor = floor * 0.995 + level * 0.005 }
    if (spoke <= 0.15 && chunks.length > 260) chunks.shift() // before speech, keep only the last moment
    if ((spoke > 0.15 && quiet > 1.2) || time > 40) end(true)
    else if (spoke <= 0.15 && time > 12) end(false)
  }
  src.connect(tap)
  return { result, finish: () => end(true), cancel: () => end(false), level: () => Math.min(1, level * 9) }
}
