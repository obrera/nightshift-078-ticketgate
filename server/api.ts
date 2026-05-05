import { Hono } from 'hono'
import { existsSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { z } from 'zod'

import { createClaimMessage, verifyWalletMessage } from './auth'
import { type AppDatabase, createDatabase } from './db'
import { getPublicBaseUrl } from './env'
import { getMintStatus, mintTicket, updateTicketAdmissionAttributes } from './solana/mint-ticket'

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

  app.post('/api/checkins/:ticketId', async (c) => {
    const ticketId = c.req.param('ticketId')
    const beforeCheckIn = db.readTicket(ticketId)
    if (!beforeCheckIn) return c.json({ error: 'Ticket not found' }, 404)
    if (beforeCheckIn.status !== 'claimed') {
      return c.json({ error: 'Ticket must be claimed before it can be checked in.' }, 409)
    }

    const checkedInAt = new Date().toISOString()
    const attributeUpdate =
      beforeCheckIn.assetAddress && getMintStatus().ready
        ? await updateTicketAdmissionAttributes({
            assetAddress: beforeCheckIn.assetAddress,
            checkedInAt,
            eventName: 'Nightshift 078: TicketGate Launch',
            seat: beforeCheckIn.seat,
            ticketId: beforeCheckIn.id,
            ticketType: beforeCheckIn.ticketType,
          })
        : null

    const ticket = db.markCheckedIn({ ticketId })
    db.audit(
      'checked_in',
      'door-staff',
      attributeUpdate?.signature
        ? `Door staff admitted ${ticket.seat}; MPL Core checked_in attribute ${attributeUpdate.signature}`
        : `Door staff admitted ${ticket.seat}`,
      ticket.id,
    )
    return c.json({ attributeUpdate, checkedInAt, ticket })
  })

  app.get('/api/metadata/tickets/:ticketId/image.svg', (c) => {
    const ticket = db.readTicket(c.req.param('ticketId'))
    if (!ticket) return c.json({ error: 'Ticket not found' }, 404)
    return c.body(renderTicketSvg(ticket), 200, { 'content-type': 'image/svg+xml; charset=utf-8' })
  })

  app.get('/api/metadata/tickets/:ticketId', (c) => {
    const ticket = db.readTicket(c.req.param('ticketId'))
    if (!ticket) return c.json({ error: 'Ticket not found' }, 404)
    const baseUrl = getPublicBaseUrl()
    return c.json({
      attributes: [
        { trait_type: 'Event', value: ticket.eventId },
        { trait_type: 'Seat', value: ticket.seat },
        { trait_type: 'Ticket Type', value: ticket.ticketType },
        { trait_type: 'Admission Status', value: ticket.status },
      ],
      description: 'TicketGate holder-verifiable admission pass. Ownership is used by door staff as claim provenance.',
      external_url: baseUrl,
      image: `${baseUrl}/api/metadata/tickets/${ticket.id}/image.svg`,
      name: `TicketGate ${ticket.seat}`,
      properties: { category: 'event-ticket', ticketId: ticket.id },
      symbol: 'TG078',
    })
  })

  app.get('/api/metadata/collection.json', (c) => {
    const baseUrl = getPublicBaseUrl()
    return c.json({
      description:
        'TicketGate devnet collection for holder-verifiable event tickets, organizer allocation, wallet-signed claims, and door-staff admission proof.',
      external_url: baseUrl,
      image: `${baseUrl}/api/metadata/ticket.svg`,
      name: 'TicketGate 078 Event Tickets',
      properties: { build: '078', category: 'event-ticket', product: 'TicketGate' },
      symbol: 'TG078',
    })
  })

  app.get('/api/metadata/ticket.svg', (c) =>
    c.body(renderTicketSvg(), 200, { 'content-type': 'image/svg+xml; charset=utf-8' }),
  )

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

function escapeSvg(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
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

function renderTicketSvg(ticket?: {
  seat: string
  status: 'allocated' | 'checked_in' | 'claimed'
  ticketType: string
}) {
  const admitted = ticket?.status === 'checked_in'
  const accent = admitted ? '#9bff2a' : '#61f7c4'
  const statusLabel = admitted ? 'CHECKED IN' : ticket?.status === 'claimed' ? 'CLAIMED' : 'ADMISSION PASS'
  const seat = ticket?.seat ? `seat ${ticket.seat}` : 'wallet-signed claim'
  const ticketType = ticket?.ticketType ?? 'holder-verifiable entry'
  const auditLine = admitted ? 'checked-in attribute live' : 'door check-in audit'

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200" role="img" aria-labelledby="title desc">
  <title id="title">TicketGate Event Ticket</title>
  <desc id="desc">A dark event admission ticket with a Solana holder verification mark.</desc>
  <rect width="1200" height="1200" fill="#070b13"/>
  <path d="M186 314c0-44 36-80 80-80h668c44 0 80 36 80 80v80c-55 0-100 45-100 100s45 100 100 100v292c0 44-36 80-80 80H266c-44 0-80-36-80-80V594c55 0 100-45 100-100s-45-100-100-100v-80Z" fill="#101827" stroke="${accent}" stroke-width="12"/>
  <path d="M386 234v732" stroke="#2f465d" stroke-width="8" stroke-dasharray="28 28"/>
  <text x="448" y="416" fill="#e9f4ff" font-family="Inter, Arial, sans-serif" font-size="78" font-weight="800">TicketGate</text>
  <text x="448" y="506" fill="${accent}" font-family="Inter, Arial, sans-serif" font-size="42" font-weight="700">${escapeSvg(statusLabel)}</text>
  <text x="448" y="642" fill="#9fb3c8" font-family="Inter, Arial, sans-serif" font-size="34">${escapeSvg(seat)}</text>
  <text x="448" y="704" fill="#9fb3c8" font-family="Inter, Arial, sans-serif" font-size="34">${escapeSvg(ticketType)}</text>
  <text x="448" y="766" fill="#9fb3c8" font-family="Inter, Arial, sans-serif" font-size="34">${escapeSvg(auditLine)}</text>
  <circle cx="274" cy="748" r="64" fill="${accent}"/>
  <path d="m236 750 26 27 55-66" fill="none" stroke="#070b13" stroke-linecap="round" stroke-linejoin="round" stroke-width="20"/>
</svg>`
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
