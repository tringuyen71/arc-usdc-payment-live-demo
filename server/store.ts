import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

export type InvoiceStatus = 'open' | 'paid'

export interface Invoice {
  id: string
  merchant: string
  title: string
  note: string
  /** USDC amount in the 6-decimal ERC-20 view, as a decimal string of the raw integer. */
  amountRaw: string
  createdAt: number
  status: InvoiceStatus
  paidAt?: number
  payer?: string
  txHash?: string
}

const DB_PATH = resolve(process.env.DATA_FILE ?? 'data/invoices.json')

let invoices: Invoice[] = []

function load(): void {
  if (!existsSync(DB_PATH)) return
  try {
    const parsed: unknown = JSON.parse(readFileSync(DB_PATH, 'utf8'))
    if (Array.isArray(parsed)) invoices = parsed as Invoice[]
  } catch {
    // A corrupt file must never take the service down; start empty and keep a copy aside.
    try {
      renameSync(DB_PATH, `${DB_PATH}.corrupt-${Date.now()}`)
    } catch {
      // nothing more we can do
    }
  }
}

function persist(): void {
  mkdirSync(dirname(DB_PATH), { recursive: true })
  const tmp = `${DB_PATH}.tmp`
  writeFileSync(tmp, JSON.stringify(invoices, null, 2))
  renameSync(tmp, DB_PATH)
}

load()

export function listInvoices(merchant?: string): Invoice[] {
  const rows = merchant ? invoices.filter((i) => i.merchant.toLowerCase() === merchant.toLowerCase()) : invoices
  return [...rows].sort((a, b) => b.createdAt - a.createdAt).slice(0, 100)
}

export function getInvoice(id: string): Invoice | undefined {
  return invoices.find((i) => i.id === id)
}

export function findByTxHash(txHash: string): Invoice | undefined {
  return invoices.find((i) => i.txHash?.toLowerCase() === txHash.toLowerCase())
}

export function addInvoice(invoice: Invoice): void {
  invoices.push(invoice)
  persist()
}

export function markPaid(id: string, payer: string, txHash: string): Invoice | undefined {
  const invoice = getInvoice(id)
  if (!invoice || invoice.status === 'paid') return invoice
  invoice.status = 'paid'
  invoice.paidAt = Date.now()
  invoice.payer = payer
  invoice.txHash = txHash
  persist()
  return invoice
}
