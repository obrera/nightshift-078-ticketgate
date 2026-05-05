import { address, assertIsAddress, getAddressEncoder, getBase64Encoder } from '@solana/kit'

export function createClaimMessage(args: { code: string; nonce: string; ticketId: string; walletAddress: string }) {
  return [
    'TicketGate claim authorization',
    `ticket=${args.ticketId}`,
    `code=${args.code}`,
    `wallet=${args.walletAddress}`,
    `nonce=${args.nonce}`,
  ].join('\n')
}

export async function verifyWalletMessage(args: { message: string; signature: string; walletAddress: string }) {
  assertIsAddress(args.walletAddress)
  const signature = Uint8Array.from(getBase64Encoder().encode(args.signature))
  const publicKeyBytes = Uint8Array.from(getAddressEncoder().encode(address(args.walletAddress)))
  const publicKey = await crypto.subtle.importKey('raw', publicKeyBytes, 'Ed25519', false, ['verify'])
  return crypto.subtle.verify('Ed25519', publicKey, signature, new TextEncoder().encode(args.message))
}
