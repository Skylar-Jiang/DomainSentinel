export type RiskEvidence = {
  category: string
  title: string
  detail: string
  severity: string
  source?: string
}

export function EvidenceList({ items }: { items: Array<RiskEvidence | string> }) {
  if (!items.length) {
    return <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">暂无详细风险证据。</p>
  }

  return (
    <div className="space-y-2">
      {items.map((item, index) =>
        typeof item === "string" ? (
          <span key={`${item}-${index}`} className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs text-amber-700">
            {item}
          </span>
        ) : (
          <article key={`${item.category}-${item.title}-${index}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">{item.title}</p>
                <p className="text-xs text-slate-500">{item.category}</p>
              </div>
              <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-500">{item.severity}</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-600">{item.detail}</p>
            {item.source ? <p className="mt-2 text-[11px] text-slate-400">{item.source}</p> : null}
          </article>
        )
      )}
    </div>
  )
}
