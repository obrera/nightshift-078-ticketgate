# EventGate

Nightshift 078 EventGate is a Solana ticketing demo for organizer allocations, attendee wallet-signed claims, and door check-ins.

## What it does

- Allocates seeded event tickets from the organizer screen
- Requires the attendee to sign a receive authorization before minting the pass
- Mints a devnet MPL Core ticket NFT when minting is configured
- Lets door staff mark claimed tickets as admitted
- Keeps the live manifest, audit trail, and mint status in SQLite

## Development

```bash
bun install
bun run dev
bun run start
```

Run `bun run dev` for the Vite UI and `bun run start` for the API/static server in a second terminal.

## Verification

```bash
bun run proof
bun run build
bun run lint
bun run check-types
```

`bun run proof:live` checks the deployed mint endpoint when `TICKETGATE_LIVE_URL` is set.
