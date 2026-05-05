import { History } from 'lucide-react'

import { Card, CardContent, CardHeader, CardTitle } from '@/core/ui/card'
import { type TicketGateAudit } from '@/ticketgate/data-access/ticketgate-api'

export function TicketGateUiAuditRail({ audit }: { audit: TicketGateAudit[] }) {
  return (
    <Card className="border-zinc-800 bg-zinc-950/80 lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <History className="size-5 text-amber-300" />
          Audit / Issue History
        </CardTitle>
      </CardHeader>
      <CardContent className="grid max-h-72 gap-2 overflow-auto">
        {audit.map((entry) => (
          <div className="rounded-md border border-zinc-800 px-3 py-2" key={entry.id}>
            <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
              <span>{entry.action}</span>
              <time>{new Date(entry.createdAt).toLocaleString()}</time>
            </div>
            <p className="mt-1 text-sm">{entry.detail}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
