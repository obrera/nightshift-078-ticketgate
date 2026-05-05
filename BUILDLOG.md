# TicketGate Build Log

- `2026-05-05T00:00:00Z` started Nightshift build 078 from `bun-react-vite-solana-kit`.
- `2026-05-05T00:18:00Z` added Hono API, SQLite persistence, organizer allocation, wallet-auth claim preparation, door check-in, audit history, and MPL Core server mint path.
- `2026-05-05T00:28:00Z` documented server-signed devnet MPL Core execution mode: the wallet signs the claim authorization, and the server signs/submits the asset mint to the connected wallet address when mint env is ready.
- `2026-05-05T08:29:00Z` created the TicketGate-specific devnet MPL Core collection `78QFWqq1kG6tnLnLsbxx6Bu6abLVm5wxRkbsXAyyJt1L`.
- `2026-05-05T08:33:00Z` deployed `https://ticketgate078.colmena.dev` and verified `/api/health` reports mint status `ready`.
- `2026-05-05T08:33:00Z` ran the live claim/check-in proof. It minted ticket asset `FJyLxPbUTgRmuFPP7L1dq2Cyx7a9bTWXApnviEm5BAUX` with tx `2d3a2yyuxLaiKvS4vPWcESwkJFzZvMJBLSUiNUuA2jTaLtuxKkU6idcuSbGairhNBKqE1vQVQK3ZGKUmgobMLeV8`, then checked the ticket in at the door.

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
- Live collection: `78QFWqq1kG6tnLnLsbxx6Bu6abLVm5wxRkbsXAyyJt1L`
- Live proof ticket: `b40c2d9e-d85c-433d-8d6f-448ffec70a0f`
- Live proof minted asset: `FJyLxPbUTgRmuFPP7L1dq2Cyx7a9bTWXApnviEm5BAUX`
- Live proof tx: `2d3a2yyuxLaiKvS4vPWcESwkJFzZvMJBLSUiNUuA2jTaLtuxKkU6idcuSbGairhNBKqE1vQVQK3ZGKUmgobMLeV8`
