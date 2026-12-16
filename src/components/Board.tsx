"use client"
export type Row = { key: string; step: string; what: string; result: string; state: "now" | "ok" | "bad" | "rest" }

const REST: Row[] = [
  { key: "r1", step: "۱", what: "فکر می‌کند", result: "چه چیزی کم دارم؟", state: "rest" },
  { key: "r2", step: "۲", what: "ابزار صدا می‌زند", result: "رزرو، دانش، حساب", state: "rest" },
  { key: "r3", step: "۳", what: "جواب می‌دهد", result: "با عدد و منبع", state: "rest" },
]

/** A departures board, but the flights are the steps of the agent's loop. */
export function Board({ rows, busy }: { rows: Row[]; busy: boolean }) {
  const show = rows.length ? rows.slice(-3) : REST
  while (show.length < 3) show.push({ key: `e${show.length}`, step: "", what: "", result: "", state: "rest" })
  return (
    <section className="board" aria-label="حلقه‌ی ایجنت" aria-live="off">
      <header>
        <span><i className={busy ? "lamp on" : "lamp"} />{busy ? "حلقه در حال اجرا" : "حلقه‌ی ایجنت"}</span>
        <span>ساعت داستان ۱۰:۰۰، ۱۸ آذر</span>
      </header>
      <ul>
        {show.map((r, i) => (
          <li key={i} data-state={r.state}>
            <span className="flap n" key={`n${r.key}`}>{r.step}</span>
            <span className="flap w" key={`w${r.key}${r.what}`}>{r.what}</span>
            <span className="flap r" key={`r${r.key}${r.result}`}>{r.result}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
