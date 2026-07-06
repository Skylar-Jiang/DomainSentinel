import { useEffect, useMemo, useState } from "react"
import { motion } from "framer-motion"
import { AlertTriangle, ArrowLeft, BarChart3, CheckCircle2, ExternalLink, FileWarning, Fingerprint, Home, Link2, LockKeyhole, MessageSquareWarning, Radar, ScanLine, ShieldAlert, Sparkles } from "lucide-react"

import type { RiskEvidence } from "@/components/common/EvidenceList"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { RiskLevel } from "@/lib/risk-theme"
import { cn } from "@/lib/utils"

import "@/styles/globals.css"

type DetectResult = {
  url: string
  risk_level: RiskLevel
  confidence: number
  recommendation: string
  risk_signals: string[]
  risk_evidence?: RiskEvidence[]
  agent_pipeline: Array<{ stage: string; status: string; summary: string }>
  evidence_summary: string
  model_provider?: string
}

const extensionApi = () => (typeof chrome === "undefined" ? null : chrome)

const fallbackUrl = "https://unknown-risk-target.example"

const evidencePipeline = [
  {
    title: "URL structure signals",
    zh: "结构特征",
    detail: "Protocol, hostname, path, query, and redirect intent are normalized before loading.",
    icon: Link2
  },
  {
    title: "Rule-based detection",
    zh: "规则检测",
    detail: "Suspicious lexical and routing patterns are converted into inspectable risk signals.",
    icon: ScanLine
  },
  {
    title: "Knowledge check",
    zh: "知识库校验",
    detail: "Trusted-domain knowledge helps separate familiar safe domains from lookalikes.",
    icon: Fingerprint
  },
  {
    title: "Model review",
    zh: "模型复核",
    detail: "The configured model profile reviews ambiguous or high-risk evidence.",
    icon: Sparkles
  },
  {
    title: "Final decision",
    zh: "最终裁决",
    detail: "URL Sentinel blocks the page and keeps the action explainable.",
    icon: ShieldAlert
  }
]

function BlockPage() {
  const [result, setResult] = useState<DetectResult | null>(null)
  const blockedUrl = useMemo(() => {
    const params = new URLSearchParams(location.search)
    return params.get("logUrl") || result?.url || ""
  }, [result])

  useEffect(() => {
    extensionApi()?.storage?.local?.get(["urlSentinelLastResult"], (items) => {
      if (items.urlSentinelLastResult) {
        setResult(items.urlSentinelLastResult)
      }
    })
  }, [])

  function goBack() {
    const api = extensionApi()
    if (history.length > 1) {
      history.back()
      return
    }
    if (api?.tabs?.create) {
      api.tabs.create({ url: "chrome://newtab" })
      return
    }
    location.href = "about:blank"
  }

  async function continueAnyway() {
    if (blockedUrl) {
      await extensionApi()?.storage?.local?.set({ urlSentinelAllowOnce: blockedUrl })
      location.href = blockedUrl
    }
  }

  function openExtensionPage(path: string) {
    const api = extensionApi()
    const target = api?.runtime?.getURL(path) || path
    if (api?.tabs?.create) {
      api.tabs.create({ url: target })
      return
    }
    window.open(target, "_blank")
  }

  const targetUrl = blockedUrl || result?.url || fallbackUrl
  const confidence = result ? Math.round(result.confidence * 100) : 92
  const riskLevel = result?.risk_level || "high"
  const evidenceItems = result?.risk_evidence?.length ? result.risk_evidence : result?.risk_signals || []

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#050812] text-slate-100">
      <div className="pointer-events-none fixed inset-0 sentinel-grid opacity-60" />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_72%_18%,rgba(255,72,98,0.17),transparent_32%),radial-gradient(circle_at_24%_82%,rgba(54,211,238,0.12),transparent_28%)]" />

      <section className="relative mx-auto max-w-[1680px] px-[clamp(1rem,3vw,3.5rem)] pb-12 pt-5 lg:pb-16">
        <header className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-rose-200/25 bg-rose-300/10 text-rose-100 shadow-lg shadow-rose-400/10">
              <ShieldAlert className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">URL Sentinel</p>
              <p className="truncate text-xs text-rose-100/65">Explainable block page · 解释型阻断页</p>
            </div>
          </div>
          <Button variant="ghost" className="hidden text-slate-200 hover:bg-white/10 hover:text-white sm:inline-flex" onClick={() => openExtensionPage("tabs/home.html")}>
            <Home className="h-4 w-4" />
            Product home
          </Button>
        </header>

        <div className="grid gap-[clamp(1.5rem,4vw,4.5rem)] pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(460px,0.92fr)] lg:items-end lg:pt-14">
          <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="border border-rose-200/25 bg-rose-300/10 text-rose-100 hover:bg-rose-300/10">High-risk navigation</Badge>
              <Badge variant="outline" className="border-cyan-200/20 bg-cyan-200/10 text-cyan-100">
                Before page load
              </Badge>
            </div>
            <h1 className="sentinel-display text-balance mt-5 max-w-4xl text-[clamp(2.7rem,6.2vw,5.9rem)] font-bold leading-[0.95] tracking-normal text-white">
              This URL was stopped before it opened.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
              URL Sentinel recommends staying away from this page. Do not enter passwords, verification codes, payment details, or other sensitive information.
            </p>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-rose-100/68">
              检测结果显示该 URL 存在高风险，建议返回安全页面。
            </p>

            <div className="mt-7 rounded-[1.35rem] border border-white/10 bg-white/[0.045] p-3">
              <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-rose-100">
                <LockKeyhole className="h-3.5 w-3.5" />
                Blocked URL
              </p>
              <p className="sentinel-data break-all rounded-2xl border border-rose-200/20 bg-[#050812] px-4 py-3 text-sm leading-6 text-white">{targetUrl}</p>
            </div>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button onClick={goBack} className="h-12 bg-white text-[#050812] shadow-xl shadow-white/10 hover:bg-slate-200">
                <ArrowLeft className="h-4 w-4" />
                Return to safety
              </Button>
              <Button onClick={continueAnyway} variant="outline" className="h-12 border-rose-200/30 bg-rose-300/[0.08] text-rose-100 hover:bg-rose-300/15 hover:text-white">
                <ExternalLink className="h-4 w-4" />
                Continue anyway
              </Button>
            </div>
          </motion.section>

          <motion.aside initial={{ opacity: 0, scale: 0.985, y: 18 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ delay: 0.08, duration: 0.5, ease: [0.16, 1, 0.3, 1] }} className="sentinel-scan sentinel-refreshing rounded-[2rem] border border-rose-200/20 bg-[#09111f]/90 p-4 shadow-2xl shadow-black/40 backdrop-blur-xl">
            <div className="sentinel-refresh-band" />
            <div className="relative z-10 rounded-[1.45rem] border border-white/10 bg-[#050812] p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-rose-100">Risk verdict</p>
                  <p className="mt-1 text-xs text-rose-100/58">风险等级、置信度、推荐动作</p>
                </div>
                <span className="sentinel-risk-pulse flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200/25 bg-rose-300/10 text-rose-100">
                  <AlertTriangle className="h-5 w-5" />
                </span>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-[160px_1fr] sm:items-center">
                <ConfidenceDisc confidence={confidence} />
                <div className="space-y-3">
                  <VerdictRow label="Risk level" value={riskLevel === "high" ? "High risk" : riskLevel} zh="风险等级" />
                  <VerdictRow label="Confidence" value={`${confidence}%`} zh="置信度" />
                  <VerdictRow label="Recommended action" value="Return to safety" zh="推荐动作" />
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                <p className="text-sm font-semibold text-white">Evidence summary</p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  {result?.evidence_summary || "This block page can be opened by the extension or previewed from Product Home. Run an inspection first to attach a full evidence trail."}
                </p>
              </div>
            </div>
          </motion.aside>
        </div>
      </section>

      <section className="relative border-y border-white/10 bg-[#07101f]/92 px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1680px] px-[clamp(0rem,1.5vw,1.5rem)]">
          <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-sm font-semibold text-cyan-100">Evidence chain / 证据链</p>
              <h2 className="mt-2 text-3xl font-semibold text-white md:text-4xl">Why the page was intercepted</h2>
            </div>
            <Button variant="outline" className="w-fit border-white/15 bg-white/[0.04] text-slate-100 hover:bg-white/10 hover:text-white" onClick={() => openExtensionPage("tabs/dashboard.html")}>
              <BarChart3 className="h-4 w-4" />
              Open dashboard
            </Button>
          </div>

          <div className="grid gap-3 lg:grid-cols-5">
            {evidencePipeline.map((step, index) => {
              const Icon = step.icon
              return (
                <section key={step.title} className="relative rounded-[1.35rem] border border-white/10 bg-[#050812] p-4">
                  {index < evidencePipeline.length - 1 ? <div className="sentinel-flow absolute -right-3 top-8 hidden h-px w-6 lg:block" /> : null}
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-200/25 bg-cyan-200/10 text-cyan-100">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-white">{step.title}</h3>
                  <p className="mt-1 text-xs text-cyan-100/55">{step.zh}</p>
                  <p className="mt-4 text-xs leading-5 text-slate-400">{step.detail}</p>
                </section>
              )
            })}
          </div>
        </div>
      </section>

      <section className="relative px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="mx-auto grid max-w-[1680px] gap-[clamp(1rem,3vw,2.5rem)] px-[clamp(0rem,1.5vw,1.5rem)] lg:grid-cols-[0.95fr_1.05fr]">
          <section className="rounded-[1.65rem] border border-white/10 bg-white/[0.045] p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-rose-200/20 bg-rose-300/10 text-rose-100">
                <MessageSquareWarning className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-xl font-semibold text-white">Risk signals</h2>
                <p className="text-xs text-rose-100/58">主要风险证据</p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {evidenceItems.length ? (
                evidenceItems.map((item, index) => <RiskSignal key={typeof item === "string" ? item : `${item.category}-${item.title}-${index}`} item={item} />)
              ) : (
                <span className="rounded-2xl border border-dashed border-white/15 bg-white/[0.035] px-4 py-3 text-sm text-slate-400">No detailed signal list is attached yet. 暂无详细证据信号。</span>
              )}
            </div>
          </section>

          <section className="rounded-[1.65rem] border border-white/10 bg-white/[0.045] p-5">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
              <div>
                <h2 className="text-xl font-semibold text-white">Decision details</h2>
                <p className="mt-1 text-xs text-cyan-100/55">模型、置信度、反馈入口</p>
              </div>
              {result?.model_provider ? <Badge variant="outline" className="w-fit border-cyan-200/20 bg-cyan-200/10 text-cyan-100">{result.model_provider}</Badge> : null}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <DetailTile icon={<Radar className="h-4 w-4" />} label="Provider" value={result?.model_provider || "From last inspection"} />
              <DetailTile icon={<CheckCircle2 className="h-4 w-4" />} label="Confidence" value={`${confidence}%`} />
              <DetailTile icon={<FileWarning className="h-4 w-4" />} label="Feedback" value="Record in dashboard" />
            </div>

            <div className="mt-5 rounded-2xl border border-white/10 bg-[#050812] p-4">
              <p className="text-sm font-semibold text-white">Pipeline summary</p>
              <div className="mt-3 space-y-2">
                {result?.agent_pipeline?.length ? (
                  result.agent_pipeline.map((stage) => (
                    <div key={stage.stage} className="rounded-2xl border border-white/10 bg-white/[0.035] p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-semibold text-white">{stage.stage}</p>
                        <span className="rounded-full border border-cyan-200/20 bg-cyan-200/10 px-2 py-0.5 text-[11px] text-cyan-100">{stage.status}</span>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-slate-400">{stage.summary}</p>
                    </div>
                  ))
                ) : (
                  <p className="rounded-2xl border border-dashed border-white/15 bg-white/[0.035] p-4 text-sm text-slate-400">No pipeline detail is available yet. 暂无检测流程详情。</p>
                )}
              </div>
            </div>
          </section>
        </div>
      </section>
    </main>
  )
}

function ConfidenceDisc({ confidence }: { confidence: number }) {
  return (
    <div className="relative mx-auto flex h-40 w-40 items-center justify-center sm:mx-0">
      <div className="absolute inset-0 rounded-full bg-rose-400/20 blur-2xl" />
      <div
        className="relative flex h-32 w-32 items-center justify-center rounded-full border border-rose-200/25 bg-[#050812]"
        style={{
          backgroundImage: `conic-gradient(rgba(255,160,170,.95) ${confidence * 3.6}deg, rgba(255,255,255,.08) 0deg)`
        }}
      >
        <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-[#09111f] text-center">
          <span className="sentinel-data text-3xl font-semibold text-rose-100">{confidence}%</span>
          <span className="text-xs text-slate-400">confidence</span>
        </div>
      </div>
    </div>
  )
}

function VerdictRow({ label, value, zh }: { label: string; value: string; zh: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={cn("mt-1 font-semibold text-white", label === "Confidence" ? "sentinel-data" : "")}>{value}</p>
      <p className="mt-1 text-[11px] text-rose-100/55">{zh}</p>
    </div>
  )
}

function RiskSignal({ item }: { item: RiskEvidence | string }) {
  if (typeof item === "string") {
    return <span className="rounded-full border border-amber-200/20 bg-amber-300/10 px-3 py-1.5 text-xs text-amber-100">{item}</span>
  }

  return (
    <span className="rounded-full border border-rose-200/20 bg-rose-300/10 px-3 py-1.5 text-xs text-rose-100">
      {item.category}: {item.title}
    </span>
  )
}

function DetailTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#050812] p-4">
      <div className="flex items-center gap-2 text-cyan-100">
        {icon}
        <p className="text-xs font-semibold text-slate-300">{label}</p>
      </div>
      <p className={cn("mt-3 text-sm font-semibold text-white", label === "Confidence" ? "sentinel-data" : "")}>{value}</p>
    </div>
  )
}

export default BlockPage
