import { generateKeyPairSigner, getBase64Decoder } from '@solana/kit'

import { createApi } from '../server/api'
import { createDatabase } from '../server/db'

const dbPath = process.env.TICKETGATE_DB_PATH ?? '/tmp/ticketgate-proof.sqlite'
const app = createApi({ db: createDatabase(dbPath) })

async function request(path: string, init?: RequestInit) {
  const response = await app.request(path, init)
  const body = (await response.json()) as unknown
  if (!response.ok) throw new Error(`${path} failed: ${JSON.stringify(body)}`)
  return body
}

const allocation = (await request('/api/tickets', {
  body: JSON.stringify({
    code: `TG-PROOF-${Date.now()}`,
    eventId: 'event-nightshift-078',
    seat: 'Proof Lane',
    ticketType: 'Proof pass',
  }),
  headers: { 'content-type': 'application/json' },
  method: 'POST',
})) as { ticket: { code: string; id: string; seat: string; status: string } }
const health = (await request('/api/health')) as { mint: { ready: boolean; status: string } }
const attendee = await generateKeyPairSigner()
const prepared = (await request('/api/claims/prepare', {
  body: JSON.stringify({
    code: allocation.ticket.code,
    ticketId: allocation.ticket.id,
    walletAddress: attendee.address,
  }),
  headers: { 'content-type': 'application/json' },
  method: 'POST',
})) as { message: string; nonce: string }
const [messageSignature] = await attendee.signMessages([
  { content: new TextEncoder().encode(prepared.message), signatures: {} },
])
const signatureBytes = messageSignature[attendee.address]
if (!signatureBytes) throw new Error('Generated proof signer did not produce a message signature.')

const claimed = (await request('/api/claims/complete', {
  body: JSON.stringify({
    code: allocation.ticket.code,
    message: prepared.message,
    signature: getBase64Decoder().decode(signatureBytes),
    ticketId: allocation.ticket.id,
    walletAddress: attendee.address,
  }),
  headers: { 'content-type': 'application/json' },
  method: 'POST',
})) as {
  mint: { assetAddress: null | string; explorerAssetUrl?: string; explorerTxUrl?: string; signature: null | string }
  ticket: { attendeeWallet: string; id: string; status: string; txSignature: null | string }
}
const checkedIn = (await request(`/api/checkins/${allocation.ticket.id}`, { method: 'POST' })) as {
  attributeUpdate: { explorerTxUrl?: string; signature: string } | null
  ticket: { id: string; status: string }
}
const metadata = (await request(`/api/metadata/tickets/${allocation.ticket.id}`)) as {
  attributes: Array<{ trait_type: string; value: string }>
  image: string
}
const imageResponse = await app.request(`/api/metadata/tickets/${allocation.ticket.id}/image.svg`)
if (!imageResponse.ok) throw new Error(`Ticket image failed: ${imageResponse.status}`)
const image = await imageResponse.text()
if (!image.includes('CHECKED IN')) throw new Error('Ticket image does not reflect checked-in state.')
if (metadata.image.endsWith('/api/metadata/ticket.svg')) {
  throw new Error('Ticket metadata still points at the generic static image.')
}
const snapshot = (await request('/api/gate')) as { audit: unknown[]; tickets: unknown[] }

console.log(
  JSON.stringify(
    {
      allocatedTicketId: allocation.ticket.id,
      attendeeWallet: attendee.address,
      attributeUpdateSignature: checkedIn.attributeUpdate?.signature ?? null,
      auditEntries: snapshot.audit.length,
      checkedInStatus: checkedIn.ticket.status,
      claimedStatus: claimed.ticket.status,
      imageReflectsStatus: image.includes('CHECKED IN'),
      metadataAdmissionStatus: metadata.attributes.find((attribute) => attribute.trait_type === 'Admission Status')
        ?.value,
      metadataImage: metadata.image,
      mintedAsset: claimed.mint.assetAddress,
      mintExplorer: claimed.mint.explorerTxUrl ?? null,
      mintStatus: health.mint.status,
      runtimeMintPath: health.mint.ready ? 'mint_attempted_on_claim_complete' : 'claim_complete_mint_blocked_by_env',
      ticketsSeen: snapshot.tickets.length,
      txSignature: claimed.mint.signature,
    },
    null,
    2,
  ),
)
