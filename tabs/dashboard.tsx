import { useEffect, useMemo, useState } from "react"
import { BarChart3, MessageSquareWarning, ShieldAlert, ShieldCheck } from "lucide-react"

import { RiskBadge } from "@/components/common/RiskBadge"
import type { DetectionLog, FeedbackEntry } from "@/lib/extension-storage"
import type { RiskLevel } from "@/lib/risk-theme"

import "@/styles/globals.css"

const levels: RiskLevel[] = ["low", "medium", "high", "review"]

function DashboardPage() {
  const [logs, setLogs] = useState<DetectionLog[]>([])
  const [feedback, setFeedback] = useState<FeedbackEntry[]>([])

  useEffect(() => {
    chrome.storage.local.get(["urlSentinelDetectionLogs", "urlSentinelFeedback"], (items) => {
      setLogs(items.urlSentinelDetectionLogs || [])
      setFeedback(items.urlSentinelFeedback || [])
    })
  }, [])

  const stats = useMemo(() => {
    const byLevel = Object.fromEntries(levels.map((level) => [level, logs.filter((log) => log.risk_level === level).length]))
    return {
      total: logs.length,
      blocked: logs.filter((log) => log.should_block).length,
      feedback: feedback.length,
      byLevel
    }
  }, [logs, feedback])

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-950">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-medium text-blue-700">URL Sentinel</p>
            <h1 className="text-2xl font-semibold tracking-normal">安全运营看板</h1>
            <p className="mt-1 text-sm text-slate-600">本地检测日志、阻断记录和用户反馈闭环。</p>
          </div>
        </header>

        <section className="grid gap-4 md:grid-cols-3">
          <StatCard icon={<BarChart3 className="h-5 w-5" />} label="检测总数" value={stats.total} />
          <StatCard icon={<ShieldAlert className="h-5 w-5" />} label="高风险阻断" value={stats.blocked} />
          <StatCard icon={<MessageSquareWarning className="h-5 w-5" />} label="用户反馈" value={stats.feedback} />
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold">风险等级分布</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-4">
            {levels.map((level) => (
              <div key={level} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <RiskBadge level={level} />
                <p className="mt-3 text-2xl font-semibold">{stats.byLevel[level]}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold">最近检测</h2>
            <div className="mt-4 space-y-2">
              {logs.slice(0, 12).map((log) => (
                <div key={log.id} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 md:grid-cols-[auto_1fr_auto] md:items-center">
                  <RiskBadge level={log.risk_level} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{log.url}</p>
                    <p className="text-xs text-slate-500">{new Date(log.detected_at).toLocaleString()} · {log.model_provider} · {log.source}</p>
                  </div>
                  {log.should_block ? <span className="text-xs font-semibold text-red-600">已阻断</span> : <span className="text-xs text-slate-500">已记录</span>}
                </div>
              ))}
              {!logs.length ? <Empty text="还没有检测日志。刷新网页或点击插件检测后会出现在这里。" /> : null}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold">用户反馈</h2>
            <div className="mt-4 space-y-2">
              {feedback.slice(0, 8).map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <RiskBadge level={item.risk_level} />
                    <span className="text-xs text-slate-500">{item.feedback_type}</span>
                  </div>
                  <p className="mt-2 break-all text-xs text-slate-700">{item.url}</p>
                </div>
              ))}
              {!feedback.length ? <Empty text="还没有用户反馈。popup 里点击误报、漏报或可疑网址后会记录到这里。" /> : null}
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">{icon}</div>
        <ShieldCheck className="h-4 w-4 text-slate-300" />
      </div>
      <p className="mt-4 text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold">{value}</p>
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">{text}</p>
}

export default DashboardPage
