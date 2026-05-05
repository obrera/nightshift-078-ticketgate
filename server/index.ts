import { createApi } from './api'

const port = Number(process.env.PORT ?? 3000)

Bun.serve({
  fetch: createApi().fetch,
  port,
})

console.log(`TicketGate listening on http://localhost:${port}`)
