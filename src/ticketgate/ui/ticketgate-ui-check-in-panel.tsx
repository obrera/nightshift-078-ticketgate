import { BadgeCheck, DoorOpen } from 'lucide-react'
import { type FormEvent, useMemo, useState } from 'react'

import { Alert, AlertDescription } from '@/core/ui/alert'
import { Button } from '@/core/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/core/ui/card'
import { Input } from '@/core/ui/input'
import { Label } from '@/core/ui/label'
import { Spinner } from '@/core/ui/spinner'
import { type TicketGateTicket } from '@/ticketgate/data-access/ticketgate-api'

export function TicketGateUiCheckInPanel({
  checkInError,
  isPending,
  onCheckIn,
  tickets,
}: {
  checkInError?: string
  isPending: boolean
  onCheckIn(ticketId: string): Promise<unknown>
  tickets: TicketGateTicket[]
}) {
  const admitted = useMemo(() => tickets.filter((ticket) => ticket.status === 'claimed'), [tickets])
  const [ticketId, setTicketId] = useState('')
  const selected = admitted.find((ticket) => ticket.id === ticketId) ?? admitted[0]
  const [manualTicketId, setManualTicketId] = useState('')
  const displayedTicketId = manualTicketId || selected?.id || ''

  async function submit(event: FormEvent) {
    event.preventDefault()
    const nextTicketId = displayedTicketId.trim() || selected?.id
    if (!nextTicketId) {
      return
    }
    await onCheckIn(nextTicketId)
  }

  return (
    <Card className="border-zinc-800 bg-zinc-950/80">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <DoorOpen className="size-5 text-lime-300" />
          Door Check-In
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form className="grid gap-3" onSubmit={submit}>
          <Label htmlFor="checkin-ticket-select">Claimed ticket</Label>
          <select
            className="h-10 rounded-md border border-zinc-800 bg-zinc-950 px-3 text-sm"
            id="checkin-ticket-select"
            onChange={(event) => {
              const next = admitted.find((ticket) => ticket.id === event.target.value)
              setTicketId(event.target.value)
              setManualTicketId(next?.id ?? '')
            }}
            value={selected?.id ?? ''}
          >
            {admitted.length > 0 ? (
              admitted.map((ticket) => (
                <option key={ticket.id} value={ticket.id}>
                  {ticket.seat} / {ticket.ticketType}
                </option>
              ))
            ) : (
              <option value="">No claimed tickets yet</option>
            )}
          </select>
          <Label htmlFor="checkin-ticket-id">Ticket id</Label>
          <Input
            id="checkin-ticket-id"
            onChange={(event) => setManualTicketId(event.target.value)}
            placeholder="Paste a ticket id or pick one above"
            value={displayedTicketId}
          />
          <p className="text-xs text-zinc-400">
            {selected
              ? `Ready for ${selected.seat} · ${selected.attendeeWallet?.slice(0, 8) ?? 'unknown wallet'}`
              : 'Claim a ticket first, then admit the wallet at the door.'}
          </p>
          {checkInError ? (
            <Alert variant="destructive">
              <AlertDescription>{checkInError}</AlertDescription>
            </Alert>
          ) : null}
          <Button disabled={isPending || !selected} type="submit">
            {isPending ? <Spinner /> : <BadgeCheck />}
            Mark checked in
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
