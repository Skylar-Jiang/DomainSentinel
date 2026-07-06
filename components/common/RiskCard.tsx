import { ConfidenceGauge } from "@/components/common/ConfidenceGauge"
import { RiskBadge } from "@/components/common/RiskBadge"
import { riskTheme, type RiskLevel } from "@/lib/risk-theme"
import { cn } from "@/lib/utils"

export function RiskCard({
  level,
  confidence,
  recommendation
}: {
  level: RiskLevel
  confidence: number
  recommendation: string
}) {
  return (
    <section className={cn("rounded-2xl border p-4", riskTheme[level].panel)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">最终裁决</p>
          <h2 className={cn("mt-1 text-xl font-semibold tracking-normal", riskTheme[level].text)}>{riskTheme[level].label}</h2>
        </div>
        <RiskBadge level={level} />
      </div>
      <div className="mt-4">
        <ConfidenceGauge confidence={confidence} level={level} />
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-700">{recommendation}</p>
    </section>
  )
}
