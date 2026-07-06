import { CheckCircle2 } from "lucide-react"

export type AgentStage = {
  stage: string
  status: string
  summary: string
}

export function AgentPipeline({ stages }: { stages: AgentStage[] }) {
  if (!stages.length) {
    return <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">暂无检测流水线记录。</p>
  }

  return (
    <div className="space-y-2">
      {stages.map((stage, index) => (
        <div key={`${stage.stage}-${index}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600" />
              <p className="truncate text-sm font-medium text-slate-900">{stage.stage}</p>
            </div>
            <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-500">{stage.status}</span>
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-600">{stage.summary}</p>
        </div>
      ))}
    </div>
  )
}
