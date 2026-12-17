import { createPublicClient, decodeFunctionData, erc20Abi, http, parseEventLogs, type Hash } from 'viem'
import { getChain, getUsdc } from '../src/onchain-facts'
import type { Invoice } from './store'

export const CHAIN_ID = 5042002
const COMPASS_CHAIN = 'Arc_Testnet'
/** Chain clocks and the sandbox clock can drift a little; allow this much skew. */
const CLOCK_SKEW_MS = 120_000

function resolveRpcUrl(): string {
  const override = process.env[`RPC_URL_${COMPASS_CHAIN}`]
  if (override) return override
  const proxyChains = (process.env.RPC_PROXY_CHAINS || '').split(',')
  if (process.env.RPC_PROXY_BASE_URL && proxyChains.includes(COMPASS_CHAIN)) {
    return `${process.env.RPC_PROXY_BASE_URL}/api/rpc/${COMPASS_CHAIN}?_rpc_token=${process.env.RPC_PROXY_TOKEN}`
  }
  const chain = getChain(CHAIN_ID)
  if (!chain) throw new Error('Arc Testnet is missing from the onchain registry')
  return chain.rpcUrls[0]
}

const client = createPublicClient({ transport: http(resolveRpcUrl()) })

export type VerifyResult =
  | { ok: true; payer: string }
  | { ok: false; reason: string; retryable: boolean }

export async function verifyPayment(invoice: Invoice, txHash: Hash): Promise<VerifyResult> {
  const usdc = getUsdc(CHAIN_ID)
  if (!usdc) return { ok: false, reason: 'USDC is not configured for this chain', retryable: false }
  const usdcAddress = usdc.address.toLowerCase()
  const merchant = invoice.merchant.toLowerCase()
  const wanted = BigInt(invoice.amountRaw)

  let receipt
  try {
    receipt = await client.getTransactionReceipt({ hash: txHash })
  } catch {
    return { ok: false, reason: 'Transaction not found on Arc Testnet yet', retryable: true }
  }
  if (receipt.status !== 'success') {
    return { ok: false, reason: 'That transaction reverted onchain', retryable: false }
  }

  const block = await client.getBlock({ blockNumber: receipt.blockNumber })
  if (Number(block.timestamp) * 1000 < invoice.createdAt - CLOCK_SKEW_MS) {
    return { ok: false, reason: 'That transfer happened before this invoice existed', retryable: false }
  }

  const transfers = parseEventLogs({ abi: erc20Abi, eventName: 'Transfer', logs: receipt.logs })
  const match = transfers.find(
    (log) => log.address.toLowerCase() === usdcAddress && log.args.to.toLowerCase() === merchant && log.args.value >= wanted,
  )
  if (match) return { ok: true, payer: match.args.from }

  // Fallback: a direct USDC transfer(to, amount) call sent by the payer.
  const tx = await client.getTransaction({ hash: txHash })
  if (tx.to?.toLowerCase() === usdcAddress) {
    try {
      const decoded = decodeFunctionData({ abi: erc20Abi, data: tx.input })
      if (decoded.functionName === 'transfer') {
        const [to, value] = decoded.args
        if (to.toLowerCase() === merchant && value >= wanted) return { ok: true, payer: tx.from }
      }
    } catch {
      // not an ERC-20 call
    }
  }

  return { ok: false, reason: 'No USDC transfer to the merchant for this amount was found in that transaction', retryable: false }
}
