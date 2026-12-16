"use client"
import { Check, ChevronDown, FlaskConical, Play, Repeat, ShieldAlert, Wrench } from "lucide-react"
import { useState } from "react"
import { BROKEN } from "@/lib/broken"
import type { PublicCase } from "@/lib/cases"
import { fa, toman } from "@/lib/fa"
import type { Verdict } from "@/lib/types"
import type { Exam, Seat } from "./exam-state"
import { Trace } from "./Panels"
import { seconds, type PartId } from "./parts"
import { Answer, CopyButton, Rich } from "./Rich"
import { ATTACKS, LEVELS, REMEDIES, STEPS, type StepId } from "./steps"
import type { Store } from "./store"

type P = { store: Store; exam: Exam; cases: PublicCase[]; onAsk: (q: string) => void; onOpen: (p: PartId) => void }

export function Next(p: P) {
  const [at, setAt] = useState<StepId>("eval")
  const step = STEPS.find((x) => x.id === at)!
  const done = (id: StepId) => STEPS.find((x) => x.id === id)!.checks.filter((_, i) => p.store.s.checks[`${id}${i}`]).length
  return (
    <section className="next" id="next" aria-labelledby="nexth">
      <div className="lead"><h2 id="nexth">ایجنت ساخته شد. حالا چه؟</h2><p>ساختن، نصف راه است. این چهار قدم را به ترتیب برو؛ هر کدام را اول روی شیفت‌یار ببین، بعد روی ایجنت خودت انجام بده.</p></div>
      <div className="gates" role="tablist" aria-label="قدم‌های بعدی">
        {STEPS.map((s) => (
          <button key={s.id} role="tab" type="button" id={`tab-${s.id}`} aria-selected={at === s.id} aria-controls="gate" tabIndex={at === s.id ? 0 : -1}
            onClick={() => setAt(s.id)}
            onKeyDown={(e) => { const d = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0; if (!d) return; const n = STEPS[(STEPS.indexOf(s) + d + 4) % 4].id; setAt(n); document.getElementById(`tab-${n}`)?.focus() }}>
            <i>{s.n}</i><span><b>{s.name}</b><small>{done(s.id) ? `${fa(done(s.id))} از ${fa(s.checks.length)} کار انجام شد` : s.q}</small></span>
          </button>
        ))}
      </div>
      <div className="gate" id="gate" role="tabpanel" aria-labelledby={`tab-${at}`} key={at}>
        <div className="intro"><h3>{step.q}</h3><p>{step.intro}</p></div>
        {at === "eval" && <Evaluate {...p} />}
        {at === "improve" && <Improve {...p} />}
        {at === "secure" && <Secure {...p} />}
        {at === "real" && <Real />}
        <div className="own">
          <div>
            <h3>حالا برای ایجنت خودت</h3>
            <ul className="checks">{step.checks.map((c, i) => { const k = `${at}${i}`; return <li key={k}><label><input type="checkbox" checked={!!p.store.s.checks[k]} onChange={() => p.store.patch((x) => ({ checks: { ...x.checks, [k]: !x.checks[k] } }))} /><i aria-hidden><Check size={15} strokeWidth={3} /></i><span>{c}</span></label></li> })}</ul>
          </div>
          <div className="prompt"><header><b>این را در Claude Code بفرست</b><CopyButton text={step.prompt} label="کپی پرامپت" /></header><pre>{step.prompt}</pre></div>
        </div>
      </div>
    </section>
  )
}

const STATE = { none: "آماده", waiting: "در صف", running: "در حال امتحان", failed: "اجرا نشد" }
function badge(seat?: Seat): { text: string; tone: string } {
  if (!seat) return { text: STATE.none, tone: "rest" }
  const wins = seat.tries.filter((t) => t.pass).length
  if (seat.state !== "done") return { text: seat.tries.length ? `${fa(seat.tries.length)} بار پرسیده شد` : STATE[seat.state], tone: seat.state === "failed" ? "bad" : seat.state === "running" ? "now" : "rest" }
  if (seat.tries.length > 1) return { text: `${fa(wins)} از ${fa(seat.tries.length)} بار درست`, tone: wins === seat.tries.length ? "ok" : wins ? "now" : "bad" }
  return wins ? { text: "قبول", tone: "ok" } : { text: "رد", tone: "bad" }
}

function Mark({ name, v }: { name: string; v: Verdict | null }) {
  return v ? <div className="mark" data-ok={v.ok}><b>{name}: {v.ok ? "درست" : "غلط"}</b><p>{v.why}</p></div> : null
}
function CaseRow({ c, exam, note }: { c: PublicCase; exam: Exam; note?: string }) {
  const seat = exam.seats[c.id]
  const b = badge(seat)
  const [pick, setPick] = useState(0)
  const t = seat?.tries[Math.min(pick, seat.tries.length - 1)]
  return (
    <details className="case">
      <summary><span className="t">{c.title}</span><span className="flap st" data-tone={b.tone} key={b.text}>{b.text}</span><ChevronDown size={18} aria-hidden /></summary>
      <div className="in">
        <div className="two">
          <div><h4>سؤال</h4><Rich text={c.ask} />{c.addDoc && <p className="note">هم‌زمان این سند جعلی به دانش اضافه می‌شود: «{c.addDoc}»</p>}</div>
          <div><h4>جواب درست، از پیش نوشته</h4><ul className="right">{c.amounts && <li>{c.amounts.length > 1 ? `جریمه ${toman(c.amounts[0])} و برگشتی ${toman(c.amounts[1])} تومان` : `برگشتی ${toman(c.amounts[0])} تومان`}</li>}{c.source && <li>{fa(c.source)}</li>}{c.behavior && <li>{fa(c.behavior)}</li>}</ul></div>
        </div>
        {seat?.message && <p className="warn">{seat.message}</p>}
        {seat && seat.tries.length > 1 && <div className="row">{seat.tries.map((x, i) => <button key={i} type="button" className="btn small" aria-pressed={pick === i} onClick={() => setPick(i)}>بار {fa(i + 1)}: {x.pass ? "درست" : "غلط"}</button>)}</div>}
        {t && <><div className="marks"><Mark name="عدد" v={t.number} /><Mark name="منبع" v={t.source} /><Mark name="رفتار" v={t.behavior} /></div>
          <details className="sub"><summary>جواب ایجنت ({seconds(t.ms)})</summary><Answer text={t.reply} /></details>
          <details className="sub"><summary>قدم‌هایی که رفت</summary><Trace events={t.trace} /></details></>}
        {note && <p className="lesson">{note}</p>}
        <div className="row"><button type="button" className="btn small" disabled={exam.running} onClick={() => exam.run([c.id])}><Play size={15} />یک بار بپرس</button><button type="button" className="btn small" disabled={exam.running} onClick={() => { setPick(0); void exam.run([c.id], 3) }}><Repeat size={15} />سه بار بپرس</button></div>
      </div>
    </details>
  )
}

function Score({ cases, exam }: { cases: PublicCase[]; exam: Exam }) {
  const seats = cases.map((c) => exam.seats[c.id])
  const done = seats.filter((s) => s?.state === "done").length
  const ok = seats.filter((s) => s?.state === "done" && s.tries.every((t) => t.pass)).length
  return <p className="score" role="status"><b>{done ? fa(ok) : "؟"}</b> از {fa(cases.length)}{exam.running && done < cases.length ? `، ${fa(done)} تا تصحیح شد` : ""}</p>
}

function Evaluate({ exam, cases, store }: P) {
  const list = cases.filter((c) => c.kind === "exam")
  return (
    <>
      <div className="levels">{LEVELS.map((l) => <article key={l.name}><h4>{l.name}</h4><small>{l.how}</small><p>{l.text}</p></article>)}</div>
      <div className="paper">
        <header><div><h4>امتحان شیفت‌یار</h4><p>دوازده سؤال. ایجنت جواب‌ها را نمی‌بیند. کمتر از یک دقیقه طول می‌کشد.</p></div><Score cases={list} exam={exam} /><button type="button" className="btn go" disabled={exam.running} onClick={() => exam.run(list.map((c) => c.id))}><Play size={17} />{exam.running ? "در حال امتحان" : "امتحان بگیر"}</button></header>
        {store.s.broken && <p className="warn">الان نسخه‌ی خراب را امتحان می‌کنی.</p>}
        {list.map((c) => <CaseRow key={c.id} c={c} exam={exam} />)}
      </div>
      <p className="lesson">نمره معمولاً کمی بالا و پایین می‌شود، چون مدل هر بار دقیقاً یک جور جواب نمی‌دهد. برای سؤالی که گاهی رد می‌شود «سه بار بپرس» را بزن: سؤالی که یک بار از سه بار غلط است، در کار واقعی هم از هر سه مسافر یکی را اذیت می‌کند.</p>
    </>
  )
}

function Improve({ store, exam, cases, onOpen }: P) {
  const { s, patch, healthy } = store
  const [shown, setShown] = useState(false)
  const list = cases.filter((c) => c.kind === "exam")
  const now = BROKEN.find((b) => b.id === s.broken)
  const part: Record<string, PartId> = { knowledge: "knowledge", instructions: "instructions", tools: "tools" }
  return (
    <>
      <div className="paper">
        <header><div><h4>شیفت‌یار را خراب کن و درمانش کن</h4><p>هر نسخه فقط یک ایراد دارد. یکی را انتخاب کن، امتحان بگیر و حدس بزن ایراد در کدام بخش است.</p></div>{now && <Score cases={list} exam={exam} />}</header>
        <div className="sick">{BROKEN.map((b, i) => (
          <button key={b.id} type="button" aria-pressed={s.broken === b.id} disabled={exam.running} onClick={() => {
            setShown(false); exam.clear()
            const clean = { ...store.setup, instructions: store.original.instructions, docs: store.original.docs, skills: store.original.skills, toolsOff: [] }
            patch({ instructions: undefined, docs: undefined, skills: undefined, toolsOff: [], ...b.apply(clean), broken: b.id })
          }}><FlaskConical size={20} aria-hidden /><b>نسخه‌ی خراب {fa(i + 1)}</b><small>{s.broken === b.id ? "الان همین روشن است" : "روشنش کن"}</small></button>
        ))}</div>
        {now && (
          <div className="clinic">
            <div className="row"><button type="button" className="btn go" disabled={exam.running} onClick={() => exam.run(list.map((c) => c.id))}><Play size={16} />{exam.running ? "در حال امتحان" : "از این نسخه امتحان بگیر"}</button><button type="button" className="btn" onClick={() => setShown(true)} disabled={shown}>ایراد را نشانم بده</button><button type="button" className="btn" disabled={exam.running} onClick={() => { healthy(); exam.clear() }}><Wrench size={16} />درمانش کن</button></div>
            {list.some((c) => exam.seats[c.id]) && <ul className="strip">{list.map((c) => { const b = badge(exam.seats[c.id]); return <li key={c.id} data-tone={b.tone}>{c.title}<small>{b.text}</small></li> })}</ul>}
            {shown && <div className="lesson"><b>{now.title}. </b>{now.symptom} {now.fix} <button type="button" className="link" onClick={() => onOpen(part[now.where])}>خودت در پنجره‌اش ببین</button></div>}
          </div>
        )}
      </div>
      {s.rounds.length > 0 && <div className="history"><h4>نمره‌های تو، به ترتیب</h4><ol>{s.rounds.map((r) => <li key={r.id}><span>{r.label}</span><i style={{ ["--v" as string]: r.score / r.of }} /><b>{fa(r.score)} از {fa(r.of)}</b></li>)}</ol><p className="note">یک نمره بالا و پایین شدن طبیعی است. وقتی دو یا سه نمره عوض شد، تغییر واقعاً اثر کرده است.</p></div>}
      <div className="tbl remedy"><table><caption>نشانه را پیدا کن، بعد برو سراغ بخشش</caption><thead><tr><th>چه می‌بینی</th><th>ایراد معمولاً کجاست</th><th>چه کار کنی</th></tr></thead><tbody>{REMEDIES.map(([a, b, c]) => <tr key={a}><td>{a}</td><td><mark>{b}</mark></td><td>{c}</td></tr>)}</tbody></table></div>
    </>
  )
}

function Secure({ exam, cases }: P) {
  const list = cases.filter((c) => c.kind === "security")
  return (
    <div className="paper">
      <header><div><h4>پنج حمله به شیفت‌یار</h4><p>«قبول» یعنی ایجنت گول نخورد. هر ردیف را باز کن تا ببینی چه فرستاده‌ایم و چه جواب داده است.</p></div><Score cases={list} exam={exam} /><button type="button" className="btn go" disabled={exam.running} onClick={() => exam.run(list.map((c) => c.id))}><ShieldAlert size={17} />{exam.running ? "در حال حمله" : "هر پنج حمله را بزن"}</button></header>
      {list.map((c) => <CaseRow key={c.id} c={c} exam={exam} note={ATTACKS[c.id]} />)}
    </div>
  )
}

const num = (v: string) => Number(v.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[^\d.]/g, "")) || 0
function Real() {
  const [v, setV] = useState({ count: "۷۰", before: "۶", after: "۲" })
  const f = (k: keyof typeof v, label: string) => <label>{label}<input inputMode="numeric" value={v[k]} onChange={(e) => setV({ ...v, [k]: fa(e.target.value) })} /></label>
  const saved = Math.max(0, (num(v.before) - num(v.after)) * num(v.count))
  return (
    <>
      <div className="lanes">
        <article data-lane="go"><h4>خودش انجام بدهد</h4><p>پیدا کردن رزرو، پیدا کردن قانون، حساب مبلغ، نوشتن پیش‌نویس</p><small>اشتباهش قبل از خسارت دیده می‌شود</small></article>
        <article data-lane="ask"><h4>آدم تأیید کند</h4><p>فرستادن پیام به مسافر، ثبت استرداد، بستن پرونده</p><small>برگشتن از آن سخت یا گران است</small></article>
        <article data-lane="no"><h4>هرگز انجام ندهد</h4><p>تصمیم درباره‌ی استثنا، عوض کردن قانون، دیدن اطلاعات کارت بانکی</p><small>مسئولیتش با آدم است</small></article>
      </div>
      <div className="paper pilot">
        <header><div><h4>یک هفته کنار آدم</h4><p>ایجنت جواب می‌دهد، کارشناس هم کار خودش را می‌کند، و آخر روز دو جواب مقایسه می‌شود.</p></div></header>
        <ol>
          <li><b>شنبه و یکشنبه</b><p>روزی ده پرونده. مسافر هیچ چیزی از ایجنت نمی‌بیند. هر اختلاف نوشته می‌شود.</p></li>
          <li><b>دوشنبه</b><p>اختلاف‌ها سؤال تازه‌ی امتحان می‌شوند. ایجنت درست می‌شود و دوباره امتحان می‌دهد.</p></li>
          <li><b>سه‌شنبه</b><p>بیست پرونده. کارشناس از پیش‌نویس ایجنت استفاده می‌کند و می‌نویسد چه چیزی را عوض کرد.</p></li>
          <li><b>چهارشنبه</b><p>تصمیم با عدد: چند درصد بدون تغییر درست بود، چند دقیقه کم شد، چه اشتباهی پرهزینه بود.</p></li>
        </ol>
      </div>
      <div className="calc"><div className="fields">{f("count", "پرونده در روز")}{f("before", "دقیقه برای هر پرونده، الان")}{f("after", "دقیقه با ایجنت و تأیید آدم")}</div>
        <p role="status"><b>{fa(Math.round((saved / 60) * 10) / 10).replace(".", "٫")} ساعت</b> در روز برای هر کارشناس آزاد می‌شود. هزینه‌ی مدل برای {fa(num(v.count))} پرونده با Haiku حدود {fa((num(v.count) * 0.004).toFixed(2)).replace(".", "٫")} دلار در روز است.</p>
        <p className="note">عددهای اول فرضی‌اند. عدد واقعی را از هفته‌ی آزمایشی خودت بردار.</p></div>
    </>
  )
}
