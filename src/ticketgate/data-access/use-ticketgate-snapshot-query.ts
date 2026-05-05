import { useQuery } from '@tanstack/react-query'

import { ticketGateFetch, type TicketGateSnapshot } from '@/ticketgate/data-access/ticketgate-api'

export function useTicketGateSnapshotQuery() {
  return useQuery({
    queryFn: () => ticketGateFetch<TicketGateSnapshot>('/api/gate'),
    queryKey: ['ticketgate-snapshot'],
  })
}
