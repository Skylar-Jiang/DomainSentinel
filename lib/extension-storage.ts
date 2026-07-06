export type RiskLevel = "low" | "medium" | "high" | "review"

export type DetectionLog = {
  id: string
  url: string
  risk_level: RiskLevel
  confidence: number
  should_block: boolean
  model_provider: string
  detected_at: number
  source: "auto" | "manual" | "demo"
}

export type FeedbackEntry = {
  id: string
  url: string
  risk_level: RiskLevel
  feedback_type: "false_positive" | "false_negative" | "suspicious"
  note?: string
  created_at: number
}

const MAX_LOGS = 100
const MAX_FEEDBACK = 100

function makeId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`
}

export async function appendDetectionLog(result: {
  url: string
  risk_level: RiskLevel
  confidence: number
  should_block: boolean
  model_provider: string
}, source: DetectionLog["source"]) {
  const items = await chrome.storage.local.get(["urlSentinelDetectionLogs"])
  const logs = (items.urlSentinelDetectionLogs || []) as DetectionLog[]
  const next: DetectionLog = {
    id: makeId("log"),
    url: result.url,
    risk_level: result.risk_level,
    confidence: result.confidence,
    should_block: result.should_block,
    model_provider: result.model_provider,
    detected_at: Date.now(),
    source
  }

  await chrome.storage.local.set({
    urlSentinelDetectionLogs: [next, ...logs].slice(0, MAX_LOGS)
  })
  return next
}

export async function appendFeedback(entry: Omit<FeedbackEntry, "id" | "created_at">) {
  const items = await chrome.storage.local.get(["urlSentinelFeedback"])
  const feedback = (items.urlSentinelFeedback || []) as FeedbackEntry[]
  const next: FeedbackEntry = {
    ...entry,
    id: makeId("feedback"),
    created_at: Date.now()
  }

  await chrome.storage.local.set({
    urlSentinelFeedback: [next, ...feedback].slice(0, MAX_FEEDBACK)
  })
  return next
}
