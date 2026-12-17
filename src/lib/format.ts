import { formatUsdc } from '@/onchain-money'

/** Exact USDC text with at least two decimals, e.g. 5 -> "5.00", 0.125 -> "0.125". */
export function formatUsdcDisplay(raw: bigint | string): string {
  const exact = formatUsdc(typeof raw === 'bigint' ? raw : BigInt(raw))
  const [whole, fraction = ''] = exact.split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${grouped}.${fraction.padEnd(2, '0')}`
}

export const shortAddress = (address: string) => `${address.slice(0, 6)}...${address.slice(-4)}`

const RTF = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

export function timeAgo(timestamp: number): string {
  const seconds = Math.round((timestamp - Date.now()) / 1000)
  const abs = Math.abs(seconds)
  if (abs < 45) return 'just now'
  if (abs < 3600) return RTF.format(Math.round(seconds / 60), 'minute')
  if (abs < 86400) return RTF.format(Math.round(seconds / 3600), 'hour')
  return RTF.format(Math.round(seconds / 86400), 'day')
}

export function parseOnchainError(error: unknown): string | null {
  const message = (error instanceof Error ? error.message : String(error)).toLowerCase()
  if (message.includes('user rejected') || message.includes('user denied')) return null
  if (message.includes('insufficient funds') || message.includes('exceeds balance')) {
    return 'Not enough USDC to cover this payment plus the network fee.'
  }
  if (message.includes('reverted')) return 'The transfer failed onchain. Please try again.'
  if (message.includes('network') || message.includes('timeout')) return 'Network issue. Check your connection and retry.'
  return 'Something went wrong. Please try again.'
}
