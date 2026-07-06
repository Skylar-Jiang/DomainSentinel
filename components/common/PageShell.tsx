import type { ReactNode } from "react"

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <main className="h-[600px] w-[390px] overflow-hidden bg-slate-50 text-slate-950">
      <div className="flex h-full flex-col">{children}</div>
    </main>
  )
}
