import { BarChart3, Play, Settings, ShieldCheck } from "lucide-react"

import { Button } from "@/components/ui/button"

export function ActionBar({
  loading,
  onDetect,
  onDemo,
  onDashboard,
  onSettings
}: {
  loading: boolean
  onDetect: () => void
  onDemo: () => void
  onDashboard: () => void
  onSettings: () => void
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button className="h-10 bg-blue-600 text-white hover:bg-blue-700" onClick={onDetect} disabled={loading}>
        <ShieldCheck className="h-4 w-4" />
        {loading ? "检测中" : "检测"}
      </Button>
      <Button variant="outline" className="h-10" onClick={onDemo} disabled={loading}>
        <Play className="h-4 w-4" />
        演示
      </Button>
      <Button variant="outline" className="h-10" onClick={onDashboard}>
        <BarChart3 className="h-4 w-4" />
        看板
      </Button>
      <Button variant="outline" className="h-10" onClick={onSettings}>
        <Settings className="h-4 w-4" />
        设置
      </Button>
    </div>
  )
}
