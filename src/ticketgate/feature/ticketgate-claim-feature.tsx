import { type UiWalletAccount } from '@wallet-ui/react'

import { type TicketGateTicket } from '@/ticketgate/data-access/ticketgate-api'
import { useTicketGateClaim } from '@/ticketgate/data-access/use-ticketgate-claim'
import { TicketGateUiClaimPanel } from '@/ticketgate/ui/ticketgate-ui-claim-panel'

export function TicketGateClaimFeature({
  account,
  tickets,
}: {
  account: UiWalletAccount
  tickets: TicketGateTicket[]
}) {
  const claim = useTicketGateClaim({ account })

  return (
    <TicketGateUiClaimPanel
      accountAddress={account.address}
      claimError={claim.error?.message}
      isPending={claim.isPending}
      onClaim={(input) => claim.mutateAsync(input)}
      tickets={tickets}
    />
  )
}
