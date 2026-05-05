import { RadioTower } from 'lucide-react'
import { type ReactNode } from 'react'

import { type TicketGateEvent } from '@/ticketgate/data-access/ticketgate-api'

export function TicketGateUiShell({
  children,
  event,
  mintStatus,
}: {
  children: ReactNode
  event?: TicketGateEvent
  mintStatus: ReactNode
}) {
  return (
    <div className="min-h-full bg-[#080a0d] text-zinc-50">
      <section className="border-b border-lime-300/20 bg-[linear-gradient(160deg,#080a0d_0%,#101713_55%,#20120d_100%)] px-4 py-5">
        <div className="mx-auto flex max-w-6xl items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-lime-200 uppercase">
              <RadioTower className="size-4" />
              Live ticket gate
            </div>
            <h1 className="text-3xl font-black tracking-normal text-balance sm:text-5xl">
              {event?.name ?? 'EventGate'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-zinc-300">
              {event?.venue ?? 'Colmena Door A'} / organizer allocation, wallet-signed claim, and door check-in.
            </p>
          </div>
          <div className="shrink-0">{mintStatus}</div>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-4 lg:grid-cols-2">{children}</section>
    </div>
  )
}
