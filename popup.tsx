import { useEffect, useMemo, useRef, useState } from "react"
import { motion } from "framer-motion"
import { Activity, BrainCircuit, Database, Link2, MessageSquareWarning, Server, Shield, Sparkles } from "lucide-react"

import { ActionBar } from "@/components/common/ActionBar"
import { AgentPipeline } from "@/components/common/AgentPipeline"
import { EvidenceList, type RiskEvidence } from "@/components/common/EvidenceList"
import { PageShell } from "@/components/common/PageShell"
import { RiskCard } from "@/components/common/RiskCard"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { appendDetectionLog, appendFeedback, type FeedbackEntry } from "@/lib/extension-storage"
import { type RiskLevel } from "@/lib/risk-theme"
import { cn } from "@/lib/utils"

import "./styles/globals.css"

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
  model: string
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
  model_selection?: ModelSelection
  disclaimer: string
}

type ModelSelection = {
  requested_screening_model_id: string
  requested_review_model_id: string
  display_name: string
  mode: "pipeline" | string
  screening_model: ModelOption
  review_model: ModelOption
  recommended_pair: boolean
  recommendation_reason: string
  configured: boolean
  missing_env_keys?: string[]
  status: "selected" | "whitelist_skipped" | string
  skip_reason?: string | null
}

type ModelOption = {
  id: string
  display_name: string
  provider: string
  model_id: string
  recommended: boolean
  recommendation_reason: string
  custom: boolean
  configured: boolean
  missing_env_keys?: string[]
}

type LegacyModelProfile = Omit<ModelSelection, "requested_screening_model_id" | "requested_review_model_id" | "status" | "skip_reason" | "screening_model" | "review_model" | "recommended_pair"> & {
  id: string
  provider?: string
  model_id?: string
  primary_model?: {
    display_name: string
    provider: string
    model_id: string
  } | null
  review_model?: {
    display_name: string
    provider: string
    model_id: string
  } | null
  base_url?: string
}

function IndexPopup() {
  const [url, setUrl] = useState("")
  const [endpoint, setEndpoint] = useState(DEFAULT_ENDPOINT)
  const [screeningModels, setScreeningModels] = useState<ModelOption[]>([])
  const [reviewModels, setReviewModels] = useState<ModelOption[]>([])
  const [selectedScreeningModelId, setSelectedScreeningModelId] = useState("")
  const [selectedReviewModelId, setSelectedReviewModelId] = useState("")
  const [recommendedSelection, setRecommendedSelection] = useState<{ screening_model_id: string; review_model_id: string; recommendation_reason: string } | null>(null)
  const [customConfigEnabled, setCustomConfigEnabled] = useState(false)
  const [result, setResult] = useState<DetectResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [feedbackStatus, setFeedbackStatus] = useState("")
  const [showSettings, setShowSettings] = useState(false)
  const activeUrlRef = useRef("")

  useEffect(() => {
    const api = extensionApi()
    api?.storage?.local?.get(["urlSentinelEndpoint", "urlSentinelScreeningModelId", "urlSentinelReviewModelId"], (items) => {
      if (items.urlSentinelEndpoint) {
        setEndpoint(items.urlSentinelEndpoint)
      }
      if (items.urlSentinelScreeningModelId) {
        setSelectedScreeningModelId(items.urlSentinelScreeningModelId)
      }
      if (items.urlSentinelReviewModelId) {
        setSelectedReviewModelId(items.urlSentinelReviewModelId)
      }
    })

    api?.tabs?.query({ active: true, currentWindow: true }, (tabs) => {
      const activeUrl = tabs[0]?.url
      if (activeUrl) {
        activeUrlRef.current = activeUrl
        setUrl(activeUrl)
        api?.storage?.local?.get(["urlSentinelLastResult"], (items) => {
          if (items.urlSentinelLastResult?.url === activeUrl) {
            setResult(items.urlSentinelLastResult)
          }
        })
      }
    })

    const handleStorageChange = (changes: Record<string, chrome.storage.StorageChange>) => {
      const nextResult = changes.urlSentinelLastResult?.newValue as DetectResult | undefined
      if (nextResult && nextResult.url === activeUrlRef.current) {
        setResult(nextResult)
      }
    }

    api?.storage?.local?.onChanged.addListener(handleStorageChange)
    return () => api?.storage?.local?.onChanged.removeListener(handleStorageChange)
  }, [])

  const endpointBase = useMemo(() => endpoint.replace(/\/$/, ""), [endpoint])
  const selectedScreeningModel = useMemo(
    () => screeningModels.find((model) => model.id === selectedScreeningModelId) || screeningModels.find((model) => model.id === recommendedSelection?.screening_model_id),
    [screeningModels, selectedScreeningModelId, recommendedSelection]
  )
  const selectedReviewModel = useMemo(
    () => reviewModels.find((model) => model.id === selectedReviewModelId) || reviewModels.find((model) => model.id === recommendedSelection?.review_model_id),
    [reviewModels, selectedReviewModelId, recommendedSelection]
  )
  const selectedMissingEnvKeys = useMemo(() => {
    const keys = [...(selectedScreeningModel?.missing_env_keys || []), ...(selectedReviewModel?.missing_env_keys || [])]
    return Array.from(new Set(keys))
  }, [selectedReviewModel, selectedScreeningModel])
  const selectedPairRecommended = Boolean(
    selectedScreeningModel?.id === recommendedSelection?.screening_model_id && selectedReviewModel?.id === recommendedSelection?.review_model_id
  )

  useEffect(() => {
    let cancelled = false

    async function loadProfiles() {
      try {
        const response = await fetch(`${endpointBase}/model-profiles`)
        if (!response.ok) {
          return
        }
        const payload = (await response.json()) as {
          recommended_selection: { screening_model_id: string; review_model_id: string; recommendation_reason: string }
          screening_models: ModelOption[]
          review_models: ModelOption[]
          profiles?: LegacyModelProfile[]
          recommended_profile_id?: string
          custom_config_enabled?: boolean
        }
        if (cancelled) {
          return
        }
        setScreeningModels(payload.screening_models)
        setReviewModels(payload.review_models)
        setRecommendedSelection(payload.recommended_selection)
        setCustomConfigEnabled(Boolean(payload.custom_config_enabled))
        setSelectedScreeningModelId((current) => current || payload.recommended_selection.screening_model_id)
        setSelectedReviewModelId((current) => current || payload.recommended_selection.review_model_id)
      } catch (cause) {
        if (!cancelled) {
          setScreeningModels([])
          setReviewModels([])
        }
      }
    }

    loadProfiles()
    return () => {
      cancelled = true
    }
  }, [endpointBase])

  async function runDetect(mode: "detect" | "demo-detect", nextUrl = url) {
    const targetUrl = nextUrl.trim()
    if (!targetUrl) {
      setError("请输入 URL，或打开一个可检测的浏览器标签页。")
      return
    }

    setLoading(true)
    setError("")

    try {
      const response = await fetch(`${endpointBase}/${mode}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          url: targetUrl,
          demo_mode: mode === "demo-detect",
          screening_model_id: selectedScreeningModelId || recommendedSelection?.screening_model_id,
          review_model_id: selectedReviewModelId || recommendedSelection?.review_model_id
        })
      })

      if (!response.ok) {
        throw new Error(`Backend responded with ${response.status}`)
      }

      const payload = (await response.json()) as DetectResult
      setResult(payload)
      setFeedbackStatus("")
      const api = extensionApi()
      await api?.storage?.local?.set({ urlSentinelLastResult: payload })
      await appendDetectionLog(payload, mode === "demo-detect" ? "demo" : "manual")
    } catch (cause) {
      setError("无法连接本地 FastAPI 后端，请确认 http://127.0.0.1:8001 已启动。")
    } finally {
      setLoading(false)
    }
  }

  function runDemo() {
    setUrl(DEMO_URL)
    runDetect("demo-detect", DEMO_URL)
  }

  function saveEndpoint(value: string) {
    setEndpoint(value)
    extensionApi()?.storage?.local?.set({ urlSentinelEndpoint: value })
  }

  function saveScreeningModel(value: string) {
    setSelectedScreeningModelId(value)
    extensionApi()?.storage?.local?.set({ urlSentinelScreeningModelId: value })
  }

  function saveReviewModel(value: string) {
    setSelectedReviewModelId(value)
    extensionApi()?.storage?.local?.set({ urlSentinelReviewModelId: value })
  }

  function openDashboard() {
    const api = extensionApi()
    const target = api?.runtime?.getURL("tabs/dashboard.html")
    if (target && api?.tabs?.create) {
      api.tabs.create({ url: target })
      return
    }
    if (target) {
      window.open(target, "_blank")
    }
  }

  function openStatus() {
    const api = extensionApi()
    const target = api?.runtime?.getURL("tabs/status.html")
    if (target && api?.tabs?.create) {
      api.tabs.create({ url: target })
      return
    }
    if (target) {
      window.open(target, "_blank")
    }
  }

  async function submitFeedback(feedback_type: FeedbackEntry["feedback_type"]) {
    if (!result) {
      return
    }
    await appendFeedback({
      url: result.url,
      risk_level: result.risk_level,
      feedback_type
    })
    const label = feedback_type === "false_positive" ? "误报" : feedback_type === "false_negative" ? "漏报" : "可疑网址"
    setFeedbackStatus(`已记录${label}反馈`)
  }

  const providerLabel = result
    ? result.model_provider === "whitelist"
      ? "白名单"
      : result.mock_result
        ? "Mock"
        : "正式"
    : "Auto"

  return (
    <PageShell>
      <header className="border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-normal text-slate-950">URL Sentinel</h1>
              <p className="text-xs text-slate-500">灵盾 URL 安全检测插件</p>
            </div>
          </div>
          <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">
            {providerLabel}
          </Badge>
        </div>
      </header>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-4 p-4">
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Link2 className="h-4 w-4 text-blue-600" />
              当前检测目标
            </div>
            <Input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://example.com/login"
              className="h-10 bg-white"
            />
            <ActionBar
              loading={loading}
              onDetect={() => runDetect("detect")}
              onDemo={runDemo}
              onDashboard={openDashboard}
              onStatus={openStatus}
              onSettings={() => setShowSettings((value) => !value)}
            />
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  <BrainCircuit className="h-3.5 w-3.5" />
                  检测模型
                </label>
                {selectedPairRecommended ? <Badge className="bg-blue-600">推荐</Badge> : null}
              </div>
              <div className="grid gap-2">
                <div>
                  <p className="mb-1 text-[11px] font-medium text-slate-500">初筛模型</p>
                  <Select value={selectedScreeningModelId || recommendedSelection?.screening_model_id || ""} onValueChange={saveScreeningModel} disabled={!screeningModels.length}>
                    <SelectTrigger className="h-9 bg-white text-xs">
                      <SelectValue placeholder="连接后端后加载初筛模型" />
                    </SelectTrigger>
                    <SelectContent>
                      {screeningModels.map((model) => (
                        <SelectItem key={model.id} value={model.id}>
                          {model.display_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <p className="mb-1 text-[11px] font-medium text-slate-500">复核模型</p>
                  <Select value={selectedReviewModelId || recommendedSelection?.review_model_id || ""} onValueChange={saveReviewModel} disabled={!reviewModels.length}>
                    <SelectTrigger className="h-9 bg-white text-xs">
                      <SelectValue placeholder="连接后端后加载复核模型" />
                    </SelectTrigger>
                    <SelectContent>
                      {reviewModels.map((model) => (
                        <SelectItem key={model.id} value={model.id}>
                          {model.display_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedScreeningModel?.custom || selectedReviewModel?.custom ? <Badge variant="outline">本机自定义</Badge> : null}
                {selectedMissingEnvKeys.length ? <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">缺少后端 Key</Badge> : null}
                {selectedScreeningModel && selectedReviewModel && !selectedMissingEnvKeys.length ? <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">可用</Badge> : null}
              </div>
              {selectedScreeningModel && selectedReviewModel ? (
                <p className="mt-2 text-xs leading-5 text-slate-600">
                  双模型互验：{selectedScreeningModel.display_name} → {selectedReviewModel.display_name}
                </p>
              ) : null}
              {selectedMissingEnvKeys.length ? (
                <p className="mt-2 break-all text-xs leading-5 text-amber-700">
                  需要在启动后端的 PowerShell 中设置：{selectedMissingEnvKeys.join(" / ")}
                </p>
              ) : null}
              <p className="mt-2 text-xs leading-5 text-slate-500">
                {selectedPairRecommended
                  ? recommendedSelection?.recommendation_reason
                  : "当前为自定义双模型组合，可用于横向对照不同国产大模型。"}
              </p>
              <p className="mt-1 text-[11px] leading-4 text-slate-400">
                模型配置由本机后端托管，插件不保存 API Key。本机自定义配置文件：{customConfigEnabled ? "已加载" : "未加载"}，不影响内置模型。
              </p>
            </div>
            {showSettings ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <label className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-600">
                  <Server className="h-3.5 w-3.5" />
                  API Endpoint
                </label>
                <Input value={endpoint} onChange={(event) => saveEndpoint(event.target.value)} className="h-9 bg-white text-xs" />
              </div>
            ) : null}
            {error ? <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-700">{error}</p> : null}
          </section>

          {result ? (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
              <RiskCard level={result.risk_level} confidence={result.confidence} recommendation={result.recommendation} />

              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Database className="h-4 w-4 text-blue-600" />
                    知识库命中
                  </div>
                  <Badge className={cn(result.knowledge_base.matched ? "bg-emerald-600" : "bg-slate-600")}>
                    {result.knowledge_base.matched ? "Matched" : "No Match"}
                  </Badge>
                </div>
                <p className="text-xs leading-5 text-slate-600">
                  {result.knowledge_base.matched
                    ? `${result.knowledge_base.matched_domain} 命中可信域名知识库，按当前产品规则跳过 Qwen 与复核模型检测。`
                    : "未命中可信域名知识库。"}
                </p>
                {result.knowledge_base.rank ? <p className="mt-2 text-xs text-slate-500">Top 1M rank: {result.knowledge_base.rank}</p> : null}
              </section>

              <Tabs defaultValue="pipeline" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="pipeline">检测流程</TabsTrigger>
                  <TabsTrigger value="evidence">风险证据</TabsTrigger>
                </TabsList>
                <TabsContent value="pipeline" className="mt-3">
                  <AgentPipeline stages={result.agent_pipeline} />
                </TabsContent>
                <TabsContent value="evidence" className="mt-3">
                  <EvidenceList items={result.risk_evidence?.length ? result.risk_evidence : result.risk_signals} />
                </TabsContent>
              </Tabs>

              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Activity className="h-4 w-4 text-blue-600" />
                  复核结论
                </div>
                <p className="text-xs leading-5 text-slate-600">{result.evidence_summary}</p>
                <Separator className="my-3" />
                {result.model_selection ? (
                  <div className="mb-3 rounded-xl border border-slate-200 bg-white p-3">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{result.model_selection.display_name}</Badge>
                      {result.model_selection.recommended_pair ? <Badge className="bg-blue-600">推荐</Badge> : null}
                      {result.model_selection.screening_model.custom || result.model_selection.review_model.custom ? <Badge variant="outline">本机自定义</Badge> : null}
                      {result.model_selection.status === "whitelist_skipped" ? <Badge className="bg-emerald-600">白名单跳过</Badge> : null}
                    </div>
                    <p className="break-all text-xs leading-5 text-slate-600">
                      {result.model_selection.status === "whitelist_skipped"
                        ? result.model_selection.skip_reason
                        : `本次检测使用双模型互验：${result.model_selection.screening_model.display_name} 初筛，${result.model_selection.review_model.display_name} 复核。`}
                    </p>
                  </div>
                ) : null}
                <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <span>{result.disclaimer} Provider: {result.model_provider}</span>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <MessageSquareWarning className="h-4 w-4 text-blue-600" />
                  用户反馈闭环
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Button type="button" variant="secondary" className="h-9 text-xs" onClick={() => submitFeedback("false_positive")}>
                    误报
                  </Button>
                  <Button type="button" variant="secondary" className="h-9 text-xs" onClick={() => submitFeedback("false_negative")}>
                    漏报
                  </Button>
                  <Button type="button" variant="secondary" className="h-9 text-xs" onClick={() => submitFeedback("suspicious")}>
                    可疑
                  </Button>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {feedbackStatus || "反馈会保存在本机检测记录中，用于误报/漏报复盘；当前版本不会上传云端。"}
                </p>
              </section>

              {result.should_block ? (
                <section className="rounded-2xl border border-red-200 bg-red-50 p-4">
                  <p className="text-sm font-semibold text-red-700">检测到高风险 URL</p>
                  <p className="mt-1 text-xs leading-5 text-red-700">URL Sentinel 建议你不要继续访问此页面。自动检测命中高风险时会跳转到阻断页；手动检测只展示结论和证据。</p>
                  <Button variant="outline" className="mt-3 h-9 border-red-200 bg-white text-red-700 hover:bg-red-50" onClick={openDashboard}>
                    查看检测日志
                  </Button>
                </section>
              ) : null}
            </motion.div>
          ) : (
            <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center">
              <p className="text-sm font-semibold text-slate-900">等待检测</p>
              <p className="mt-2 text-xs leading-5 text-slate-500">点击检测读取当前 URL，或手动输入 URL 运行安全测试。</p>
            </section>
          )}
        </div>
      </ScrollArea>
    </PageShell>
  )
}

export default IndexPopup
