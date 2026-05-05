import { type Address, getBase64Decoder } from '@solana/kit'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type ReadonlyUint8Array, type UiWalletAccount, useWalletAccountMessageSigner } from '@wallet-ui/react'

import { ticketGateFetch, type TicketGateTicket } from '@/ticketgate/data-access/ticketgate-api'

export function useTicketGateClaim({ account }: { account: UiWalletAccount }) {
  const messageSigner = useWalletAccountMessageSigner(account)
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: { code: string; ticketId: string }) => {
      const prepared = await ticketGateFetch<{ message: string; nonce: string }>('/api/claims/prepare', {
        body: JSON.stringify({ ...input, walletAddress: account.address }),
        method: 'POST',
      })
      const [result] = await messageSigner.modifyAndSignMessages([
        { content: new TextEncoder().encode(prepared.message), signatures: {} },
      ])
      const signature = result?.signatures[account.address as Address]
      if (!signature) throw new Error('Wallet signed but did not return a signature for the active account.')
      return ticketGateFetch<{
        mint: {
          assetAddress: null | string
          explorerAssetUrl?: string
          explorerTxUrl?: string
          signature: null | string
        }
        ticket: TicketGateTicket
      }>('/api/claims/complete', {
        body: JSON.stringify({
          ...input,
          message: prepared.message,
          signature: getBase64Decoder().decode(signature as ReadonlyUint8Array),
          walletAddress: account.address,
        }),
        method: 'POST',
      })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ticketgate-snapshot'] }),
  })
}
