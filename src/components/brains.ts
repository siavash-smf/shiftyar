import type { Brain } from "@/lib/types"
// Measured on this agent's own exam, 15 December 2026.
export const BRAINS_FA: Record<Brain, { name: string; line: string; time: string; cost: string }> = {
  haiku: { name: "Haiku 5.5", line: "سریع و ارزان. وقتی دستورالعمل و ابزارها روشن‌اند، برای همین کار کافی است.", time: "۸ تا ۱۲ ثانیه", cost: "حدود ۰٫۴ سنت" },
  sonnet: { name: "Sonnet 5.5", line: "دقیق‌تر در حالت‌های پیچیده، ولی گران‌تر. هر نفر روزی ۶ پیام با آن دارد.", time: "۱۲ تا ۱۵ ثانیه", cost: "۵ تا ۹ سنت" },
}
