import { ScanLine } from 'lucide-react'

import { Badge } from '@/core/ui/badge'
import { Button } from '@/core/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/core/ui/card'
import { Spinner } from '@/core/ui/spinner'
import { type TicketGateTicket } from '@/ticketgate/data-access/ticketgate-api'

export function TicketGateUiDoorPanel({
  isPending,
  onCheckIn,
  tickets,
}: {
  isPending: boolean
  onCheckIn(ticketId: string): Promise<unknown>
  tickets: TicketGateTicket[]
}) {
  return (
    <Card className="border-zinc-800 bg-zinc-950/80 lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <ScanLine className="size-5 text-cyan-300" />
          Door Staff Verification
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {tickets.map((ticket) => (
          <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-3" key={ticket.id}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold">{ticket.seat}</p>
                <p className="truncate text-xs text-zinc-400">{ticket.attendeeWallet ?? ticket.code}</p>
              </div>
              <Badge variant={ticket.status === 'checked_in' ? 'default' : 'secondary'}>{ticket.status}</Badge>
            </div>
            <Button
              className="mt-3 w-full"
              disabled={isPending || ticket.status !== 'claimed'}
              onClick={() => onCheckIn(ticket.id)}
              size="sm"
              variant="outline"
            >
              {isPending ? <Spinner /> : <ScanLine />}
              Admit Holder
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
