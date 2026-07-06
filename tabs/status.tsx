import { type ReactNode, useEffect, useMemo, useState } from "react"
import { Activity, AlertTriangle, ArrowLeft, BarChart3, CheckCircle2, Cloud, RefreshCw, Server, Shield, SlidersHorizontal, Sparkles } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import "@/styles/globals.css"

const DEFAULT_ENDPOINT = "http://127.0.0.1:8001"

const extensionApi = () => (typeof chrome === "undefined" ? null : chrome)

type HealthState = "checking" | "online" | "offline"

type ModelOption = {
  id: string
  display_name: string
  provider: string
  model_id: string
  recommended: boolean
  configured: boolean
  missing_env_keys?: string[]
}

type ModelProfilesPayload = {
  recommended_selection: {
    screening_model_id: string
    review_model_id: string
    display_name: string
    recommendation_reason: string
  }
  screening_models: ModelOption[]
  review_models: ModelOption[]
}

type LastResult = {
  url: string
  risk_level: string
  confidence: number
  should_block: boolean
  mock_result: boolean
  model_provider: string
  disclaimer: string
  model_selection?: {
    display_name: string
    status: string
    screening_model: ModelOption
    review_model: ModelOption
  }
}

function StatusPage() {
  const [endpoint, setEndpoint] = useState(DEFAULT_ENDPOINT)
  const [health, setHealth] = useState<HealthState>("checking")
  const [profiles, setProfiles] = useState<ModelProfilesPayload | null>(null)
  const [lastResult, setLastResult] = useState<LastResult | null>(null)
  const [selectedScreeningId, setSelectedScreeningId] = useState("")
  const [selectedReviewId, setSelectedReviewId] = useState("")
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)

  const endpointBase = useMemo(() => endpoint.replace(/\/$/, ""), [endpoint])
  const recommendedScreening = useMemo(() => profiles?.screening_models.find((model) => model.id === profiles.recommended_selection.screening_model_id), [profiles])
  const recommendedReview = useMemo(() => profiles?.review_models.find((model) => model.id === profiles.recommended_selection.review_model_id), [profiles])
  const selectedScreening = useMemo(() => profiles?.screening_models.find((model) => model.id === selectedScreeningId) || recommendedScreening, [profiles, recommendedScreening, selectedScreeningId])
  const selectedReview = useMemo(() => profiles?.review_models.find((model) => model.id === selectedReviewId) || recommendedReview, [profiles, recommendedReview, selectedReviewId])
  const selectedMissingKeys = useMemo(() => Array.from(new Set([...(selectedScreening?.missing_env_keys || []), ...(selectedReview?.missing_env_keys || [])])), [selectedReview, selectedScreening])
  const recommendedReady = Boolean(recommendedScreening?.configured && recommendedReview?.configured)

  useEffect(() => {
    const api = extensionApi()
    api?.storage?.local?.get(["urlSentinelEndpoint", "urlSentinelScreeningModelId", "urlSentinelReviewModelId", "urlSentinelLastResult"], (items) => {
      setEndpoint(items.urlSentinelEndpoint || DEFAULT_ENDPOINT)
      setSelectedScreeningId(items.urlSentinelScreeningModelId || "")
      setSelectedReviewId(items.urlSentinelReviewModelId || "")
      setLastResult(items.urlSentinelLastResult || null)
    })
  }, [])

  useEffect(() => {
    refreshStatus()
  }, [endpointBase])

  async function refreshStatus() {
    setHealth("checking")
    try {
      const [healthResponse, profilesResponse] = await Promise.all([
        fetch(`${endpointBase}/health`),
        fetch(`${endpointBase}/model-profiles`)
      ])
      if (!healthResponse.ok || !profilesResponse.ok) {
        throw new Error("Backend responded with an error")
      }
      setProfiles((await profilesResponse.json()) as ModelProfilesPayload)
      setHealth("online")
      setUpdatedAt(Date.now())
    } catch (error) {
      setProfiles(null)
      setHealth("offline")
      setUpdatedAt(Date.now())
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

  return (
    <main className="min-h-screen bg-[#040814] text-slate-100">
      <div className="pointer-events-none fixed inset-0 sentinel-grid opacity-70" />
      <div className="pointer-events-none fixed inset-0 sentinel-radial-field" />

      <section className="relative mx-auto max-w-[1440px] px-[clamp(1rem,3vw,3rem)] py-6 lg:py-10">
        <header className="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-center md:justify-between">
          <div>
            <button type="button" className="mb-5 inline-flex items-center gap-2 text-sm text-cyan-100/70 hover:text-cyan-100" onClick={() => openExtensionPage("tabs/home.html")}>
              <ArrowLeft className="h-4 w-4" />
              Product home
            </button>
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-200/25 bg-cyan-200/10 text-cyan-100">
                <Server className="h-6 w-6" />
              </span>
              <div>
                <p className="text-sm font-semibold text-cyan-100">Model Status / 模型服务状态</p>
                <h1 className="sentinel-display mt-1 text-4xl font-bold text-white md:text-5xl">Provider readiness</h1>
              </div>
            </div>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300">
              检查本机后端、DashScope、OpenRouter、当前模型组合和最近一次检测，确保 mock fallback 与真实模型结果清晰区分。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="border-white/15 bg-white/[0.04] text-slate-100 hover:bg-white/10 hover:text-white" onClick={() => openExtensionPage("tabs/dashboard.html")}>
              <BarChart3 className="h-4 w-4" />
              Dashboard
            </Button>
            <Button className="bg-cyan-200 text-[#04101d] hover:bg-white" onClick={refreshStatus}>
              <RefreshCw className={cn("h-4 w-4", health === "checking" ? "animate-spin" : "")} />
              Refresh
            </Button>
          </div>
        </header>

        <section className="mt-6 grid gap-4 md:grid-cols-3">
          <StatusCard
            icon={<Activity className="h-5 w-5" />}
            label="Local backend"
            value={health === "online" ? "Online" : health === "offline" ? "Offline" : "Checking"}
            detail={endpointBase}
            tone={health === "online" ? "good" : health === "offline" ? "bad" : "neutral"}
          />
          <StatusCard
            icon={<Sparkles className="h-5 w-5" />}
            label="Recommended pair"
            value={recommendedReady ? "Ready" : "Incomplete"}
            detail={profiles?.recommended_selection.display_name || "Waiting for backend metadata"}
            tone={recommendedReady ? "good" : "warn"}
          />
          <StatusCard
            icon={<Shield className="h-5 w-5" />}
            label="Last verdict"
            value={lastResult ? (lastResult.mock_result ? "Fallback" : "Real") : "No run"}
            detail={lastResult ? `${lastResult.risk_level} · ${lastResult.model_provider}` : "Run an inspection to attach evidence"}
            tone={!lastResult ? "neutral" : lastResult.mock_result ? "warn" : "good"}
          />
        </section>

        <section className="mt-5 grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.045] p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-white">Provider keys</h2>
                <p className="mt-1 text-xs leading-5 text-slate-400">Only key presence is shown. The extension page never displays secret values.</p>
              </div>
              <Cloud className="h-5 w-5 text-cyan-100" />
            </div>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              <ProviderPanel title="DashScope" models={(profiles?.screening_models || []).filter((model) => model.provider === "dashscope").concat((profiles?.review_models || []).filter((model) => model.provider === "dashscope"))} />
              <ProviderPanel title="OpenRouter" models={(profiles?.screening_models || []).filter((model) => model.provider === "openrouter").concat((profiles?.review_models || []).filter((model) => model.provider === "openrouter"))} />
            </div>
          </div>

          <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.045] p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-white">Current pair</h2>
                <p className="mt-1 text-xs leading-5 text-slate-400">The pair saved by popup or Product Home.</p>
              </div>
              <SlidersHorizontal className="h-5 w-5 text-cyan-100" />
            </div>
            <div className="mt-5 space-y-3">
              <ModelRow label="Initial screening" model={selectedScreening} />
              <ModelRow label="Review" model={selectedReview} />
            </div>
            <div className="mt-4 rounded-2xl border border-white/10 bg-[#040b16] p-4">
              <p className="text-xs font-semibold text-slate-400">Pair status</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedMissingKeys.length ? <Badge variant="outline" className="border-amber-200/30 bg-amber-300/10 text-amber-100">Missing: {selectedMissingKeys.join(" / ")}</Badge> : <Badge className="bg-emerald-500 text-white">Ready</Badge>}
              </div>
            </div>
          </div>
        </section>

        <section className="mt-5 rounded-[1.5rem] border border-white/10 bg-[#07111f]/90 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-white">Last inspection</h2>
              <p className="mt-1 text-xs leading-5 text-slate-400">Use this to explain whether the latest result came from real providers or fallback logic.</p>
            </div>
            {lastResult?.mock_result ? <AlertTriangle className="h-5 w-5 text-amber-100" /> : <CheckCircle2 className="h-5 w-5 text-emerald-100" />}
          </div>

          {lastResult ? (
            <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
              <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                <p className="break-all text-sm font-semibold text-white">{lastResult.url}</p>
                <p className="mt-2 text-xs text-slate-400">Risk: {lastResult.risk_level} · Confidence: {Math.round(lastResult.confidence * 100)}% · {lastResult.should_block ? "Block" : "No block"}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                <p className="text-sm font-semibold text-white">{lastResult.model_selection?.display_name || lastResult.model_provider}</p>
                <p className="mt-2 text-xs leading-5 text-slate-400">{lastResult.disclaimer}</p>
              </div>
            </div>
          ) : (
            <p className="mt-5 rounded-2xl border border-dashed border-white/15 bg-white/[0.025] p-4 text-sm text-slate-400">No inspection has been recorded yet.</p>
          )}
        </section>

        <p className="mt-5 text-xs text-slate-500">
          Last refreshed: {updatedAt ? new Date(updatedAt).toLocaleString() : "not yet"}
        </p>
      </section>
    </main>
  )
}

function StatusCard({ icon, label, value, detail, tone }: { icon: ReactNode; label: string; value: string; detail: string; tone: "good" | "warn" | "bad" | "neutral" }) {
  const toneClass = {
    good: "border-emerald-200/20 bg-emerald-300/10 text-emerald-100",
    warn: "border-amber-200/20 bg-amber-300/10 text-amber-100",
    bad: "border-rose-200/20 bg-rose-300/10 text-rose-100",
    neutral: "border-cyan-200/20 bg-cyan-200/10 text-cyan-100"
  }[tone]

  return (
    <div className="rounded-[1.35rem] border border-white/10 bg-white/[0.045] p-5">
      <div className={cn("flex h-11 w-11 items-center justify-center rounded-2xl border", toneClass)}>{icon}</div>
      <p className="mt-4 text-xs font-semibold text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-white">{value}</p>
      <p className="mt-2 break-all text-xs leading-5 text-slate-400">{detail}</p>
    </div>
  )
}

function ProviderPanel({ title, models }: { title: string; models: ModelOption[] }) {
  const missingKeys = Array.from(new Set(models.flatMap((model) => model.missing_env_keys || [])))
  const configured = models.length > 0 && missingKeys.length === 0

  return (
    <div className="rounded-2xl border border-white/10 bg-[#040b16] p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-white">{title}</p>
        {configured ? <Badge className="bg-emerald-500 text-white">Ready</Badge> : <Badge variant="outline" className="border-amber-200/30 bg-amber-300/10 text-amber-100">Key missing</Badge>}
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-400">{configured ? `${models.length} configured model entries` : missingKeys.join(" / ") || "No model entry"}</p>
    </div>
  )
}

function ModelRow({ label, model }: { label: string; model?: ModelOption }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#040b16] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-400">{label}</p>
          <p className="mt-1 truncate text-sm font-semibold text-white">{model?.display_name || "Not selected"}</p>
          <p className="mt-1 truncate text-xs text-cyan-100/55">{model ? `${model.provider} / ${model.model_id}` : "Waiting for backend metadata"}</p>
        </div>
        {model?.configured ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-100" /> : <AlertTriangle className="h-5 w-5 shrink-0 text-amber-100" />}
      </div>
    </div>
  )
}

export default StatusPage
