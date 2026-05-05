import { fetchMaybeCollectionV1, getCreateV2Instruction } from '@obrera/mpl-core-kit-lib'
import {
  address,
  appendTransactionMessageInstructions,
  assertIsAddress,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  createSolanaRpcSubscriptions,
  createTransactionMessage,
  devnet,
  generateKeyPairSigner,
  getBase64Encoder,
  getSignatureFromTransaction,
  pipe,
  sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from '@solana/kit'
import { readFile } from 'node:fs/promises'

import { getEnv, getPublicBaseUrl } from '../env'

const defaultRpcUrl = 'https://api.devnet.solana.com'
const defaultWsUrl = 'wss://api.devnet.solana.com'

export function getMintStatus() {
  const collectionAddress = getEnv('TICKETGATE_COLLECTION_ADDRESS')
  const publicBaseUrl = getPublicBaseUrl()
  const signerConfigured = Boolean(getEnv('TICKETGATE_DEVNET_SIGNER_KEYPAIR'))
  const ready = Boolean(collectionAddress && signerConfigured && publicBaseUrl)
  return {
    collectionAddress,
    collectionConfigured: Boolean(collectionAddress),
    executionMode: 'server-signed-devnet-mpl-core-ticket-claim',
    publicBaseUrl,
    ready,
    signerConfigured,
    status: ready ? 'ready' : !signerConfigured ? 'missing_signer' : 'missing_collection',
  }
}

export async function mintTicket(args: {
  attendeeWallet: string
  eventName: string
  seat: string
  ticketId: string
  ticketType: string
}) {
  assertIsAddress(args.attendeeWallet)
  const config = await getMintConfig()
  const rpc = createSolanaRpc(devnet(config.rpcUrl))
  const rpcSubscriptions = createSolanaRpcSubscriptions(devnet(config.wsUrl))
  const collectionAddress = address(config.collectionAddress)
  const collection = await fetchMaybeCollectionV1(rpc, collectionAddress)
  if (!collection.exists) {
    throw new Error('Configured MPL Core ticket collection address does not exist on devnet.')
  }

  const assetSigner = await generateKeyPairSigner()
  const latestBlockhash = (await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()).value
  const sendAndConfirmTransaction = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })
  const uri = `${config.publicBaseUrl.replace(/\/$/, '')}/api/metadata/tickets/${args.ticketId}`
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (current) => setTransactionMessageFeePayerSigner(config.signer, current),
    (current) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, current),
    (current) =>
      appendTransactionMessageInstructions(
        [
          getCreateV2Instruction({
            asset: assetSigner,
            authority: config.signer,
            collection: collectionAddress,
            name: `TicketGate: ${args.seat}`.slice(0, 32),
            owner: address(args.attendeeWallet),
            payer: config.signer,
            uri,
          }),
        ],
        current,
      ),
  )
  const transaction = await signTransactionMessageWithSigners(message)
  await sendAndConfirmTransaction(transaction as Parameters<typeof sendAndConfirmTransaction>[0], {
    commitment: 'confirmed',
  })
  const signature = getSignatureFromTransaction(transaction as Parameters<typeof getSignatureFromTransaction>[0])
  return {
    assetAddress: assetSigner.address,
    collectionAddress: config.collectionAddress,
    explorerAssetUrl: explorerUrl('address', assetSigner.address),
    explorerTxUrl: explorerUrl('tx', signature),
    signature,
  }
}

function explorerUrl(kind: 'address' | 'tx', value: string): string {
  return `https://explorer.solana.com/${kind}/${value}?cluster=devnet`
}

async function getMintConfig() {
  const status = getMintStatus()
  if (!status.ready || !status.collectionAddress) {
    throw new Error(`Ticket minting is not ready: ${status.status}.`)
  }
  return {
    collectionAddress: status.collectionAddress,
    publicBaseUrl: status.publicBaseUrl,
    rpcUrl: getEnv('TICKETGATE_DEVNET_RPC_URL') ?? defaultRpcUrl,
    signer: await createKeyPairSignerFromBytes(await loadSecretKey(getEnv('TICKETGATE_DEVNET_SIGNER_KEYPAIR')!), false),
    wsUrl: getEnv('TICKETGATE_DEVNET_WS_URL') ?? defaultWsUrl,
  }
}

async function loadSecretKey(raw: string): Promise<Uint8Array> {
  if (raw.startsWith('/') || raw.startsWith('./') || raw.startsWith('../') || raw.endsWith('.json')) {
    return parseSecretKey(await readFile(raw, 'utf8'))
  }
  return parseSecretKey(raw)
}

function parseSecretKey(raw: string): Uint8Array {
  const normalized = raw.trim()
  if (normalized.startsWith('base64:')) {
    return Uint8Array.from(getBase64Encoder().encode(normalized.slice(7)))
  }
  if (normalized.startsWith('[') && normalized.endsWith(']')) {
    return Uint8Array.from(JSON.parse(normalized) as number[])
  }
  if (normalized.includes(',')) {
    return Uint8Array.from(normalized.split(',').map((value) => Number(value.trim())))
  }
  throw new Error('TICKETGATE_DEVNET_SIGNER_KEYPAIR must be a keypair path, JSON array, comma list, or base64:value.')
}
