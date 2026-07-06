import { type ReactNode, useEffect, useMemo, useState } from "react"
import { motion } from "framer-motion"
import {
  Activity,
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  Cloud,
  DatabaseZap,
  ExternalLink,
  FileWarning,
  Fingerprint,
  Gauge,
  GitBranch,
  Layers3,
  Link2,
  LockKeyhole,
  MonitorCog,
  Radar,
  Route,
  ScanLine,
  Server,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  TerminalSquare,
  Waves
} from "lucide-react"

import type { RiskEvidence } from "@/components/common/EvidenceList"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { appendDetectionLog } from "@/lib/extension-storage"
import type { RiskLevel } from "@/lib/risk-theme"
import { cn } from "@/lib/utils"

import "@/styles/globals.css"

const DEFAULT_ENDPOINT = "http://127.0.0.1:8001"
const DEMO_URL = "http://login.verify.example.test/account/update?next=https://safe.test"

const extensionApi = () => (typeof chrome === "undefined" ? null : chrome)

type AgentStage = {
  stage: string
  status: string
  summary: string
}

type DetectResult = {
  url: string
  risk_level: RiskLevel
  confidence: number
  should_block: boolean
  agent_pipeline: AgentStage[]
  knowledge_base: {
    matched: boolean
    matched_domain: string | null
    trust_level: string | null
    source?: string
    rank?: number | null
    effect: string
  }
  risk_signals: string[]
  risk_evidence?: RiskEvidence[]
  evidence_summary: string
  recommendation: string
  demo_mode: boolean
  mock_result: boolean
  model_provider: string
  disclaimer: string
}

type ModelProfile = {
  id: string
  display_name: string
  provider: string
  model_id: string
  recommended: boolean
  recommendation_reason: string
  custom: boolean
  configured: boolean
}

const riskCopy: Record<
  RiskLevel,
  {
    label: string
    zh: string
    action: string
    tone: string
    glow: string
    ring: string
    meter: string
  }
> = {
  low: {
    label: "Allow",
    zh: "允许访问",
    action: "Open is permitted",
    tone: "text-emerald-200",
    glow: "shadow-emerald-400/25",
    ring: "from-emerald-300 to-cyan-200",
    meter: "bg-emerald-300"
  },
  medium: {
    label: "Warn",
    zh: "谨慎访问",
    action: "Review before opening",
    tone: "text-amber-100",
    glow: "shadow-amber-300/25",
    ring: "from-amber-200 to-cyan-200",
    meter: "bg-amber-300"
  },
  high: {
    label: "Block",
    zh: "建议阻断",
    action: "Stop before page load",
    tone: "text-rose-100",
    glow: "shadow-rose-400/30",
    ring: "from-rose-300 to-violet-300",
    meter: "bg-rose-300"
  },
  review: {
    label: "Review",
    zh: "等待复核",
    action: "Run inspection",
    tone: "text-cyan-100",
    glow: "shadow-cyan-300/20",
    ring: "from-cyan-200 to-blue-300",
    meter: "bg-cyan-300"
  }
}

const threatTrace = [
  {
    title: "URL Ingest",
    zh: "读取目标",
    icon: Link2,
    detail: "Normalize active-tab or typed URL."
  },
  {
    title: "Signal Scan",
    zh: "规则信号",
    icon: ScanLine,
    detail: "Extract protocol, path, lexical, and redirect signals."
  },
  {
    title: "Knowledge Check",
    zh: "知识库校验",
    icon: DatabaseZap,
    detail: "Compare trusted domains and known safe references."
  },
  {
    title: "Model Review",
    zh: "模型复核",
    icon: BrainCircuit,
    detail: "Route the case to the selected local or cloud model."
  },
  {
    title: "Decision",
    zh: "访问裁决",
    icon: ShieldAlert,
    detail: "Return Allow, Warn, or Block with evidence."
  }
]

const credibilityItems = [
  "Rule signals",
  "Trusted domain knowledge",
  "LLM review",
  "Second-stage verification",
  "Browser-side decision",
  "Local FastAPI backend",
  "Privacy-aware API key handling"
]

const heroTerms = ["malware", "phishing", "spoofing", "redirects"]

const scanLogLines = [
  "normalize_url(target)",
  "extract_signal_vector()",
  "query_trust_knowledge()",
  "route_model_profile()",
  "commit_browser_decision()"
]

function ProductHomePage() {
  const [url, setUrl] = useState(DEMO_URL)
  const [endpoint, setEndpoint] = useState(DEFAULT_ENDPOINT)
  const [profiles, setProfiles] = useState<ModelProfile[]>([])
  const [selectedProfileId, setSelectedProfileId] = useState("")
  const [recommendedProfileId, setRecommendedProfileId] = useState("")
  const [demoMode, setDemoMode] = useState(true)
  const [result, setResult] = useState<DetectResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [heroTermIndex, setHeroTermIndex] = useState(0)
  const [typedHeroTerm, setTypedHeroTerm] = useState(heroTerms[0])
  const [isDeletingHeroTerm, setIsDeletingHeroTerm] = useState(false)

  const endpointBase = useMemo(() => endpoint.replace(/\/$/, ""), [endpoint])
  const selectedProfile = useMemo(
    () => profiles.find((profile) => profile.id === selectedProfileId) || profiles.find((profile) => profile.id === recommendedProfileId),
    [profiles, selectedProfileId, recommendedProfileId]
  )

  useEffect(() => {
    const api = extensionApi()
    api?.storage?.local?.get(["urlSentinelEndpoint", "urlSentinelModelProfileId", "urlSentinelLastResult"], (items) => {
      if (items.urlSentinelEndpoint) {
        setEndpoint(items.urlSentinelEndpoint)
      }
      if (items.urlSentinelModelProfileId) {
        setSelectedProfileId(items.urlSentinelModelProfileId)
      }
      if (items.urlSentinelLastResult) {
        setResult(items.urlSentinelLastResult)
        setUrl(items.urlSentinelLastResult.url || DEMO_URL)
      }
    })
  }, [])

  useEffect(() => {
    const target = heroTerms[heroTermIndex]
    const isComplete = !isDeletingHeroTerm && typedHeroTerm === target
    const isEmpty = isDeletingHeroTerm && typedHeroTerm.length === 0
    const delay = isComplete ? 1250 : isEmpty ? 180 : isDeletingHeroTerm ? 34 : 62

    const timeout = window.setTimeout(() => {
      if (isComplete) {
        setIsDeletingHeroTerm(true)
        return
      }
      if (isEmpty) {
        setIsDeletingHeroTerm(false)
        setHeroTermIndex((index) => (index + 1) % heroTerms.length)
        return
      }

      const nextLength = typedHeroTerm.length + (isDeletingHeroTerm ? -1 : 1)
      setTypedHeroTerm(target.slice(0, nextLength))
    }, delay)

    return () => window.clearTimeout(timeout)
  }, [heroTermIndex, isDeletingHeroTerm, typedHeroTerm])

  useEffect(() => {
    let cancelled = false

    async function loadProfiles() {
      try {
        const response = await fetch(`${endpointBase}/model-profiles`)
        if (!response.ok) {
          return
        }
        const payload = (await response.json()) as {
          recommended_profile_id: string
          profiles: ModelProfile[]
        }
        if (cancelled) {
          return
        }
        setProfiles(payload.profiles)
        setRecommendedProfileId(payload.recommended_profile_id)
        setSelectedProfileId((current) => current || payload.recommended_profile_id)
      } catch (cause) {
        if (!cancelled) {
          setProfiles([])
        }
      }
    }

    loadProfiles()
    return () => {
      cancelled = true
    }
  }, [endpointBase])

  async function runDetect() {
    const targetUrl = url.trim()
    if (!targetUrl) {
      setError("Enter a URL to inspect. 请输入要检测的 URL。")
      return
    }

    setLoading(true)
    setError("")

    try {
      const mode = demoMode ? "demo-detect" : "detect"
      const response = await fetch(`${endpointBase}/${mode}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          url: targetUrl,
          demo_mode: demoMode,
          model_profile_id: selectedProfileId || undefined
        })
      })

      if (!response.ok) {
        throw new Error(`Backend responded with ${response.status}`)
      }

      const payload = (await response.json()) as DetectResult
      setResult(payload)
      const api = extensionApi()
      await api?.storage?.local?.set({ urlSentinelLastResult: payload })
      if (api?.storage?.local) {
        await appendDetectionLog(payload, demoMode ? "demo" : "manual")
      }
    } catch (cause) {
      setError("Local FastAPI backend is offline. 请先启动 http://127.0.0.1:8001。")
    } finally {
      setLoading(false)
    }
  }

  function saveModelProfile(value: string) {
    setSelectedProfileId(value)
    extensionApi()?.storage?.local?.set({ urlSentinelModelProfileId: value })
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

  async function openBlockDemo() {
    const blockUrl = result?.url || url || DEMO_URL
    if (result) {
      await extensionApi()?.storage?.local?.set({ urlSentinelLastResult: result })
    }
    openExtensionPage(`tabs/block.html?logUrl=${encodeURIComponent(blockUrl)}`)
  }

  const iconUrl = extensionApi()?.runtime?.getURL("assets/icon.png")
  const level = result?.risk_level || "review"
  const confidence = result ? Math.round(result.confidence * 100) : 0
  const evidenceItems = result?.risk_evidence?.length ? result.risk_evidence : result?.risk_signals || []

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#040814] text-slate-100">
      <div className="pointer-events-none fixed inset-0 sentinel-grid opacity-70" />
      <div className="pointer-events-none fixed inset-0 sentinel-radial-field" />
      <div className="pointer-events-none fixed inset-x-0 top-0 h-40 bg-[linear-gradient(180deg,rgba(4,8,20,0.25),rgba(4,8,20,0))]" />

      <section className="relative mx-auto max-w-[1680px] px-[clamp(1rem,3vw,3.5rem)] pb-16 pt-5 lg:pb-24">
        <header className="flex items-center justify-between gap-4">
          <button
            type="button"
            className="group flex min-w-0 items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left backdrop-blur transition hover:border-cyan-200/35 hover:bg-cyan-200/[0.08]"
            onClick={() => openExtensionPage("tabs/home.html")}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-200/25 bg-cyan-200/10 text-cyan-100 shadow-lg shadow-cyan-300/10">
              {iconUrl ? <img src={iconUrl} alt="" className="h-6 w-6" /> : <Shield className="h-5 w-5" />}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-white">URL Sentinel</span>
              <span className="block truncate text-xs text-cyan-200/70">灵盾 · browser URL protection</span>
            </span>
          </button>

          <nav className="flex items-center gap-2">
            <Button variant="ghost" className="hidden text-slate-200 hover:bg-white/10 hover:text-white sm:inline-flex" onClick={() => openExtensionPage("tabs/dashboard.html")}>
              <BarChart3 className="h-4 w-4" />
              Dashboard
            </Button>
            <Button variant="ghost" className="hidden text-slate-200 hover:bg-white/10 hover:text-white md:inline-flex" onClick={() => openExtensionPage("tabs/status.html")}>
              <Server className="h-4 w-4" />
              Model status
            </Button>
            <Button variant="outline" className="border-white/15 bg-white/[0.04] text-slate-100 hover:bg-white/10 hover:text-white" onClick={openBlockDemo}>
              <ShieldAlert className="h-4 w-4" />
              Block preview
            </Button>
          </nav>
        </header>

        <div className="grid gap-[clamp(1.5rem,4vw,4.5rem)] pt-12 lg:grid-cols-[minmax(0,0.96fr)_minmax(560px,1.04fr)] lg:items-start lg:pt-16">
          <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }} className="lg:sticky lg:top-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-200/25 bg-cyan-200/10 px-3 py-1.5 text-xs font-semibold text-cyan-100">
              <LockKeyhole className="h-3.5 w-3.5" />
              Pre-visit URL intelligence
            </div>
            <h1 className="sentinel-display mt-6 max-w-3xl font-bold tracking-normal text-white" aria-label="Stop malware, phishing, spoofing, and redirects before they open.">
              <span className="block whitespace-nowrap text-[clamp(2.75rem,6.1vw,5.55rem)] leading-[0.92]">
                Stop{" "}
                <span className="sentinel-typeword text-cyan-100">
                  {typedHeroTerm || "\u00A0"}
                </span>
              </span>
              {" "}
              <span className="mt-2 block whitespace-nowrap text-[clamp(2.25rem,4.5vw,4rem)] leading-[0.95]">before they open.</span>
            </h1>
            <p className="text-pretty mt-5 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
              URL Sentinel inspects every target URL before trust is given, then turns rules, trusted-domain knowledge, and model review into an explainable browser decision.
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-cyan-100/64">
              在页面加载前完成 URL 风险判断，结合规则信号、知识库与大模型复核，输出可解释访问裁决。
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button className="h-12 bg-cyan-200 text-[#04101d] shadow-xl shadow-cyan-300/20 transition hover:bg-white" onClick={runDetect} disabled={loading}>
                <Radar className={cn("h-4 w-4", loading ? "animate-spin" : "")} />
                Run inspection
              </Button>
              <Button variant="ghost" className="h-12 justify-start text-slate-200 hover:bg-white/10 hover:text-white" onClick={() => openExtensionPage("tabs/dashboard.html")}>
                Open security dashboard
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="ghost" className="h-12 justify-start text-slate-200 hover:bg-white/10 hover:text-white" onClick={() => openExtensionPage("tabs/status.html")}>
                Model status
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="mt-10 grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              <TelemetryPill icon={<Fingerprint className="h-4 w-4" />} label="Decision" value={riskCopy[level].label} zh={riskCopy[level].zh} />
              <TelemetryPill icon={<Gauge className="h-4 w-4" />} label="Confidence" value={result ? `${confidence}%` : "ready"} zh="置信度" />
              <TelemetryPill icon={<MonitorCog className="h-4 w-4" />} label="Mode" value={demoMode ? "Safe test" : "Live"} zh="检测模式" />
            </div>
          </motion.section>

          <InspectionCockpit
            url={url}
            setUrl={setUrl}
            profiles={profiles}
            selectedProfile={selectedProfile}
            selectedProfileId={selectedProfileId || recommendedProfileId}
            demoMode={demoMode}
            setDemoMode={setDemoMode}
            loading={loading}
            error={error}
            result={result}
            evidenceItems={evidenceItems}
            level={level}
            confidence={confidence}
            saveModelProfile={saveModelProfile}
            runDetect={runDetect}
            openDashboard={() => openExtensionPage("tabs/dashboard.html")}
            openBlockDemo={openBlockDemo}
          />
        </div>
      </section>

      <section className="relative border-y border-white/10 bg-[#06101f]/92 px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto grid max-w-[1680px] gap-[clamp(2rem,4vw,4.5rem)] px-[clamp(0rem,1.5vw,1.5rem)] lg:grid-cols-[0.72fr_1.28fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold text-cyan-100">Threat Trace / 检测链路</p>
            <h2 className="sentinel-display text-balance mt-3 max-w-xl text-4xl font-bold leading-tight text-white md:text-5xl">
              The verdict is a path, not a black box.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-slate-300">
              The product experience keeps the inspection chain visible: URL capture, signal extraction, knowledge verification, model review, and the final browser-side action.
            </p>
          </div>
          <ThreatTraceBoard level={level} result={result} />
        </div>
      </section>

      <section className="relative px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto grid max-w-[1680px] gap-[clamp(2rem,5vw,5.5rem)] px-[clamp(0rem,1.5vw,1.5rem)] lg:grid-cols-[0.66fr_1.34fr] lg:items-start">
          <div className="lg:sticky lg:top-10">
            <div>
              <p className="text-sm font-semibold text-violet-100">Product Capabilities / 产品能力</p>
              <h2 className="sentinel-display text-balance mt-3 text-4xl font-bold leading-tight text-white md:text-5xl">
                Built as a browser protection system.
              </h2>
            </div>
            <p className="mt-5 max-w-xl text-sm leading-7 text-slate-300">
              URL Sentinel keeps the product homepage focused on what users can do immediately: inspect a URL, choose a model profile, preview a block decision, and open the security history when needed.
            </p>
            <div className="mt-8 hidden h-[1px] w-full bg-gradient-to-r from-cyan-200/60 via-cyan-200/10 to-transparent lg:block" />
          </div>

          <div className="relative min-h-[560px] overflow-hidden rounded-[1.25rem] bg-[linear-gradient(120deg,rgba(8,23,42,0.84),rgba(22,18,44,0.38),rgba(4,8,20,0.18))] p-[clamp(1rem,2.5vw,2rem)]">
            <div className="pointer-events-none absolute inset-x-8 top-1/2 h-px bg-gradient-to-r from-transparent via-cyan-200/45 to-transparent" />
            <div className="relative grid gap-x-12 gap-y-0 md:grid-cols-2">
              <CapabilitySignal icon={<Radar className="h-5 w-5" />} title="Pre-visit inspection" zh="访问前检测" text="Inspect active-tab or typed URLs before the browser treats them as trusted destinations." />
              <CapabilitySignal icon={<GitBranch className="h-5 w-5" />} title="Evidence trail" zh="证据链" text="Expose which signals influenced the Allow, Warn, or Block decision." />
              <CapabilitySignal icon={<SlidersHorizontal className="h-5 w-5" />} title="Model profiles" zh="模型切换" text="Switch between demo, cloud, and OpenAI-compatible local model profiles." />
              <CapabilitySignal icon={<FileWarning className="h-5 w-5" />} title="Explainable block page" zh="解释型阻断" text="Stop high-risk URLs with confidence, evidence, and clear next actions." />
              <CapabilitySignal icon={<Waves className="h-5 w-5" />} title="Feedback loop" zh="反馈闭环" text="Keep false-positive and missed-risk feedback connected to the dashboard." />
              <CapabilitySignal icon={<BarChart3 className="h-5 w-5" />} title="Security dashboard" zh="安全看板" text="Keep logs and user feedback in a dedicated review surface instead of overloading the homepage." />
            </div>
          </div>
        </div>
      </section>

      <section className="relative px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
        <div className="mx-auto grid max-w-[1680px] gap-[clamp(2rem,4vw,4rem)] border-t border-white/10 px-[clamp(0rem,1.5vw,1.5rem)] pt-12 lg:grid-cols-[0.72fr_1.28fr]">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-200/10 text-cyan-100">
                <Layers3 className="h-5 w-5" />
              </span>
              <div>
                <h2 className="sentinel-display text-4xl font-bold text-white md:text-5xl">Trust architecture</h2>
                <p className="text-xs text-cyan-100/60">浏览器侧可信检测链路</p>
              </div>
            </div>
            <p className="mt-6 max-w-xl text-sm leading-7 text-slate-300">
              A URL decision should be readable after it happens. URL Sentinel combines deterministic checks with model review, then keeps the browser action and evidence trail connected.
            </p>
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3">
              {credibilityItems.map((item) => (
                <span key={item} className="inline-flex items-center gap-2 text-xs text-slate-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-200/70" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="grid gap-0 border-y border-white/10">
            <ArchitectureNode icon={<TerminalSquare className="h-5 w-5" />} title="Local backend" text="FastAPI performs detection and model routing without exposing provider keys to the page." />
            <ArchitectureNode icon={<Cloud className="h-5 w-5" />} title="Cloud or local review" text="Profiles can target configured cloud APIs, demo mode, or OpenAI-compatible local services." />
            <ArchitectureNode icon={<BarChart3 className="h-5 w-5" />} title="Security dashboard" text="Inspection logs and feedback stay in a dedicated review surface." />
            <ArchitectureNode icon={<Shield className="h-5 w-5" />} title="Browser action" text="The extension turns risk into product actions: allow, warn, block, or continue once." />
          </div>
        </div>
      </section>
    </main>
  )
}

function InspectionCockpit({
  url,
  setUrl,
  profiles,
  selectedProfile,
  selectedProfileId,
  demoMode,
  setDemoMode,
  loading,
  error,
  result,
  evidenceItems,
  level,
  confidence,
  saveModelProfile,
  runDetect,
  openDashboard,
  openBlockDemo
}: {
  url: string
  setUrl: (value: string) => void
  profiles: ModelProfile[]
  selectedProfile?: ModelProfile
  selectedProfileId: string
  demoMode: boolean
  setDemoMode: (value: boolean) => void
  loading: boolean
  error: string
  result: DetectResult | null
  evidenceItems: Array<RiskEvidence | string>
  level: RiskLevel
  confidence: number
  saveModelProfile: (value: string) => void
  runDetect: () => void
  openDashboard: () => void
  openBlockDemo: () => void
}) {
  const copy = riskCopy[level]

  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.985, y: 18 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
      className={cn("sentinel-scan relative rounded-[2rem] border border-cyan-200/20 bg-[#07111f]/88 p-3 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-4", loading ? "sentinel-refreshing" : "")}
    >
      {loading ? <div className="sentinel-refresh-band" /> : null}
      <div className="relative z-10 rounded-[1.45rem] border border-white/10 bg-[#09172a]/90 p-4 sm:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-200/25 bg-cyan-200/10 px-3 py-1.5 text-xs font-semibold text-cyan-100">
                <Activity className={cn("h-3.5 w-3.5", loading ? "animate-spin" : "")} />
                Live inspection console
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300">
                {demoMode ? "Safe-test backend" : "Live backend"}
              </span>
            </div>
            <h2 className="sentinel-display mt-4 text-3xl font-bold tracking-normal text-white md:text-4xl">Trace a URL before it becomes a page.</h2>
            <p className="mt-2 text-xs leading-5 text-cyan-100/60">输入 URL，选择模型 profile，并现场生成访问裁决。</p>
          </div>

          <DecisionOrb confidence={confidence} level={level} label={copy.label} zh={copy.zh} />
        </div>

        <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1fr)_240px]">
          <div className="rounded-2xl border border-cyan-200/15 bg-[#040b16] p-3">
            <label className="mb-2 flex items-center gap-2 text-xs font-semibold text-cyan-100">
              <Link2 className="h-3.5 w-3.5" />
              Target URL
            </label>
            <div className="flex flex-col gap-3 lg:flex-row">
              <Input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    runDetect()
                  }
                }}
                className="sentinel-data h-12 min-w-0 border-white/10 bg-white/[0.045] text-sm text-white placeholder:text-slate-400 focus-visible:ring-cyan-200"
                placeholder="https://example.test/path"
              />
              <Button className="h-12 shrink-0 bg-cyan-200 px-5 text-[#04101d] shadow-lg shadow-cyan-300/20 transition hover:bg-white" onClick={runDetect} disabled={loading}>
                <ScanLine className={cn("h-4 w-4", loading ? "animate-spin" : "")} />
                {loading ? "Inspecting" : "Run inspection"}
              </Button>
            </div>
          </div>

          <div className={cn("rounded-2xl border border-white/10 bg-white/[0.045] p-4 shadow-xl", copy.glow)}>
            <p className="text-xs font-semibold text-slate-400">Recommended action</p>
            <p className={cn("mt-2 text-3xl font-semibold", copy.tone)}>{copy.label}</p>
            <p className="mt-1 text-xs text-cyan-100/60">{copy.zh}</p>
            <p className="mt-4 text-sm text-slate-300">{result?.recommendation || copy.action}</p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_170px]">
            <div>
              <label className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-300">
                <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-100" />
                Model profile
              </label>
              <Select value={selectedProfileId} onValueChange={saveModelProfile} disabled={!profiles.length}>
                <SelectTrigger className="h-11 border-white/10 bg-[#040b16] text-left text-xs text-white focus:ring-cyan-200">
                  <SelectValue placeholder="Backend profiles unavailable" />
                </SelectTrigger>
                <SelectContent>
                  {profiles.map((profile) => (
                    <SelectItem key={profile.id} value={profile.id}>
                      {profile.display_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <label className="flex min-h-[68px] items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#040b16] px-4 py-3 text-sm text-slate-200">
              <span>
                <span className="block font-medium">Safe test mode</span>
                <span className="block text-xs text-cyan-100/55">安全测试</span>
              </span>
              <Switch checked={demoMode} onCheckedChange={setDemoMode} />
            </label>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:flex lg:items-end">
            <Button variant="outline" className="h-11 border-white/15 bg-white/[0.04] text-slate-100 hover:bg-white/10 hover:text-white" onClick={openDashboard}>
              <BarChart3 className="h-4 w-4" />
              Dashboard
            </Button>
            <Button variant="outline" className="h-11 border-rose-200/25 bg-rose-300/[0.08] text-rose-100 hover:bg-rose-300/15 hover:text-white" onClick={openBlockDemo}>
              <ExternalLink className="h-4 w-4" />
              Block page
            </Button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {selectedProfile?.recommended ? <Badge className="bg-cyan-200 text-[#04101d] hover:bg-cyan-200">Recommended profile</Badge> : null}
          {selectedProfile?.custom ? <Badge variant="outline" className="border-white/15 text-slate-200">Local custom</Badge> : null}
          {selectedProfile && !selectedProfile.configured ? <Badge variant="outline" className="border-amber-200/30 bg-amber-300/10 text-amber-100">Key missing</Badge> : null}
          {selectedProfile?.configured ? <Badge variant="outline" className="border-emerald-200/30 bg-emerald-300/10 text-emerald-100">Ready</Badge> : null}
          {!profiles.length ? <Badge variant="outline" className="border-white/15 text-slate-300">Waiting for local backend</Badge> : null}
        </div>

        <p className="mt-3 text-xs leading-5 text-slate-400">
          {selectedProfile?.recommendation_reason || "Profiles are loaded from the local FastAPI backend. API keys stay outside the page."}
        </p>

        {error ? (
          <div className="mt-4 rounded-2xl border border-amber-200/20 bg-amber-300/[0.08] px-4 py-3 text-xs leading-5 text-amber-100">
            {error}
          </div>
        ) : null}

        <MiniTrace result={result} loading={loading} />

        <EvidenceDock result={result} evidenceItems={evidenceItems} />
      </div>
    </motion.section>
  )
}

function DecisionOrb({ confidence, level, label, zh }: { confidence: number; level: RiskLevel; label: string; zh: string }) {
  const copy = riskCopy[level]
  const displayConfidence = confidence || 0

  return (
    <div className="relative mx-auto flex h-44 w-44 shrink-0 items-center justify-center xl:mx-0">
      <div className={cn("absolute inset-0 rounded-full bg-gradient-to-br opacity-35 blur-2xl", copy.ring)} />
      <div
        className={cn(
          "relative flex h-36 w-36 flex-col items-center justify-center rounded-full border border-white/15 bg-[#040b16] text-center shadow-2xl",
          level === "high" ? "sentinel-risk-pulse" : "sentinel-pulse"
        )}
        style={{
          backgroundImage: `conic-gradient(rgba(125,239,255,.9) ${displayConfidence * 3.6}deg, rgba(255,255,255,.08) 0deg)`
        }}
      >
        <div className="flex h-[7.3rem] w-[7.3rem] flex-col items-center justify-center rounded-full bg-[#07111f]">
          <span className={cn("sentinel-data text-3xl font-semibold", copy.tone)}>{confidence ? `${confidence}%` : "--"}</span>
          <span className="mt-1 text-xs text-slate-400">confidence</span>
          <span className="mt-2 text-sm font-semibold text-white">{label}</span>
          <span className="text-[11px] text-cyan-100/55">{zh}</span>
        </div>
      </div>
    </div>
  )
}

function MiniTrace({ result, loading }: { result: DetectResult | null; loading: boolean }) {
  return (
    <div className="mt-5 rounded-2xl border border-white/10 bg-[#040b16] p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">Threat trace</p>
          <p className="text-xs text-cyan-100/55">URL 正在被分析、复核、判定</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-cyan-200/10 px-3 py-1 text-xs text-cyan-100">
          <span className={cn("h-2 w-2 rounded-full bg-cyan-200", loading ? "animate-pulse" : "")} />
          {loading ? "Scanning" : result ? "Decision complete" : "Standing by"}
        </span>
      </div>

      <div className="relative grid gap-3 md:grid-cols-5">
        <div className="sentinel-flow pointer-events-none absolute left-[8%] right-[8%] top-6 hidden h-px md:block" />
        {threatTrace.map((step, index) => {
          const Icon = step.icon
          const active = loading || Boolean(result) || index === 0
          return (
            <div key={step.title} className="relative z-10 rounded-2xl border border-white/10 bg-[#071323] p-3">
              <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl border", active ? "border-cyan-200/35 bg-cyan-200/10 text-cyan-100" : "border-white/10 bg-white/[0.03] text-cyan-100/55")}>
                <Icon className="h-4 w-4" />
              </div>
              <p className="mt-3 text-sm font-semibold text-white">{step.title}</p>
              <p className="mt-1 text-[11px] text-cyan-100/55">{step.zh}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ConsoleBootLines({ loading, result }: { loading: boolean; result: DetectResult | null }) {
  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-cyan-200/15 bg-[#020711]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <div className="flex items-center gap-2">
          <span className={cn("h-2.5 w-2.5 rounded-full", loading ? "bg-cyan-200" : result ? "bg-emerald-300" : "bg-slate-500")} />
          <span className="sentinel-data text-xs text-cyan-100/80">inspection runtime</span>
        </div>
        <span className="sentinel-data text-[11px] text-cyan-100/45">{loading ? "refreshing" : result ? "sealed" : "idle"}</span>
      </div>
      <div className="space-y-1 px-4 py-3">
        {scanLogLines.map((line, index) => (
          <div
            key={line}
            className={cn(
              "sentinel-data flex min-w-0 items-center gap-2 text-[11px] leading-5 transition",
              loading || result ? "text-cyan-100/80" : "text-cyan-100/35"
            )}
          >
            <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", loading && index < 4 ? "animate-pulse bg-cyan-200" : result ? "bg-emerald-300" : "bg-slate-600")} />
            <span className="truncate">{line}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function EvidenceDock({ result, evidenceItems }: { result: DetectResult | null; evidenceItems: Array<RiskEvidence | string> }) {
  if (!result) {
    return (
      <div className="mt-4 rounded-2xl border border-dashed border-white/15 bg-white/[0.025] p-4">
        <p className="text-sm font-semibold text-white">Decision output is waiting.</p>
        <p className="mt-1 text-xs leading-5 text-slate-400">Run an inspection to reveal confidence, risk signals, model provider, and block-page evidence.</p>
      </div>
    )
  }

  return (
    <div className="mt-4 grid gap-3 lg:grid-cols-[0.92fr_1.08fr]">
      <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
        <p className="text-sm font-semibold text-white">Evidence summary</p>
        <p className="mt-2 text-xs leading-5 text-slate-300">{result.evidence_summary}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-full border border-white/10 bg-white/[0.045] px-3 py-1 text-xs text-slate-200">{result.model_provider}</span>
          <span className="rounded-full border border-white/10 bg-white/[0.045] px-3 py-1 text-xs text-slate-200">{result.should_block ? "Block recommended" : "No block required"}</span>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
        <p className="text-sm font-semibold text-white">Risk signals</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {evidenceItems.slice(0, 4).map((item, index) => (
            <SignalChip key={typeof item === "string" ? item : `${item.category}-${item.title}-${index}`} item={item} />
          ))}
        </div>
      </div>
    </div>
  )
}

function SignalChip({ item }: { item: RiskEvidence | string }) {
  if (typeof item === "string") {
    return <span className="rounded-full border border-amber-200/20 bg-amber-300/10 px-3 py-1.5 text-xs text-amber-100">{item}</span>
  }

  return (
    <span className="rounded-full border border-rose-200/20 bg-rose-300/10 px-3 py-1.5 text-xs text-rose-100">
      {item.category}: {item.title}
    </span>
  )
}

function ThreatTraceBoard({ level, result }: { level: RiskLevel; result: DetectResult | null }) {
  return (
    <div className="overflow-hidden rounded-[1.25rem] bg-[linear-gradient(120deg,rgba(4,11,22,0.92),rgba(10,25,43,0.76),rgba(29,20,40,0.62))] p-5 shadow-2xl shadow-black/18">
      <div className="relative">
        <div className="grid gap-3 md:grid-cols-5">
          {threatTrace.map((step, index) => {
            const Icon = step.icon
            const isDecision = index === threatTrace.length - 1
            return (
              <div key={step.title} className={cn("relative z-10 p-3", isDecision ? "text-rose-100" : "text-cyan-100")}>
                {!isDecision ? (
                  <div className="pointer-events-none absolute left-[3.9rem] right-3 top-[2.15rem] hidden h-px overflow-hidden md:block">
                    <span className="block h-px w-full bg-gradient-to-r from-cyan-200/45 via-cyan-200/20 to-transparent" />
                    <span className="sentinel-flow absolute inset-y-0 left-0 block h-px w-2/5" />
                  </div>
                ) : null}
                <div className={cn("flex h-11 w-11 items-center justify-center rounded-xl", isDecision ? "bg-rose-300/12" : "bg-cyan-200/10")}>
                  <Icon className="h-5 w-5" />
                </div>
                <p className="mt-4 text-sm font-semibold text-white">{step.title}</p>
                <p className="mt-1 text-xs text-cyan-100/55">{step.zh}</p>
                <p className="mt-4 text-xs leading-5 text-slate-400">{step.detail}</p>
              </div>
            )
          })}
        </div>

        <div className="mt-5 grid gap-3 border-t border-white/10 pt-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <p className="text-sm leading-6 text-slate-300">
            {result ? result.recommendation : "The cockpit is ready to inspect a safe-test URL or a manually entered target."}
          </p>
          <span className={cn("inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold", level === "high" ? "border-rose-200/25 bg-rose-300/10 text-rose-100" : "border-cyan-200/25 bg-cyan-200/10 text-cyan-100")}>
            <CheckCircle2 className="h-3.5 w-3.5" />
            {riskCopy[level].label} decision path
          </span>
        </div>
      </div>
    </div>
  )
}

function TelemetryPill({ icon, label, value, zh }: { icon: ReactNode; label: string; value: string; zh: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-4 backdrop-blur">
      <div className="flex items-center gap-2 text-cyan-100">
        {icon}
        <span className="text-xs font-semibold text-slate-300">{label}</span>
      </div>
      <p className="mt-3 text-xl font-semibold text-white">{value}</p>
      <p className="mt-1 text-xs text-cyan-100/55">{zh}</p>
    </div>
  )
}

function CapabilitySignal({ icon, title, zh, text }: { icon: ReactNode; title: string; zh: string; text: string }) {
  return (
    <article className="grid grid-cols-[3rem_1fr] gap-4 border-t border-white/10 py-6 first:border-t-0 md:first:border-t">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-200/10 text-cyan-100">
        {icon}
      </div>
      <div>
        <h3 className="text-2xl font-semibold text-white">{title}</h3>
        <p className="mt-1 text-xs text-cyan-100/55">{zh}</p>
        <p className="mt-4 max-w-xl text-sm leading-7 text-slate-300">{text}</p>
      </div>
    </article>
  )
}

function ArchitectureNode({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <section className="grid gap-4 border-t border-white/10 py-6 first:border-t-0 md:grid-cols-[3rem_0.72fr_1fr] md:items-start">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-300/10 text-violet-100">
        {icon}
      </span>
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <p className="text-sm leading-7 text-slate-300">{text}</p>
    </section>
  )
}

export default ProductHomePage
