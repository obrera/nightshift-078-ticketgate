import { BadgeCheck, WalletCards } from 'lucide-react'
import { type FormEvent, useMemo, useState } from 'react'

import { Alert, AlertDescription } from '@/core/ui/alert'
import { Button } from '@/core/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/core/ui/card'
import { Input } from '@/core/ui/input'
import { Label } from '@/core/ui/label'
import { Spinner } from '@/core/ui/spinner'
import { type TicketGateTicket } from '@/ticketgate/data-access/ticketgate-api'

export function TicketGateUiClaimPanel({
  accountAddress,
  claimError,
  isPending,
  onClaim,
  tickets,
}: {
  accountAddress?: string
  claimError?: string
  isPending: boolean
  onClaim(input: { code: string; ticketId: string }): Promise<unknown>
  tickets: TicketGateTicket[]
}) {
  const claimable = useMemo(() => tickets.filter((ticket) => ticket.status === 'allocated'), [tickets])
  const [ticketId, setTicketId] = useState('')
  const selected = claimable.find((ticket) => ticket.id === ticketId) ?? claimable[0]
  const [code, setCode] = useState('')
  const displayedCode = code || selected?.code || ''

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!selected) return
    await onClaim({ code: displayedCode, ticketId: selected.id })
  }

  return (
    <Card className="border-lime-300/20 bg-[#10130f]">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <WalletCards className="size-5 text-lime-300" />
          Attendee Wallet Claim
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form className="grid gap-3" onSubmit={submit}>
          <Label htmlFor="ticket-select">Allocated ticket</Label>
          <select
            className="h-10 rounded-md border border-zinc-800 bg-zinc-950 px-3 text-sm"
            id="ticket-select"
            onChange={(event) => {
              const next = claimable.find((ticket) => ticket.id === event.target.value)
              setTicketId(event.target.value)
              setCode(next?.code ?? '')
            }}
            value={selected?.id ?? ''}
          >
            {claimable.map((ticket) => (
              <option key={ticket.id} value={ticket.id}>
                {ticket.seat} / {ticket.ticketType}
              </option>
            ))}
          </select>
          <Label htmlFor="claim-code">Claim code</Label>
          <Input id="claim-code" onChange={(event) => setCode(event.target.value)} value={displayedCode} />
          <p className="text-xs text-zinc-400">
            {accountAddress
              ? `Claim destination: ${accountAddress.slice(0, 6)}...${accountAddress.slice(-6)}`
              : 'Connect a wallet to sign the receive authorization.'}
          </p>
          {claimError ? (
            <Alert variant="destructive">
              <AlertDescription>{claimError}</AlertDescription>
            </Alert>
          ) : null}
          <Button disabled={isPending || !selected} type="submit">
            {isPending ? <Spinner /> : <BadgeCheck />}
            Sign And Receive
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
