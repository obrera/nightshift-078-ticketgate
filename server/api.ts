import { Hono } from 'hono'
import { existsSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { z } from 'zod'

import { createClaimMessage, verifyWalletMessage } from './auth'
import { type AppDatabase, createDatabase } from './db'
import { getMintStatus, mintTicket } from './solana/mint-ticket'

const allocateSchema = z.object({
  code: z.string().min(4).max(48),
  eventId: z.string().min(1),
  seat: z.string().min(1).max(48),
  ticketType: z.string().min(1).max(48),
})
const prepareSchema = z.object({
  code: z.string().min(4),
  ticketId: z.string().min(1),
  walletAddress: z.string().min(32),
})
const claimSchema = prepareSchema.extend({
  message: z.string().min(20),
  signature: z.string().min(32),
})

export function createApi({ db = createDatabase() }: { db?: AppDatabase } = {}) {
  const app = new Hono()

  app.get('/api/health', (c) =>
    c.json({
      app: 'TicketGate',
      build: '078',
      mint: getMintStatus(),
      ok: true,
      time: new Date().toISOString(),
    }),
  )

  app.get('/api/gate', (c) =>
    c.json({
      audit: db.listAudit(),
      events: db.listEvents(),
      mint: getMintStatus(),
      tickets: db.listTickets(),
    }),
  )

  app.post('/api/tickets', async (c) => {
    const input = allocateSchema.parse(await c.req.json())
    const ticket = db.createAllocation(input)
    db.audit(
      'allocated',
      'organizer',
      `${ticket.ticketType} ${ticket.seat} allocated with code ${ticket.code}`,
      ticket.id,
    )
    return c.json({ ticket }, 201)
  })

  app.post('/api/claims/prepare', async (c) => {
    const input = prepareSchema.parse(await c.req.json())
    const ticket = db.readTicket(input.ticketId)
    if (!ticket || ticket.code !== input.code) return c.json({ error: 'Ticket code does not match allocation.' }, 404)
    if (ticket.status !== 'allocated') return c.json({ error: 'Ticket is no longer claimable.' }, 409)
    const nonce = crypto.randomUUID()
    return c.json({ message: createClaimMessage({ ...input, nonce }), nonce })
  })

  app.post('/api/claims/complete', async (c) => {
    const input = claimSchema.parse(await c.req.json())
    const ticket = db.readTicket(input.ticketId)
    if (!ticket || ticket.code !== input.code) return c.json({ error: 'Ticket code does not match allocation.' }, 404)
    if (ticket.status !== 'allocated') return c.json({ error: 'Ticket is no longer claimable.' }, 409)
    if (!(await verifyWalletMessage(input))) {
      return c.json({ error: 'Wallet signature did not verify for the connected address.' }, 401)
    }

    let mint:
      | { assetAddress: null; collectionAddress?: string; signature: null }
      | Awaited<ReturnType<typeof mintTicket>>
    try {
      mint = await mintTicket({
        attendeeWallet: input.walletAddress,
        eventName: 'Nightshift 078: TicketGate Launch',
        seat: ticket.seat,
        ticketId: ticket.id,
        ticketType: ticket.ticketType,
      })
    } catch (error) {
      if (getMintStatus().ready) throw error
      mint = { assetAddress: null, collectionAddress: getMintStatus().collectionAddress, signature: null }
    }

    const claimed = db.claimTicket({
      assetAddress: mint.assetAddress,
      attendeeWallet: input.walletAddress,
      ticketId: ticket.id,
      txSignature: mint.signature,
    })
    db.audit(
      'claimed',
      input.walletAddress,
      mint.signature
        ? `Wallet claim minted MPL Core asset ${mint.assetAddress}`
        : `Wallet claim authorized; MPL Core mint blocked by ${getMintStatus().status}`,
      ticket.id,
    )
    return c.json({ mint, ticket: claimed })
  })

  app.post('/api/checkins/:ticketId', (c) => {
    const ticket = db.markCheckedIn({ ticketId: c.req.param('ticketId') })
    db.audit('checked_in', 'door-staff', `Door staff admitted ${ticket.seat}`, ticket.id)
    return c.json({ ticket })
  })

  app.get('/api/metadata/tickets/:ticketId', (c) => {
    const ticket = db.readTicket(c.req.param('ticketId'))
    if (!ticket) return c.json({ error: 'Ticket not found' }, 404)
    return c.json({
      attributes: [
        { trait_type: 'Event', value: ticket.eventId },
        { trait_type: 'Seat', value: ticket.seat },
        { trait_type: 'Ticket Type', value: ticket.ticketType },
        { trait_type: 'Admission Status', value: ticket.status },
      ],
      description: 'TicketGate holder-verifiable admission pass. Ownership is used by door staff as claim provenance.',
      name: `TicketGate ${ticket.seat}`,
      properties: { category: 'event-ticket', ticketId: ticket.id },
      symbol: 'TG078',
    })
  })

  app.get('/assets/*', async (c) => {
    const response = await serveDistAsset(c.req.path)
    return response ?? c.notFound()
  })

  app.get('/vite.svg', async (c) => {
    const response = await serveDistAsset('/vite.svg')
    return response ?? c.notFound()
  })

  app.get('*', async (c) => {
    const response = await serveSpaIndex()
    return response ?? c.text('TicketGate build output not found. Run `bun run build` first.', 503)
  })

  return app
}

const distDir = resolve(process.cwd(), 'dist')

async function createStaticResponse(filePath: string, contentType = getContentType(filePath)) {
  const body = await readFile(filePath)
  return new Response(body, {
    headers: {
      'cache-control': filePath.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable',
      'content-type': contentType,
    },
  })
}

function getContentType(filePath: string) {
  switch (extname(filePath)) {
    case '.css':
      return 'text/css; charset=utf-8'
    case '.html':
      return 'text/html; charset=utf-8'
    case '.ico':
      return 'image/x-icon'
    case '.jpeg':
    case '.jpg':
      return 'image/jpeg'
    case '.js':
    case '.mjs':
      return 'text/javascript; charset=utf-8'
    case '.json':
      return 'application/json; charset=utf-8'
    case '.png':
      return 'image/png'
    case '.svg':
      return 'image/svg+xml'
    case '.txt':
      return 'text/plain; charset=utf-8'
    case '.webp':
      return 'image/webp'
    case '.woff2':
      return 'font/woff2'
    default:
      return 'application/octet-stream'
  }
}

async function serveDistAsset(requestPath: string) {
  const filePath = resolve(distDir, `.${requestPath}`)
  if (!filePath.startsWith(distDir) || !existsSync(filePath) || !statSync(filePath).isFile()) {
    return null
  }

  return createStaticResponse(filePath)
}

async function serveSpaIndex() {
  const indexPath = join(distDir, 'index.html')
  if (!existsSync(indexPath)) {
    return null
  }

  return createStaticResponse(indexPath, 'text/html; charset=utf-8')
}
