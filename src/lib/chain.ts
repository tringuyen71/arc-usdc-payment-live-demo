import { getAddress, type Address } from 'viem'
import { arcTestnet } from 'viem/chains'
import { buildTxExplorerUrl, getUsdc, requireChain } from '@/onchain-facts'
import { usdcDecimalsFor } from '@/onchain-money'

export const CHAIN_ID = arcTestnet.id
export const CHAIN_NAME = requireChain(CHAIN_ID).name

const usdcFact = getUsdc(CHAIN_ID)
if (!usdcFact) throw new Error('USDC is not registered for Arc Testnet')

export const USDC_ADDRESS: Address = getAddress(usdcFact.address)
export const USDC_DECIMALS = usdcDecimalsFor(CHAIN_ID)

export const txUrl = (hash: string) => buildTxExplorerUrl(CHAIN_ID, hash)
