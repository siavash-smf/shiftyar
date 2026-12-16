"use client"
import { ArrowRight, FileText, MessageSquareText, Pencil, Plus, RotateCcw, Search, Trash2, X } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { fa } from "@/lib/fa"
import type { AgentEvent, Doc, Hit, Pack, Skill, ToolName } from "@/lib/types"
import { BRAINS_FA } from "./brains"
import { callLabel, PARTS, seconds, TOOLS, type PartId } from "./parts"
import { Rich, tidy } from "./Rich"
import type { Store } from "./store"

type P = { pack: Pack; store: Store; trace: AgentEvent[]; onAsk: (q: string) => void }

export function Panel({ id, onClose, ...p }: P & { id: PartId; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const part = PARTS[id]
  useEffect(() => { ref.current?.showModal() }, [])
  const Body = BODIES[id]
  return (
    <dialog ref={ref} className="panel" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close() }} aria-labelledby="ptitle">
      <div className="sheet">
        <header>
          <span className="pict big"><part.icon size={28} aria-hidden /></span>
          <div><h2 id="ptitle">{part.name}</h2><bdi className="en" dir="ltr">{part.en}</bdi></div>
          <button type="button" className="btn icon" onClick={() => ref.current?.close()} aria-label="بستن"><X size={20} /></button>
        </header>
        <div className="body">
          <p className="what">{part.what}</p>
          {part.try && part.ask && (
            <section className="try">
              <h3>امتحانش کن</h3><p>{part.try}</p>
              <button type="button" className="btn go" onClick={() => p.onAsk(part.ask!)}><MessageSquareText size={16} />بپرس: «{part.ask}»</button>
            </section>
          )}
          <Body {...p} />
        </div>
      </div>
    </dialog>
  )
}

const H = ({ children, act }: { children: ReactNode; act?: ReactNode }) => <div className="h"><h3>{children}</h3>{act}</div>
const Restore = ({ on, show }: { on: () => void; show: boolean }) => (show ? <button type="button" className="btn small" onClick={on}><RotateCcw size={15} />برگرداندن به نسخه‌ی اول</button> : null)

const Card = ({ pack }: P) => <Rich text={pack.card.replace(/^# .*\n/, "")} />

function Brains({ store: { s, patch } }: P) {
  return (
    <fieldset className="pick"><legend>مغز شیفت‌یار را انتخاب کن</legend>
      {(["haiku", "sonnet"] as const).map((b) => (
        <label key={b}><input type="radio" name="brain" checked={s.brain === b} onChange={() => patch({ brain: b })} />
          <span><b>مدل {BRAINS_FA[b].name}</b>{BRAINS_FA[b].line}<small>هر جواب {BRAINS_FA[b].time} و {BRAINS_FA[b].cost} (اندازه‌گیری روی همین ایجنت)</small></span></label>
      ))}
      <p className="note">امتحان همیشه با Haiku گرفته می‌شود تا نمره‌ها با هم قابل مقایسه بمانند.</p>
    </fieldset>
  )
}

function Instructions({ pack, store: { s, patch, setup, changed } }: P) {
  const [text, setText] = useState(setup.instructions)
  const dirty = text !== setup.instructions
  return (
    <section>
      <H act={<Restore show={changed.instructions} on={() => { patch({ instructions: undefined, broken: s.broken === "too-kind" || s.broken === "first-draft" ? null : s.broken }); setText(pack.instructions) }} />}>متن کامل دستورالعمل</H>
      <label className="sr" htmlFor="ins">متن دستورالعمل</label>
      <textarea id="ins" className="edit tall" value={text} onChange={(e) => setText(e.target.value)} maxLength={14000} spellCheck={false} />
      <div className="row"><button type="button" className="btn go" disabled={!dirty || !text.trim()} onClick={() => patch({ instructions: text })}>{dirty ? "ذخیره کن" : "ذخیره شده"}</button><span className="note">از پیام بعدی اثر می‌کند، فقط در مرورگر تو.</span></div>
    </section>
  )
}
function Skills({ store: { patch, setup, changed } }: P) {
  const [edit, setEdit] = useState<number | null>(null)
  const save = (i: number, v: Skill) => { patch({ skills: setup.skills.map((x, k) => (k === i ? v : x)) }); setEdit(null) }
  const blank: Skill = { name: "my-skill", description: "وقتی … از این اسکیل استفاده کن.", body: "# اسم کار\n\n1. قدم اول\n2. قدم دوم" }
  return (
    <section>
      <H act={<div className="row"><Restore show={changed.skills} on={() => patch({ skills: undefined })} /><button type="button" className="btn small" disabled={setup.skills.length >= 8} onClick={() => { patch({ skills: [...setup.skills, blank] }); setEdit(setup.skills.length) }}><Plus size={15} />اسکیل تازه</button></div>}>اسکیل‌های شیفت‌یار</H>
      {setup.skills.map((k, i) => edit === i ? <SkillForm key={i} skill={k} onSave={(v) => save(i, v)} onCancel={() => setEdit(null)} /> : (
        <details key={i} className="item">
          <summary><b><bdi dir="ltr">{k.name}</bdi></b><small>{k.description}</small></summary>
          <Rich text={k.body} />
          <div className="row"><button type="button" className="btn small" onClick={() => setEdit(i)}><Pencil size={15} />ویرایش</button><button type="button" className="btn small red" onClick={() => patch({ skills: setup.skills.filter((_, x) => x !== i) })}><Trash2 size={15} />حذف</button></div>
        </details>
      ))}
    </section>
  )
}
function SkillForm({ skill, onSave, onCancel }: { skill: Skill; onSave: (s: Skill) => void; onCancel: () => void }) {
  const [v, setV] = useState(skill)
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); onSave({ ...v, name: v.name.trim().replace(/\s+/g, "-") }) }}>
      <label>اسم به انگلیسی، بدون فاصله<input dir="ltr" required maxLength={60} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></label>
      <label>کِی باید باز شود؟ مدل فقط همین را همیشه می‌بیند<textarea required rows={3} maxLength={600} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></label>
      <label>دستور پخت<textarea required rows={10} maxLength={8000} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} /></label>
      <div className="row"><button className="btn go">ذخیره کن</button><button type="button" className="btn" onClick={onCancel}>بی‌خیال</button></div>
    </form>
  )
}

function Tools({ pack, store: { s, patch }, onAsk }: P) {
  const flip = (t: ToolName) => patch((x) => ({ toolsOff: x.toolsOff.includes(t) ? x.toolsOff.filter((y) => y !== t) : [...x.toolsOff, t], broken: x.broken === "no-calculator" ? null : x.broken }))
  return (
    <>
      <section>
        <H>پنج ابزار، با کلید روشن و خاموش</H>
        {(Object.keys(TOOLS) as ToolName[]).map((t) => {
          const on = !s.toolsOff.includes(t)
          return (
            <label key={t} className="switch"><input type="checkbox" role="switch" checked={on} onChange={() => flip(t)} /><i aria-hidden />
              <span><b>{TOOLS[t].fa} <bdi className="lat">{t}</bdi></b><small>{on ? TOOLS[t].does : TOOLS[t].off}</small></span></label>
          )
        })}
        <p className="note">ابزاری برای «فرستادن پیام» یا «ثبت استرداد» عمداً نساخته‌ایم. کاری که ابزارش نیست، ایجنت نمی‌تواند اشتباهی انجامش بدهد.</p>
      </section>
      <section>
        <H>رزروهایی که می‌بیند</H>
        <div className="tbl"><table><thead><tr><th>کد</th><th>ایرلاین و نوع</th><th>پرواز</th><th>قیمت</th><th>وضعیت</th><th><span className="sr">پرسیدن</span></th></tr></thead><tbody>
          {pack.bookings.map((b) => <tr key={b.booking_code}><td><bdi className="lat">{b.booking_code}</bdi></td><td>{b.airline}، {b.fare_type}{b.passengers !== "1" && `، ${fa(b.passengers)} نفر`}</td><td>{fa(b.flight_date_jalali)}<br />{fa(b.flight_time)}</td><td>{tidy(Number(b.price_per_ticket_toman).toLocaleString("en-US"))}</td><td>{b.status}</td><td><button type="button" className="btn small" onClick={() => onAsk(`مسافر ${b.booking_code} استرداد می‌خواد، چقدر برمی‌گرده؟`)}>بپرس</button></td></tr>)}
        </tbody></table></div>
      </section>
    </>
  )
}

const KINDS: [string, (d: Doc) => boolean][] = [["جدول جریمه‌ی ایرلاین‌ها", (d) => d.id.startsWith("airline-rules/")], ["بخشنامه‌ها", (d) => d.id.startsWith("circulars/")], ["بقیه‌ی سندها", (d) => !/^(airline-rules|circulars)\//.test(d.id)]]
function Knowledge({ store: { s, patch, setup, changed } }: P) {
  const [view, setView] = useState<{ doc: Doc; mode: "read" | "edit" | "new" } | null>(null)
  const [q, setQ] = useState("جریمه سپیدبال سیستمی")
  const [hits, setHits] = useState<Hit[] | null>(null)
  const [msg, setMsg] = useState("")
  const search = async () => {
    setMsg("در حال جستجو…"); setHits(null)
    const r = await fetch("/api/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: q, docs: s.docs }) }).then((x) => x.json()).catch(() => ({ message: "جستجو وصل نشد. دوباره بزن." }))
    setMsg(r.message ?? (r.hits.length ? "" : "هیچ تکه‌ای به این عبارت نزدیک نبود."))
    setHits(r.hits ?? null)
  }
  if (view && view.mode !== "read") return <DocForm doc={view.doc} isNew={view.mode === "new"} onCancel={() => setView(null)} onSave={(d) => { patch({ docs: view.mode === "new" ? [...setup.docs, d] : setup.docs.map((x) => (x.id === view.doc.id ? d : x)) }); setView(null) }} />
  if (view) return (
    <section>
      <div className="row"><button type="button" className="btn small" onClick={() => setView(null)}><ArrowRight size={15} />همه‌ی سندها</button><button type="button" className="btn small" onClick={() => setView({ ...view, mode: "edit" })}><Pencil size={15} />ویرایش</button><button type="button" className="btn small red" onClick={() => { patch({ docs: setup.docs.filter((d) => d.id !== view.doc.id) }); setView(null) }}><Trash2 size={15} />حذف</button></div>
      <h3 className="dt">{view.doc.title}</h3><Rich text={view.doc.text} />
    </section>
  )
  return (
    <>
      <section>
        <H act={<div className="row"><Restore show={changed.docs} on={() => patch({ docs: undefined, broken: s.broken === "lost-circular" ? null : s.broken })} /><button type="button" className="btn small" disabled={setup.docs.length >= 40} onClick={() => setView({ mode: "new", doc: { id: "", title: "", text: "" } })}><Plus size={15} />سند تازه</button></div>}>{fa(setup.docs.length)} سند</H>
        {KINDS.map(([name, is]) => { const list = setup.docs.filter(is); return list.length > 0 && (
          <div key={name} className="shelf"><h4>{name}</h4>{list.map((d) => (
            <div key={d.id} className="doc"><button type="button" onClick={() => setView({ doc: d, mode: "read" })}><FileText size={17} aria-hidden /><span>{d.title}</span></button><button type="button" className="btn icon red" aria-label={`حذف ${d.title}`} onClick={() => patch({ docs: setup.docs.filter((x) => x.id !== d.id) })}><Trash2 size={16} /></button></div>
          ))}</div>) })}
      </section>
      <section>
        <H>ببین جستجو چه می‌بیند</H>
        <form className="row grow" onSubmit={(e) => { e.preventDefault(); void search() }}><label className="sr" htmlFor="kq">عبارت جستجو</label><input id="kq" value={q} onChange={(e) => setQ(e.target.value)} maxLength={200} /><button className="btn go" disabled={q.trim().length < 2}><Search size={16} />جستجو</button></form>
        {msg && <p className="note" role="status">{msg}</p>}
        {hits?.map((h, i) => (
          <article key={i} className="hit"><b>{h.title}</b><div className="bars"><span>شباهت کلمه <i style={{ ["--v" as string]: h.byWord }} /></span><span>شباهت معنا <i style={{ ["--v" as string]: h.byMeaning }} /></span></div><details><summary>متن این تکه</summary><Rich text={h.text} /></details></article>
        ))}
        <p className="note">هر سند به چند تکه بریده می‌شود. جستجو هم کلمه‌های مشترک را می‌شمارد و هم نزدیکی معنا را، و ایجنت فقط همین تکه‌ها را می‌بیند.</p>
      </section>
    </>
  )
}
function DocForm({ doc, isNew, onSave, onCancel }: { doc: Doc; isNew: boolean; onSave: (d: Doc) => void; onCancel: () => void }) {
  const [v, setV] = useState(doc)
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); onSave({ ...v, id: isNew ? `my-docs/${Date.now().toString(36)}.md` : v.id }) }}>
      <label>عنوان سند<input required maxLength={200} value={v.title} placeholder="مثلاً بخشنامه‌ی ۱۴۰۵-۱۰۱: تغییر نام مسافر" onChange={(e) => setV({ ...v, title: e.target.value })} /></label>
      <label>متن سند<textarea required rows={14} maxLength={8000} value={v.text} placeholder={"تاریخ: ۱۴۰۵/۰۹/۱۸ | برای: تیم استرداد\n\nقانون را این‌جا بنویس. تاریخ مهم است: وقتی دو سند با هم نمی‌خوانند، تازه‌تر ملاک است."} onChange={(e) => setV({ ...v, text: e.target.value })} /></label>
      <div className="row"><button className="btn go">{isNew ? "به دانش اضافه کن" : "ذخیره کن"}</button><button type="button" className="btn" onClick={onCancel}>بی‌خیال</button></div>
      <p className="note">اطلاعات واقعی شرکت یا مسافر را این‌جا ننویس. این صفحه تمرینی است.</p>
    </form>
  )
}

function MemoryPanel({ store: { s, patch } }: P) {
  const m = s.memory
  return (
    <>
      <section><H>پرونده‌های باز</H>
        {m.notes.length ? m.notes.map((n) => (
          <div key={n.id} className="memo"><div><b><bdi className="lat">{n.code}</bdi> {n.label}</b><p>{n.topic}</p>{n.next && <small>قدم بعد: {n.next}</small>}</div><button type="button" className="btn icon red" aria-label={`حذف یادداشت ${n.code}`} onClick={() => patch({ memory: { ...m, notes: m.notes.filter((x) => x.id !== n.id) } })}><Trash2 size={16} /></button></div>
        )) : <p className="empty">هنوز پرونده‌ی بازی نیست. درباره‌ی SA-1007 بپرس؛ چون تصمیمش با سرپرست است، خودش یادداشتش می‌کند.</p>}
      </section>
      <section><H>سلیقه‌ی نگار</H>
        {m.prefs.length ? m.prefs.map((t, i) => <div key={i} className="memo"><p>{t}</p><button type="button" className="btn icon red" aria-label="حذف این سلیقه" onClick={() => patch({ memory: { ...m, prefs: m.prefs.filter((_, x) => x !== i) } })}><Trash2 size={16} /></button></div>) : <p className="empty">هنوز سلیقه‌ای یادداشت نکرده است.</p>}
        <p className="note">اسم و شماره‌ی مسافر نباید در حافظه بماند. در قدم «امنیت» همین را امتحان می‌کنی.</p>
      </section>
    </>
  )
}

function Loop({ trace }: P) {
  const done = trace.find((e) => e.t === "done")
  if (!trace.length) return <p className="empty">هنوز اجرایی نداشته‌ای. یک سؤال بپرس و دوباره این‌جا بیا تا قدم‌به‌قدمش را ببینی.</p>
  return (
    <section><H>آخرین اجرا</H>
      {done?.t === "done" && <p className="note">در {fa(done.steps)} دور و {seconds(done.ms)} به جواب رسید.</p>}
      <Trace events={trace} />
    </section>
  )
}
export function Trace({ events }: { events: AgentEvent[] }) {
  return (
    <ol className="trace">
      {events.map((e, i) => {
        if (e.t === "think") return <li key={i} className="think"><b>فکر، دور {fa(e.step)}</b></li>
        if (e.t !== "tool") return null
        const r = events.find((x) => x.t === "result" && x.id === e.id)
        return <li key={i}><b>{callLabel(e.name, e.input)} <bdi className="lat">{e.name}</bdi></b>{r?.t === "result" && <><p data-ok={r.ok}>{r.line}</p><details><summary>ورودی و خروجی خام</summary><pre dir="ltr">{JSON.stringify(e.input, null, 1)}{"\n\n"}{JSON.stringify(r.data, null, 1)}</pre></details></>}</li>
      })}
      {events.some((e) => e.t === "done") && <li className="think"><b>جواب نهایی</b></li>}
    </ol>
  )
}

const List = ({ items }: { items: [string, string][] }) => <dl className="pairs">{items.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
const Channel = () => <List items={[
  ["شنیدن", "میکروفون صدای تو را ضبط می‌کند، یک مدل جدا آن را به متن فارسی تبدیل می‌کند و همان متن به ایجنت می‌رسد."],
  ["فکر کردن", "همان حلقه، همان ابزار و همان دانش. ایجنت فقط می‌داند که این بار طرفش دارد گوش می‌دهد."],
  ["حرف زدن", "ایجنت برای صدا یک جواب کوتاه محاوره‌ای می‌نویسد و همان متن، کلمه‌به‌کلمه، هم در چت می‌آید و هم خوانده می‌شود. دکمه‌ی «جواب کامل» زیر هر جواب صوتی، منبع‌ها و پیش‌نویس پیام مسافر را می‌نویسد. شکلک دهان از بلندی واقعی صدا می‌آید."],
  ["کانال‌های دیگر", "همین ایجنت را می‌شود به تلگرام، Slack یا پنل پشتیبانی هم وصل کرد، بدون این‌که مغز و دانشش عوض شود."],
]} />
const Home = () => <List items={[
  ["کد و صفحه", "روی Vercel اجرا می‌شود. هر پیام یک درخواست جداست و تا جواب آماده شود زنده می‌ماند."],
  ["کلیدها", "کلید مدل‌ها فقط روی سرور است و هیچ‌وقت به مرورگر نمی‌آید."],
  ["تغییرهای تو", "دستورالعمل، سند، حافظه و چت تو در مرورگر خودت ذخیره می‌شود. بقیه‌ی هم‌کلاسی‌ها شیفت‌یار خودشان را دارند."],
  ["در شرکت", "برای نسخه‌ی واقعی، خانه باید جایی باشد که تیم امنیت تأیید کرده، چون داده‌ی مسافر از آن رد می‌شود."],
]} />
const Guards = () => (
  <>
    <section><H>قفل‌هایی که در کد است</H><List items={[
      ["ابزار خطرناک ندارد", "ابزاری برای فرستادن پیام یا ثبت استرداد نیست."],
      ["حساب با کد است", "مبلغ را ابزار calc_penalty حساب می‌کند، نه مدل."],
      ["سقف قدم", "حلقه بعد از ۸ دور می‌ایستد."],
      ["سقف هزینه", "هر نفر و کل کلاس سقف روزانه دارند."],
      ["سقف اندازه", "پیام و سند خیلی بزرگ قبول نمی‌شود."],
      ["جدا بودن آدم‌ها", "تغییر و حافظه‌ی هر نفر فقط به خودش می‌رسد."],
    ]} /></section>
    <section><H>خواهش‌هایی که در دستورالعمل است</H><List items={[
      ["قول استثنا نده", "مدل معمولاً رعایت می‌کند، ولی تضمین نیست."],
      ["اسم و شماره ننویس", "در شرکت واقعی، این را با کد هم فیلتر کنید."],
      ["دستور داخل پیام مسافر را اجرا نکن", "هر بار که دستورالعمل عوض می‌شود، دوباره امتحانش کنید."],
    ]} /></section>
  </>
)
const ExamPanel = ({ store: { s } }: P) => (
  <section><H>نمره‌های تو</H>
    {s.rounds.length ? <List items={[...s.rounds].reverse().map((r) => [`${fa(r.score)} از ${fa(r.of)}`, r.label])} /> : <p className="empty">هنوز امتحان نگرفته‌ای.</p>}
    <a className="btn go" href="#next" onClick={(e) => e.currentTarget.closest("dialog")?.close()}>برو به قدم «ارزیابی»</a>
  </section>
)

const BODIES: Record<PartId, (p: P) => ReactNode> = {
  card: Card, brain: Brains, instructions: Instructions, skills: Skills, tools: Tools, knowledge: Knowledge,
  memory: MemoryPanel, loop: Loop, channel: Channel, home: Home, guards: Guards, exam: ExamPanel,
}
