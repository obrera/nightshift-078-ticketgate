import { useMutation, useQueryClient } from '@tanstack/react-query'

import { ticketGateFetch, type TicketGateTicket } from '@/ticketgate/data-access/ticketgate-api'

export function useTicketGateCheckIn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ticketId: string) =>
      ticketGateFetch<{ ticket: TicketGateTicket }>(`/api/checkins/${ticketId}`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ticketgate-snapshot'] }),
  })
}
