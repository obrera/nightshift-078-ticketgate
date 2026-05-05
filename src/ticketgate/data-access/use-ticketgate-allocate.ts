import { useMutation, useQueryClient } from '@tanstack/react-query'

import { ticketGateFetch, type TicketGateTicket } from '@/ticketgate/data-access/ticketgate-api'

export function useTicketGateAllocate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { code: string; eventId: string; seat: string; ticketType: string }) =>
      ticketGateFetch<{ ticket: TicketGateTicket }>('/api/tickets', { body: JSON.stringify(input), method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ticketgate-snapshot'] }),
  })
}
