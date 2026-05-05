export interface TicketGateAudit {
  action: string
  actor: string
  createdAt: string
  detail: string
  id: number
  ticketId: null | string
}

export interface TicketGateEvent {
  capacity: number
  doorsOpenAt: string
  id: string
  name: string
  venue: string
}

export interface TicketGateSnapshot {
  audit: TicketGateAudit[]
  events: TicketGateEvent[]
  mint: {
    collectionAddress?: string
    executionMode: string
    ready: boolean
    status: string
  }
  tickets: TicketGateTicket[]
}

export interface TicketGateTicket {
  assetAddress: null | string
  attendeeWallet: null | string
  claimedAt: null | string
  code: string
  eventId: string
  id: string
  issuedAt: string
  seat: string
  status: 'allocated' | 'checked_in' | 'claimed'
  ticketType: string
  txSignature: null | string
}

export async function ticketGateFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    headers: init?.body ? { 'content-type': 'application/json', ...init.headers } : init?.headers,
    ...init,
  })
  if (!response.ok) {
    const body = (await response.json().catch(() => undefined)) as { error?: string } | undefined
    throw new Error(body?.error ?? `Request failed with ${response.status}`)
  }
  return response.json() as Promise<T>
}
