import { getCreateCollectionV2Instruction } from '@obrera/mpl-core-kit-lib'
import {
  appendTransactionMessageInstructions,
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

function requireEnv(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(`${name} is required.`)
  }
  return value
}

const publicBaseUrl = requireEnv('TICKETGATE_PUBLIC_BASE_URL').replace(/\/$/, '')
const signer = await createKeyPairSignerFromBytes(
  await loadSecretKey(requireEnv('TICKETGATE_DEVNET_SIGNER_KEYPAIR')),
  false,
)
const collection = await generateKeyPairSigner()
const rpcUrl = process.env.TICKETGATE_DEVNET_RPC_URL ?? 'https://api.devnet.solana.com'
const wsUrl = process.env.TICKETGATE_DEVNET_WS_URL ?? 'wss://api.devnet.solana.com'
const rpc = createSolanaRpc(devnet(rpcUrl))
const rpcSubscriptions = createSolanaRpcSubscriptions(devnet(wsUrl))
const latestBlockhash = (await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()).value
const sendAndConfirmTransaction = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })

const message = pipe(
  createTransactionMessage({ version: 0 }),
  (current) => setTransactionMessageFeePayerSigner(signer, current),
  (current) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, current),
  (current) =>
    appendTransactionMessageInstructions(
      [
        getCreateCollectionV2Instruction({
          collection,
          name: 'TicketGate 078 Event Tickets',
          payer: signer,
          updateAuthority: signer.address,
          uri: `${publicBaseUrl}/api/metadata/collection.json`,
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

console.log(
  JSON.stringify(
    {
      collectionAddress: collection.address,
      explorerCollectionUrl: `https://explorer.solana.com/address/${collection.address}?cluster=devnet`,
      explorerTxUrl: `https://explorer.solana.com/tx/${signature}?cluster=devnet`,
      signature,
    },
    null,
    2,
  ),
)
