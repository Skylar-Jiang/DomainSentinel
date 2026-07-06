import { appendDetectionLog } from "@/lib/extension-storage"

const DEFAULT_ENDPOINT = "http://127.0.0.1:8001"

type RiskLevel = "low" | "medium" | "high" | "review"

type DetectResult = {
  url: string
  risk_level: RiskLevel
  confidence: number
  should_block: boolean
  model_provider: string
}

const badgeTheme: Record<RiskLevel, { text: string; color: string }> = {
  low: { text: "LOW", color: "#059669" },
  medium: { text: "MID", color: "#d97706" },
  high: { text: "HIGH", color: "#dc2626" },
  review: { text: "REV", color: "#64748b" }
}

async function getEndpoint(): Promise<string> {
  const items = await chrome.storage.local.get(["urlSentinelEndpoint"])
  return (items.urlSentinelEndpoint || DEFAULT_ENDPOINT).replace(/\/$/, "")
}

async function getModelSelectionIds(): Promise<{ screeningModelId?: string; reviewModelId?: string }> {
  const items = await chrome.storage.local.get(["urlSentinelScreeningModelId", "urlSentinelReviewModelId", "urlSentinelModelProfileId"])
  return {
    screeningModelId: items.urlSentinelScreeningModelId || items.urlSentinelModelProfileId,
    reviewModelId: items.urlSentinelReviewModelId
  }
}

function isDetectableUrl(url?: string): url is string {
  return Boolean(url && (url.startsWith("http://") || url.startsWith("https://")))
}

async function setBadge(tabId: number, level?: RiskLevel) {
  if (!level) {
    await chrome.action.setBadgeText({ tabId, text: "" })
    return
  }

  await chrome.action.setBadgeText({ tabId, text: badgeTheme[level].text })
  await chrome.action.setBadgeBackgroundColor({ tabId, color: badgeTheme[level].color })
}

async function detectTab(tabId: number, url?: string) {
  if (!isDetectableUrl(url)) {
    await setBadge(tabId)
    return
  }

  const bypass = await chrome.storage.local.get(["urlSentinelAllowOnce"])
  if (bypass.urlSentinelAllowOnce === url) {
    await chrome.storage.local.remove(["urlSentinelAllowOnce"])
    await setBadge(tabId, "high")
    return
  }

  await chrome.storage.local.set({ urlSentinelLastStatus: { tabId, url, status: "scanning", updatedAt: Date.now() } })
  await chrome.action.setBadgeText({ tabId, text: "..." })
  await chrome.action.setBadgeBackgroundColor({ tabId, color: "#2563eb" })

  try {
    const endpoint = await getEndpoint()
    const { screeningModelId, reviewModelId } = await getModelSelectionIds()
    const response = await fetch(`${endpoint}/detect`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        url,
        demo_mode: false,
        screening_model_id: screeningModelId,
        review_model_id: reviewModelId
      })
    })

    if (!response.ok) {
      throw new Error(`Backend responded with ${response.status}`)
    }

    const result = (await response.json()) as DetectResult
    await chrome.storage.local.set({
      urlSentinelLastResult: result,
      urlSentinelLastStatus: { tabId, url, status: "completed", updatedAt: Date.now() }
    })
    await appendDetectionLog(result, "auto")
    await setBadge(tabId, result.risk_level)
    if (result.should_block) {
      const blockUrl = chrome.runtime.getURL(`tabs/block.html?logUrl=${encodeURIComponent(url)}`)
      await chrome.tabs.update(tabId, { url: blockUrl })
    }
  } catch (error) {
    await chrome.storage.local.set({
      urlSentinelLastStatus: {
        tabId,
        url,
        status: "backend_unavailable",
        error: error instanceof Error ? error.message : "Unknown backend error",
        updatedAt: Date.now()
      }
    })
    await chrome.action.setBadgeText({ tabId, text: "OFF" })
    await chrome.action.setBadgeBackgroundColor({ tabId, color: "#64748b" })
  }
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "complete") {
    detectTab(tabId, tab.url)
  }
})

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  const tab = await chrome.tabs.get(tabId)
  detectTab(tabId, tab.url)
})

export {}
