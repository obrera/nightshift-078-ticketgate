# TicketGate

Nightshift build 078. TicketGate is a dark-mode event ticket gate for organizer allocations, attendee wallet-authenticated ticket claims, door-staff verification/check-in, and audit history.

Live target: https://ticketgate078.colmena.dev

## Capabilities

- Organizer allocation: create claim codes, ticket types, and seats/lanes for the seeded event.
- Attendee receive: connect with `@wallet-ui/react`, sign a claim authorization, and receive the ticket to the connected wallet when minting is configured.
- Door verification: door staff sees claimed tickets, holder provenance, and marks check-in.
- Audit history: allocation, claim/mint status, and check-in events persist in SQLite.

## Runtime

- Frontend: React, Vite, Tailwind, wallet-ui.
- Backend: Hono running on Bun.
- Persistence: `bun:sqlite`, defaulting to `data/ticketgate.sqlite`.
- Solana: `@solana/kit` plus `@obrera/mpl-core-kit-lib@0.0.2`.

The app does not directly import or depend on `@solana/web3.js`, `@solana/wallet-adapter-*`, `@wallet-standard/*`, Buffer polyfills, or `@solana-mobile/wallet-standard-mobile`.

## Environment

- `TICKETGATE_DB_PATH`: SQLite path, defaults to `data/ticketgate.sqlite`.
- `TICKETGATE_PUBLIC_BASE_URL`: public URL used for MPL Core metadata URIs.
- `TICKETGATE_COLLECTION_ADDRESS`: devnet MPL Core collection.
- `TICKETGATE_DEVNET_SIGNER_KEYPAIR`: signer keypair path, JSON array, comma list, or `base64:value`.
- `TICKETGATE_DEVNET_RPC_URL`: optional devnet RPC URL.
- `TICKETGATE_DEVNET_WS_URL`: optional devnet websocket URL.

## Local Verification

```bash
bun install
bun run lint
bun run check-types
bun run build
bun run proof
rg "@solana/web3\\.js|@solana/wallet-adapter|@wallet-standard|Buffer|@solana-mobile/wallet-standard-mobile|solana-mobile-wallet-adapter" src server scripts package.json Dockerfile
```

`bun run proof` exercises the same API path used by the UI: allocation, claim prepare, Solana Kit message signing, claim complete, and check-in.

## Deployment

The `Dockerfile` uses `oven/bun:1.3.12`. The container serves the built frontend from the Hono backend and stores SQLite data on `/data`.

Health:

```bash
curl -fsS https://ticketgate078.colmena.dev/api/health
```
