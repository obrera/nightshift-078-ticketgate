import { generateKeyPairSigner, getBase64Decoder } from '@solana/kit'

const baseUrl = (process.env.TICKETGATE_LIVE_URL ?? 'https://ticketgate078.colmena.dev').replace(/\/$/, '')
const requireMint = process.env.TICKETGATE_REQUIRE_MINT !== '0'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: init?.body ? { 'content-type': 'application/json', ...init.headers } : init?.headers,
    ...init,
  })
  const body = (await response.json().catch(() => undefined)) as unknown
  if (!response.ok) throw new Error(`${path} failed with ${response.status}: ${JSON.stringify(body)}`)
  return body as T
}

const health = await request<{ mint: { ready: boolean; status: string } }>('/api/health')
const attendee = await generateKeyPairSigner()
const allocation = await request<{ ticket: { code: string; id: string; status: string } }>('/api/tickets', {
  body: JSON.stringify({
    code: `TG-LIVE-${Date.now()}`,
    eventId: 'event-nightshift-078',
    seat: 'Live Proof Lane',
    ticketType: 'Live proof pass',
  }),
  method: 'POST',
})
const prepared = await request<{ message: string; nonce: string }>('/api/claims/prepare', {
  body: JSON.stringify({
    code: allocation.ticket.code,
    ticketId: allocation.ticket.id,
    walletAddress: attendee.address,
  }),
  method: 'POST',
})
const [messageSignature] = await attendee.signMessages([
  { content: new TextEncoder().encode(prepared.message), signatures: {} },
])
const signatureBytes = messageSignature[attendee.address]
if (!signatureBytes) throw new Error('Generated live proof signer did not produce a message signature.')

const claimed = await request<{
  mint: { assetAddress: null | string; explorerAssetUrl?: string; explorerTxUrl?: string; signature: null | string }
  ticket: { attendeeWallet: string; id: string; status: string; txSignature: null | string }
}>('/api/claims/complete', {
  body: JSON.stringify({
    code: allocation.ticket.code,
    message: prepared.message,
    signature: getBase64Decoder().decode(signatureBytes),
    ticketId: allocation.ticket.id,
    walletAddress: attendee.address,
  }),
  method: 'POST',
})

if (requireMint && !claimed.mint.signature) {
  throw new Error(
    `Live claim/check-in path works, but MPL Core mint did not produce a transaction: ${health.mint.status}`,
  )
}

const checkedIn = await request<{
  attributeUpdate: { explorerTxUrl?: string; signature: string } | null
  ticket: { id: string; status: string }
}>(`/api/checkins/${allocation.ticket.id}`, { method: 'POST' })

if (requireMint && !checkedIn.attributeUpdate?.signature) {
  throw new Error('Live check-in did not produce an MPL Core checked_in attribute transaction.')
}

const metadata = await request<{
  attributes: Array<{ trait_type: string; value: string }>
  image: string
}>(`/api/metadata/tickets/${allocation.ticket.id}`)
if (metadata.image.endsWith('/api/metadata/ticket.svg')) {
  throw new Error('Ticket metadata still points at the generic static image.')
}
const imageResponse = await fetch(metadata.image)
if (!imageResponse.ok) throw new Error(`Ticket image failed with ${imageResponse.status}: ${metadata.image}`)
const image = await imageResponse.text()
if (!image.includes('CHECKED IN')) throw new Error('Ticket image does not reflect checked-in state.')

console.log(
  JSON.stringify(
    {
      attendeeWallet: attendee.address,
      attributeUpdateTxSignature: checkedIn.attributeUpdate?.signature ?? null,
      attributeUpdateTxUrl: checkedIn.attributeUpdate?.explorerTxUrl ?? null,
      baseUrl,
      checkedInStatus: checkedIn.ticket.status,
      claimedStatus: claimed.ticket.status,
      healthMintStatus: health.mint.status,
      imageReflectsStatus: image.includes('CHECKED IN'),
      metadataAdmissionStatus: metadata.attributes.find((attribute) => attribute.trait_type === 'Admission Status')
        ?.value,
      metadataImage: metadata.image,
      mintedAsset: claimed.mint.assetAddress,
      ticketId: allocation.ticket.id,
      txSignature: claimed.mint.signature,
      txUrl: claimed.mint.explorerTxUrl ?? null,
    },
    null,
    2,
  ),
)
