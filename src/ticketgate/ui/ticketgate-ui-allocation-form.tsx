import { TicketPlus } from 'lucide-react'
import { type FormEvent, useState } from 'react'

import { Button } from '@/core/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/core/ui/card'
import { Input } from '@/core/ui/input'
import { Label } from '@/core/ui/label'
import { Spinner } from '@/core/ui/spinner'

const defaultCode = createClaimCode()

export function TicketGateUiAllocationForm({
  eventId,
  isPending,
  onAllocate,
}: {
  eventId: string
  isPending: boolean
  onAllocate(input: { code: string; eventId: string; seat: string; ticketType: string }): Promise<unknown>
}) {
  const [code, setCode] = useState(defaultCode)
  const [seat, setSeat] = useState('Door A')
  const [ticketType, setTicketType] = useState('General entry')

  async function submit(event: FormEvent) {
    event.preventDefault()
    await onAllocate({ code, eventId, seat, ticketType })
    setCode(`TG-078-${Math.random().toString(36).slice(2, 7).toUpperCase()}`)
  }

  return (
    <Card className="border-zinc-800 bg-zinc-950/80">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <TicketPlus className="size-5 text-lime-300" />
          Organizer Allocation
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form className="grid gap-3" onSubmit={submit}>
          <Label htmlFor="ticket-code">Claim code</Label>
          <Input id="ticket-code" onChange={(event) => setCode(event.target.value)} value={code} />
          <Label htmlFor="ticket-type">Ticket type</Label>
          <Input id="ticket-type" onChange={(event) => setTicketType(event.target.value)} value={ticketType} />
          <Label htmlFor="ticket-seat">Seat / lane</Label>
          <Input id="ticket-seat" onChange={(event) => setSeat(event.target.value)} value={seat} />
          <Button className="mt-2" disabled={isPending} type="submit">
            {isPending ? <Spinner /> : <TicketPlus />}
            Allocate Ticket
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

function createClaimCode() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  const bytes = crypto.getRandomValues(new Uint8Array(5))
  const suffix = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')
  return `TG-078-${suffix}`
}
