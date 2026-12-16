// The exam from the command line: npm run exam -- [haiku|sonnet] [case id or kind] [broken version id]
import { CASES } from "../src/lib/cases.ts"
import { sitCase } from "../src/lib/exam.ts"
import { fullSetup } from "../src/lib/request.ts"
import { BROKEN } from "../src/lib/broken.ts"

const [brain = "haiku", pick = "", broken = ""] = process.argv.slice(2)
let setup = fullSetup({ brain: brain as "haiku" | "sonnet" })
const b = BROKEN.find((x) => x.id === broken)
if (b) setup = { ...setup, ...b.apply(setup) }
const list = CASES.filter((c) => !pick || pick === "all" || c.id === pick || c.kind === pick)
const t0 = Date.now()
const out = await Promise.all(list.map((c) => sitCase(c, setup).catch((e) => ({ id: c.id, error: String(e) }) as never)))
for (const r of out) {
  if ((r as { error?: string }).error) { console.log("ERR ", r.id, (r as { error?: string }).error); continue }
  console.log(`${r.pass ? "pass" : "FAIL"} ${r.id} $${r.costUsd.toFixed(4)} ${(r.ms / 1000).toFixed(1)}s tools=${r.trace.filter((e) => e.t === "tool").length}`)
  if (!r.pass || process.env.SHOW) console.log("   ", JSON.stringify({ n: r.number, s: r.source, b: r.behavior }), "\n   ", r.reply.replace(/\n/g, "\n    "))
}
console.log(`${brain} ${broken}: ${out.filter((r) => r.pass).length}/${out.length}  $${out.reduce((s, r) => s + (r.costUsd ?? 0), 0).toFixed(3)}  ${((Date.now() - t0) / 1000).toFixed(0)}s`)
