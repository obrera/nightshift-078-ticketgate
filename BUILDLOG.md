# TicketGate Build Log

- `2026-05-05T00:00:00Z` started Nightshift build 078 from `bun-react-vite-solana-kit`.
- `2026-05-05T00:18:00Z` added Hono API, SQLite persistence, organizer allocation, wallet-auth claim preparation, door check-in, audit history, and MPL Core server mint path.
- `2026-05-05T00:28:00Z` documented server-signed devnet MPL Core execution mode: the wallet signs the claim authorization, and the server signs/submits the asset mint to the connected wallet address when mint env is ready.

## Metadata

- Model: GPT-5 Codex
- Build: 078
- Project: TicketGate
- Use case: event ticketing; MPL Core ownership is holder-verifiable admission and claim provenance.
- Repo target: https://github.com/obrera/nightshift-078-ticketgate
- Live target: https://ticketgate078.colmena.dev

## Scorecard

- Mobile/kiosk event-door shell: implemented
- Organizer ticket allocation: implemented
- Attendee wallet-auth claim flow: implemented with `@wallet-ui/react` message signing
- Door-staff verification/check-in: implemented
- Audit/issue history: implemented
- Backend/API: Hono
- Durable persistence: SQLite via `better-sqlite3`
- MPL Core helper dependency: `@obrera/mpl-core-kit-lib`
- Mint path: server-signed devnet MPL Core asset mint after wallet claim authorization
- Forbidden source imports: no direct `@solana/web3.js`, `@solana/wallet-adapter-react`, `@wallet-standard/*`, or Node `Buffer` in app/server code

## Proof Artifacts

- Local proof command: `bun run proof`
- Live readiness command: `curl -fsS https://ticketgate078.colmena.dev/api/health`
- Live mint proof: requires `TICKETGATE_COLLECTION_ADDRESS` and `TICKETGATE_DEVNET_SIGNER_KEYPAIR` on the deployment plus a wallet-signed claim from the UI.
