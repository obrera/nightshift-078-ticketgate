import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/core/ui/card'

export function AboutFeature() {
  return (
    <div className="flex h-full w-full flex-1 flex-col items-center justify-center">
      <Card className="max-w-3xl border-border/60">
        <CardHeader className="gap-2">
          <CardTitle className="text-xl font-semibold tracking-tight">EventGate</CardTitle>
          <CardDescription className="max-w-2xl text-sm/6">
            EventGate is the Nightshift 078 ticketing demo. It combines organizer allocations, attendee wallet claims,
            and door check-ins into one live Solana flow.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border/60 bg-muted/20 p-4">
            <div className="text-sm font-medium">Organizer allocations</div>
            <div className="mt-1 text-xs/relaxed text-muted-foreground">
              Allocate seats, issue claim codes, and mint passes against a seeded devnet collection.
            </div>
          </div>
          <div className="rounded-lg border border-border/60 bg-muted/20 p-4">
            <div className="text-sm font-medium">Wallet-signed claims</div>
            <div className="mt-1 text-xs/relaxed text-muted-foreground">
              Attendees sign the receive authorization before the server mints a pass NFT to their connected wallet.
            </div>
          </div>
          <div className="rounded-lg border border-border/60 bg-muted/20 p-4">
            <div className="text-sm font-medium">Door verification</div>
            <div className="mt-1 text-xs/relaxed text-muted-foreground">
              Staff can inspect the manifest, mark check-ins, and audit the live ticket state from one screen.
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export { AboutFeature as Component }
