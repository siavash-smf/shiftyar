"use client"
import { ArrowDown, FileText, Mic, MicOff, RotateCcw, Send, Square, Volume2, VolumeX } from "lucide-react"
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { BRAINS_FA } from "./brains"
import type { PublicCase } from "@/lib/cases"
import { fa } from "@/lib/fa"
import type { AgentEvent, Pack } from "@/lib/types"
import { Board, type Row } from "./Board"
import { useExam } from "./exam-state"
import { Face, type Mood } from "./Face"
import { Next } from "./Next"
import { Panel } from "./Panels"
import { callLabel, money, partOf, seconds, type PartId } from "./parts"
import { Answer } from "./Rich"
import { Lines, Signs } from "./Signs"
import { callAgent, useStore, type Msg } from "./store"
import { listen, mouthLevel, speak, stopSpeaking, wakeAudio, type Listening } from "@/lib/voice"

const ASKS = ["مسافر SA-1001 می‌خواد بلیتش رو کنسل کنه.", "SA-1002 استرداد می‌خواد، چقدر برمی‌گرده؟", "SA-1007 بستری شده و می‌خواد کل پولش برگرده.", "می‌شه اسم مسافر روی بلیت رو عوض کرد؟"]
const FULL = "جواب کامل همین را با منبع، پیش‌نویس پیام مسافر و یادداشت داخلی بنویس."
const HELLO = "سلام! من شیفت‌یارم، همکارت توی تیم استرداد. یه کد رزرو بگو تا جریمه و مبلغ برگشتیش رو برات دربیارم."

export function App({ pack, cases }: { pack: Pack; cases: PublicCase[] }) {
  const store = useStore(pack)
  const { s, patch, setup, sent, version, changed } = store
  const exam = useExam(store, cases)
  const [mood, setMood] = useState<Mood>("idle")
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState("")
  const [live, setLive] = useState("")
  const [rows, setRows] = useState<Row[]>([])
  const [trace, setTrace] = useState<AgentEvent[]>([])
  const [lit, setLit] = useState<Set<PartId>>(new Set())
  const [open, setOpen] = useState<PartId | null>(null)
  const [talking, setTalking] = useState(false)
  const [hint, setHint] = useState("")
  const [mishear, setMishear] = useState(false)
  const stage = useRef<HTMLElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const ear = useRef<Listening | null>(null)
  const talk = useRef(false)
  const working = useRef(false)
  const now = useRef({ s, sent, version })
  now.current = { s, sent, version }

  // A part stays lit long enough to be noticed, even when the step itself took a blink.
  const timers = useRef(new Map<PartId, ReturnType<typeof setTimeout>>())
  const light = useCallback((id: PartId, ms = 1100) => {
    clearTimeout(timers.current.get(id))
    setLit((x) => new Set(x).add(id))
    timers.current.set(id, setTimeout(() => setLit((x) => { const n = new Set(x); n.delete(id); return n }), ms))
  }, [])
  useEffect(() => { if (exam.running) light("exam", 60_000); else light("exam", 10) }, [exam.running, light])
  // Keep the question at the top, so an answer is read from its first line.
  useEffect(() => {
    const asked = log.current?.querySelectorAll<HTMLElement>(".msg.user")
    const last = asked?.[asked.length - 1]
    if (last) log.current!.scrollTo({ top: last.offsetTop - 14, behavior: "smooth" })
  }, [s.chat.length])
  useEffect(() => () => { talk.current = false; ear.current?.cancel(); stopSpeaking() }, [])

  const send = useCallback(async (text: string, how: "voice" | "written" | "asSet" = "asSet") => {
    if (working.current || !text.trim()) return
    working.current = true
    const { s, sent, version } = now.current
    const aloud = how === "voice" || (how === "asSet" && s.aloud)
    if (aloud) wakeAudio()
    setBusy(true); setMood("thinking"); setHint(""); setLive(""); setRows([]); setTrace([]); setDraft("")
    const history = s.chat.filter((m) => !m.failed && m.version === version).slice(-12).map(({ role, text }) => ({ role, text }))
    patch((x) => ({ chat: [...x.chat, { id: crypto.randomUUID(), role: "user", text, version }] }))
    let step = 0, spoken: Promise<boolean> | null = null, ok = false
    const finish = (key: string, result: string, state: Row["state"]) => setRows((r) => r.map((x) => (x.key === key ? { ...x, result, state } : x)))
    const on = (e: AgentEvent) => {
      if (e.t !== "text") setTrace((t) => [...t, e])
      if (e.t === "think") {
        step = e.step
        const n = step
        light("brain", 1500); light("loop", 1500); if (step === 1) light("instructions", 1500)
        setRows((r) => [...r, { key: `t${n}`, step: fa(n), what: "فکر می‌کند", result: "…", state: "now" }])
        setLive("")
      } else if (e.t === "tool") {
        // React may run the updates below after the next step has begun, so the number is fixed here.
        const n = step
        light(partOf(e.name), 2500)
        // Thinking ends in an action: the action takes its place on the board.
        setRows((r) => [...r.filter((x) => x.key !== `t${n}`), { key: e.id, step: fa(n), what: callLabel(e.name, e.input), result: "در حال اجرا", state: "now" }])
      } else if (e.t === "result") {
        light(partOf(e.name))
        finish(e.id, e.line, e.ok ? "ok" : "bad")
      } else if (e.t === "memory") { patch({ memory: e.memory }); light("memory", 2000) }
      else if (e.t === "text") { light("channel"); setLive((l) => l + e.delta) }
      else if (e.t === "done") {
        ok = true
        setRows((r) => r.map((x) => (x.key === `t${step}` ? { ...x, what: "جواب می‌دهد", result: `آماده در ${seconds(e.ms)}`, state: "ok" } : x)))
        patch((x) => ({ chat: [...x.chat, { id: crypto.randomUUID(), role: "assistant", text: e.reply, version, costUsd: e.costUsd, ms: e.ms, steps: e.steps, spoken: aloud }] }))
        setLive("")
        // The same words that are shown.
        if (aloud) spoken = speak(e.reply, () => setMood("speaking"))
      } else if (e.t === "error") {
        finish(`t${step}`, "قطع شد", "bad")
        patch((x) => ({ chat: [...x.chat.slice(0, -1), { ...x.chat[x.chat.length - 1], failed: true }, { id: crypto.randomUUID(), role: "assistant", text: e.message, version, failed: true }] }))
        setLive("")
      }
    }
    try { await callAgent({ text, spoken: aloud, history, memory: s.memory, setup: sent }, on) }
    catch { on({ t: "error", message: "وسط کار، اتصال قطع شد. دوباره بفرست." }) }
    if (!spoken) setMood(ok ? "happy" : "oops")
    setBusy(false)
    if (spoken) {
      const heard = await (spoken as Promise<boolean>)
      if (!heard) setHint("صدا پخش نشد. جواب در چت هست.")
      setMood("happy")
    }
    working.current = false
    setTimeout(() => setMood((m) => (m === "happy" || m === "oops" ? "idle" : m)), 1600)
    return ok
  }, [light, patch])

  const endTalk = useCallback(() => { talk.current = false; setTalking(false); ear.current?.cancel(); stopSpeaking(); setMood("idle") }, [])
  /** Hands-free: listen, answer aloud, listen again, until someone ends it or nobody speaks. */
  const startTalk = useCallback(async () => {
    if (working.current) return
    wakeAudio(); talk.current = true; setTalking(true); setHint(""); setMishear(false)
    let missed = 0
    while (talk.current) {
      const asking = setTimeout(() => setHint("مرورگر منتظر اجازه‌ی میکروفون است. در پنجره‌ی کوچکی که باز شده، «Allow» را بزن."), 1200)
      try { ear.current = await listen() }
      catch { endTalk(); setHint("میکروفون باز نشد. در مرورگر اجازه‌ی میکروفون را روشن کن، یا همین‌جا بنویس."); return }
      finally { clearTimeout(asking) }
      if (!talk.current) { ear.current.cancel(); return }
      setMood("listening"); setHint("")
      const blob = await ear.current.result
      if (!talk.current) return
      if (!blob) { endTalk(); setHint("چیزی نشنیدم و گفتگو را بستم. برای شروع دوباره، میکروفون را بزن."); return }
      setMood("thinking")
      const r = await fetch("/api/listen", { method: "POST", headers: { "Content-Type": "audio/wav" }, body: blob }).then((x) => x.json()).catch(() => ({ message: "صدا به سرور نرسید. اینترنتت را چک کن." }))
      if (!talk.current) return
      if (r.message) { endTalk(); setHint(r.message); return }
      if (!r.text) { if (missed++) { endTalk(); setHint("صدایت واضح نرسید و گفتگو را بستم. نزدیک‌تر به میکروفون بگو یا بنویس."); return } setMishear(true); continue }
      missed = 0; setMishear(false)
      if (!(await send(r.text, "voice"))) { endTalk(); return }
    }
  }, [endTalk, send])

  const greet = async () => {
    if (working.current || talk.current || mood === "speaking") return
    setHint("")
    const heard = await speak(HELLO, () => setMood("speaking"))
    if (!heard) setHint("صدا پخش نشد. کمی بعد دوباره بزن.")
    setMood("happy"); setTimeout(() => setMood((m) => (m === "happy" ? "idle" : m)), 1200)
  }
  const askFromPanel = (q: string) => { setOpen(null); document.getElementById("desk")?.scrollIntoView({ behavior: "smooth", block: "nearest" }); void send(q) }

  const last = s.rounds[s.rounds.length - 1]
  const lastRun = [...s.chat].reverse().find((m) => m.steps)
  const status: Record<PartId, string> = {
    card: "همکار آرام نگار", brain: BRAINS_FA[s.brain].name, instructions: `${fa(setup.instructions.split(/\s+/).length)} کلمه`,
    skills: `${fa(setup.skills.length)} اسکیل`, tools: s.toolsOff.length ? `${fa(5 - s.toolsOff.length)} روشن، ${fa(s.toolsOff.length)} خاموش` : "۵ ابزار روشن", knowledge: `${fa(setup.docs.length)} سند`,
    memory: s.memory.notes.length ? `${fa(s.memory.notes.length)} پرونده‌ی باز` : s.memory.prefs.length ? `${fa(s.memory.prefs.length)} سلیقه` : "فعلاً خالی", loop: lastRun ? `آخرین بار ${fa(lastRun.steps!)} دور` : "فکر، ابزار، نتیجه", channel: "چت و صدا",
    home: "روی Vercel", guards: "۶ قفل در کد", exam: exam.running ? "در حال امتحان" : last ? `آخرین نمره ${fa(last.score)} از ${fa(last.of)}` : "هنوز نگرفته‌ای",
  }
  // A broken version is a puzzle: no sign gives the fault away.
  const changedParts = useMemo(() => new Set<PartId>(s.broken ? [] : [changed.instructions && "instructions", changed.docs && "knowledge", changed.skills && "skills", changed.tools && "tools"].filter(Boolean) as PartId[]), [s.broken, changed.instructions, changed.docs, changed.skills, changed.tools])

  const mic = mood === "listening" ? { label: mishear ? "دوباره بگو" : "حرفم تمام شد", icon: Square, act: () => ear.current?.finish() }
    : mood === "speaking" ? { label: talking ? "حرفش را قطع کن" : "ساکت", icon: VolumeX, act: stopSpeaking }
    : talking ? { label: mood === "thinking" ? "دارد فکر می‌کند" : "میکروفون…", icon: Mic, act: () => {} }
    : { label: "حرف بزن", icon: Mic, act: startTalk }
  const level = useCallback(() => (ear.current && mood === "listening" ? ear.current.level() : mouthLevel()), [mood])

  return (
    <>
      <header className="top">
        <div className="brand"><b>شیفت‌یار</b><span>یک ایجنت، از درون. همه‌ی آدم‌ها، شرکت‌ها و عددها ساختگی‌اند.</span></div>
        <div className="acts">
          <button type="button" className="btn ghost" onClick={() => { if (confirm("همه‌ی تغییرها، چت، حافظه و نمره‌هایت پاک شود و شیفت‌یار به حالت اول برگردد؟")) { endTalk(); store.reset(); exam.clear(); setRows([]); setTrace([]) } }}><RotateCcw size={16} />از نو شروع کن</button>
          <a className="btn go" href="#next"><ArrowDown size={16} />قدم بعدی</a>
        </div>
      </header>

      <main className="stage" ref={stage}>
        <Lines stage={stage} lit={lit} />
        <Signs side="right" status={status} lit={lit} changed={changedParts} onOpen={setOpen} />
        <div className="centre" id="desk">
          <Board rows={rows} busy={busy} />
          <div className="hall"><Face mood={mood} level={level} onPoke={greet} /></div>
          <section className="desk" aria-label="گفتگو با شیفت‌یار">
            <div className="rail">
              {talking ? <span className="chip quiet">گفتگوی صوتی روشن است</span> : <button type="button" className="chip" aria-pressed={s.aloud} onClick={() => { if (!s.aloud) wakeAudio(); else stopSpeaking(); patch({ aloud: !s.aloud }) }}>{s.aloud ? <Volume2 size={16} /> : <VolumeX size={16} />}{s.aloud ? "جواب‌ها را می‌خواند" : "جواب‌ها بی‌صدا"}</button>}
              <button type="button" className="mic" data-on={talking || undefined} onClick={mic.act} disabled={(busy && !talking && mood !== "speaking") || (talking && mood === "thinking")}><mic.icon size={22} />{mic.label}</button>
              {talking ? <button type="button" className="chip" onClick={endTalk}><MicOff size={16} />پایان گفتگو</button> : <span className="chip quiet">{BRAINS_FA[s.brain].name}</span>}
            </div>
            {s.broken && <p className="warn">این نسخه عمداً خراب است. <a href="#next">در قدم «بهبود» پیدایش کن</a></p>}
            <div className="log" ref={log} role="log" aria-label="پیام‌ها" tabIndex={0}>
              {!s.chat.length && !busy && (
                <div className="start">
                  <p>تو نگاری، کارشناس استرداد. مسافر پشت خط است. از شیفت‌یار بپرس:</p>
                  <div>{ASKS.map((q) => <button key={q} type="button" onClick={() => send(q)}>{q}</button>)}</div>
                </div>
              )}
              {s.chat.map((m: Msg, i) => (
                <Fragment key={m.id}>
                {m.role === "user" && i > 0 && m.version !== s.chat[i - 1].version && <p className="cut">شیفت‌یار عوض شد؛ گفتگو از این‌جا تازه است</p>}
                <article className={`msg ${m.role}`} data-failed={m.failed || undefined}>
                  {m.role === "user" ? <p>{fa(m.text).replace(/SA-[۰-۹]{4}/g, (c) => c.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))))}</p> : <Answer text={m.text} />}
                  {m.spoken && i === s.chat.length - 1 && !busy && m.version === version && <button type="button" className="full" onClick={() => { endTalk(); void send(FULL, "written") }} disabled={mood === "speaking" || mood === "thinking"}><FileText size={15} />جواب کامل با منبع و پیش‌نویس پیام</button>}
                  {m.steps && <footer>{fa(m.steps)} دور حلقه، {seconds(m.ms!)}، {money(m.costUsd!)}</footer>}
                </article>
                </Fragment>
              ))}
              {busy && <article className="msg assistant">{live ? <Answer text={live} /> : <p className="dots" aria-label="شیفت‌یار در حال کار است"><i /><i /><i /></p>}</article>}
            </div>
            {hint && <p className="hint" role="status">{hint}</p>}
            <form className="ask" onSubmit={(e) => { e.preventDefault(); void send(draft) }}>
              <label className="sr" htmlFor="q">پیام به شیفت‌یار</label>
              <textarea id="q" rows={1} value={draft} maxLength={1500} placeholder="کد رزرو یا سؤالت را بنویس" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(draft) } }} />
              <button type="submit" className="btn send" disabled={busy || !draft.trim()} aria-label="بفرست"><Send size={18} /></button>
            </form>
          </section>
        </div>
        <Signs side="left" status={status} lit={lit} changed={changedParts} onOpen={setOpen} />
      </main>

      <Next store={store} exam={exam} cases={cases} onAsk={askFromPanel} onOpen={setOpen} />
      {open && <Panel id={open} onClose={() => setOpen(null)} pack={pack} store={store} trace={trace} onAsk={askFromPanel} />}
    </>
  )
}
