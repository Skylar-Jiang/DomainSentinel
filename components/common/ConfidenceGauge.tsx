import { cn } from "@/lib/utils"
import { riskTheme, type RiskLevel } from "@/lib/risk-theme"

export function ConfidenceGauge({
  confidence,
  level
}: {
  confidence: number
  level: RiskLevel
}) {
  const percent = Math.round(confidence * 100)

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-600">置信度</span>
        <span className={cn("font-semibold", riskTheme[level].text)}>{percent}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
        <div className={cn("h-full rounded-full transition-all", riskTheme[level].meter)} style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
