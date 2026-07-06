export type RiskLevel = "low" | "medium" | "high" | "review"

export const riskTheme: Record<
  RiskLevel,
  {
    label: string
    badge: string
    panel: string
    text: string
    meter: string
  }
> = {
  low: {
    label: "低风险",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
    panel: "border-emerald-200 bg-emerald-50",
    text: "text-emerald-700",
    meter: "bg-emerald-500"
  },
  medium: {
    label: "中风险",
    badge: "border-amber-200 bg-amber-50 text-amber-700",
    panel: "border-amber-200 bg-amber-50",
    text: "text-amber-700",
    meter: "bg-amber-500"
  },
  high: {
    label: "高风险",
    badge: "border-red-200 bg-red-50 text-red-700",
    panel: "border-red-200 bg-red-50",
    text: "text-red-700",
    meter: "bg-red-500"
  },
  review: {
    label: "待复核",
    badge: "border-slate-200 bg-slate-100 text-slate-700",
    panel: "border-slate-200 bg-slate-100",
    text: "text-slate-700",
    meter: "bg-slate-500"
  }
}
