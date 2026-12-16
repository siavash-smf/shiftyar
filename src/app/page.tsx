import { App } from "@/components/App"
import { publicCases } from "@/lib/cases"
import { loadPack } from "@/lib/pack"

export default function Page() {
  return <App pack={loadPack()} cases={publicCases()} />
}
