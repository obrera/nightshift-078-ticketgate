import { type UiWalletAccount, useWalletUi } from '@wallet-ui/react'
import { AlertCircle, BadgeCheck, ClipboardList, CreditCard, Ticket, WalletCards } from 'lucide-react'
import { useMemo } from 'react'
import { toast } from 'sonner'

import { Alert, AlertDescription } from '@/core/ui/alert'
import { Badge } from '@/core/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/core/ui/card'
import { SolanaUiWalletDialog } from '@/solana/ui/solana-ui-wallet-dialog'
import { type TicketGateTicket } from '@/ticketgate/data-access/ticketgate-api'
import { useTicketGateAllocate } from '@/ticketgate/data-access/use-ticketgate-allocate'
import { useTicketGateCheckIn } from '@/ticketgate/data-access/use-ticketgate-check-in'
import { useTicketGateClaim } from '@/ticketgate/data-access/use-ticketgate-claim'
import { useTicketGateSnapshotQuery } from '@/ticketgate/data-access/use-ticketgate-snapshot-query'
import { TicketGateUiAllocationForm } from '@/ticketgate/ui/ticketgate-ui-allocation-form'
import { TicketGateUiCheckInPanel } from '@/ticketgate/ui/ticketgate-ui-check-in-panel'
import { TicketGateUiClaimPanel } from '@/ticketgate/ui/ticketgate-ui-claim-panel'
import { TicketGateUiShell } from '@/ticketgate/ui/ticketgate-ui-shell'

export function TicketGateFeature() {
  const { account } = useWalletUi()
  const snapshotQuery = useTicketGateSnapshotQuery()
  const allocate = useTicketGateAllocate()
  const checkIn = useTicketGateCheckIn()
  const event = snapshotQuery.data?.events[0]
  const tickets = useMemo(() => snapshotQuery.data?.tickets ?? [], [snapshotQuery.data?.tickets])
  const mint = snapshotQuery.data?.mint

  const stats = useMemo(() => {
    const allocated = tickets.filter((ticket) => ticket.status === 'allocated').length
    const claimed = tickets.filter((ticket) => ticket.status === 'claimed').length
    const checkedIn = tickets.filter((ticket) => ticket.status === 'checked_in').length
    return { allocated, checkedIn, claimed, total: tickets.length }
  }, [tickets])

  return (
    <TicketGateUiShell event={event} mintStatus={<MintStatusPill mint={mint} />}>
      <Card className="border-border/60 bg-background/90 lg:col-span-2">
        <CardHeader className="gap-2">
          <CardTitle className="flex items-center gap-2 text-xl tracking-tight">
            <ClipboardList className="size-5 text-lime-300" />
            Live admission snapshot
          </CardTitle>
          <CardDescription>
            The organizer allocates the ticket, the attendee signs to receive it, and the door staff checks the same NFT
            back in.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Tickets" value={stats.total} />
          <Metric label="Allocated" value={stats.allocated} />
          <Metric label="Claimed" value={stats.claimed} />
          <Metric label="Checked in" value={stats.checkedIn} />
        </CardContent>
      </Card>

      <Card className="border-border/60 bg-background/90">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Ticket className="size-5 text-lime-300" />
            Organizer allocation
          </CardTitle>
          <CardDescription>Issue a code, seat, and ticket type for the seeded event.</CardDescription>
        </CardHeader>
        <CardContent>
          <TicketGateUiAllocationForm
            eventId={event?.id ?? 'event-nightshift-078'}
            isPending={allocate.isPending}
            onAllocate={async (input) => {
              try {
                await allocate.mutateAsync(input)
                toast.success('Ticket allocated', {
                  description: `${input.ticketType} for ${input.seat}`,
                })
              } catch (error) {
                toast.error('Allocation failed', {
                  description: getErrorMessage(error),
                })
                throw error
              }
            }}
          />
        </CardContent>
      </Card>

      <Card className="border-border/60 bg-background/90">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <WalletCards className="size-5 text-lime-300" />
            Attendee receive
          </CardTitle>
          <CardDescription>Connect a wallet, sign the claim message, and mint the pass NFT.</CardDescription>
        </CardHeader>
        <CardContent>
          {account ? (
            <TicketGateClaimSection account={account} tickets={tickets} />
          ) : (
            <div className="grid gap-3">
              <Alert>
                <AlertCircle className="size-4" />
                <AlertDescription>Connect a wallet to sign the receive authorization.</AlertDescription>
              </Alert>
              <SolanaUiWalletDialog className="w-full" />
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/60 bg-background/90">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <BadgeCheck className="size-5 text-lime-300" />
            Door operations
          </CardTitle>
          <CardDescription>Mark a claimed ticket as admitted at the door.</CardDescription>
        </CardHeader>
        <CardContent>
          <TicketGateUiCheckInPanel
            checkInError={checkIn.error instanceof Error ? checkIn.error.message : undefined}
            isPending={checkIn.isPending}
            onCheckIn={async (ticketId) => {
              try {
                await checkIn.mutateAsync(ticketId)
                toast.success('Checked in', {
                  description: `Ticket ${ticketId.slice(0, 8)}… admitted`,
                })
              } catch (error) {
                toast.error('Check-in failed', {
                  description: getErrorMessage(error),
                })
                throw error
              }
            }}
            tickets={tickets}
          />
        </CardContent>
      </Card>

      <Card className="border-border/60 bg-background/90 lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CreditCard className="size-5 text-lime-300" />
            Activity log
          </CardTitle>
          <CardDescription>Recent allocation, claim, and check-in events.</CardDescription>
        </CardHeader>
        <CardContent>
          {snapshotQuery.isError ? (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>
                {snapshotQuery.error instanceof Error ? snapshotQuery.error.message : 'Snapshot load failed'}
              </AlertDescription>
            </Alert>
          ) : snapshotQuery.isLoading ? (
            <div className="text-sm text-muted-foreground">Loading live ticket snapshot…</div>
          ) : snapshotQuery.data?.audit.length ? (
            <div className="grid gap-2">
              {snapshotQuery.data.audit.slice(0, 8).map((entry) => (
                <div
                  className="flex flex-col gap-1 rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between"
                  key={entry.id}
                >
                  <div className="font-medium">{entry.action}</div>
                  <div className="text-muted-foreground">{entry.detail}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">
              No audit entries yet. Allocate a ticket to seed the flow.
            </div>
          )}
        </CardContent>
      </Card>
    </TicketGateUiShell>
  )
}

export { TicketGateFeature as Component }

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unknown error occurred'
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
      <div className="text-xs tracking-[0.14em] text-muted-foreground uppercase">{label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight">{value}</div>
    </div>
  )
}

function MintStatusPill({
  mint,
}: {
  mint?: {
    collectionAddress?: string
    executionMode: string
    ready: boolean
    status: string
  }
}) {
  if (!mint) {
    return <Badge variant="secondary">Loading mint</Badge>
  }

  if (!mint.ready) {
    return <Badge variant="destructive">Mint {mint.status.replaceAll('_', ' ')}</Badge>
  }

  return <Badge variant="secondary">Mint ready · {mint.executionMode}</Badge>
}

function TicketGateClaimSection({ account, tickets }: { account: UiWalletAccount; tickets: TicketGateTicket[] }) {
  const claim = useTicketGateClaim({ account })

  return (
    <TicketGateUiClaimPanel
      accountAddress={account.address}
      claimError={claim.error instanceof Error ? claim.error.message : undefined}
      isPending={claim.isPending}
      onClaim={async (input) => {
        try {
          await claim.mutateAsync(input)
          toast.success('Ticket claimed', {
            description: `Minted to ${account.address.slice(0, 8)}…`,
          })
        } catch (error) {
          toast.error('Claim failed', {
            description: getErrorMessage(error),
          })
          throw error
        }
      }}
      tickets={tickets}
    />
  )
}
