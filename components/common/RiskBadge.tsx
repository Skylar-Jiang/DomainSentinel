import { riskTheme, type RiskLevel } from "@/lib/risk-theme"
import { cn } from "@/lib/utils"

export function RiskBadge({ level }: { level: RiskLevel }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium", riskTheme[level].badge)}>
      {riskTheme[level].label}
    </span>
  )
}
