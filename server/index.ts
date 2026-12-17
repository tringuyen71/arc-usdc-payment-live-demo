import { randomBytes } from 'node:crypto'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { getAddress, isAddress, isHash } from 'viem'
import { AmountError, parseUsdc } from '../src/onchain-money'
import { addInvoice, findByTxHash, getInvoice, listInvoices, markPaid, type Invoice } from './store'
import { verifyPayment } from './verify'

const PORT = Number(process.env.PORT ?? 3001)
const MAX_BODY_BYTES = 10_000
const MAX_AMOUNT_RAW = 10_000_000_000n // 10,000 USDC (6 decimals), a sane testnet ceiling
const ID_PATTERN = /^[a-f0-9]{10}$/

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
  res.end(JSON.stringify(body))
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buf = chunk as Buffer
    size += buf.length
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Request body too large')
    chunks.push(buf)
  }
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('shape')
    return parsed as Record<string, unknown>
  } catch {
    throw new HttpError(400, 'Body must be a JSON object')
  }
}

const text = (value: unknown, max: number): string => (typeof value === 'string' ? value.trim().slice(0, max) : '')

function createInvoice(body: Record<string, unknown>): Invoice {
  const merchantRaw = text(body.merchant, 42)
  if (!isAddress(merchantRaw, { strict: false })) throw new HttpError(400, 'A valid merchant wallet address is required')
  const title = text(body.title, 80)
  if (!title) throw new HttpError(400, 'A title is required')

  let amountRaw: bigint
  try {
    amountRaw = parseUsdc(text(body.amount, 32))
  } catch (error) {
    throw new HttpError(400, error instanceof AmountError ? error.message : 'Invalid USDC amount')
  }
  if (amountRaw <= 0n) throw new HttpError(400, 'Amount must be greater than zero')
  if (amountRaw > MAX_AMOUNT_RAW) throw new HttpError(400, 'Amount is above the 10,000 USDC testnet limit')

  const invoice: Invoice = {
    id: randomBytes(5).toString('hex'),
    merchant: getAddress(merchantRaw),
    title,
    note: text(body.note, 200),
    amountRaw: amountRaw.toString(),
    createdAt: Date.now(),
    status: 'open',
  }
  addInvoice(invoice)
  return invoice
}

async function settle(id: string, body: Record<string, unknown>): Promise<Invoice> {
  const invoice = getInvoice(id)
  if (!invoice) throw new HttpError(404, 'Invoice not found')
  if (invoice.status === 'paid') return invoice

  const txHash = text(body.txHash, 66)
  if (!isHash(txHash)) throw new HttpError(400, 'A valid transaction hash is required')
  if (findByTxHash(txHash)) throw new HttpError(409, 'That transaction already settled another invoice')

  const result = await verifyPayment(invoice, txHash)
  if (!result.ok) throw new HttpError(result.retryable ? 404 : 422, result.reason)

  // Re-check after the async verification so two racing requests cannot double-settle.
  if (findByTxHash(txHash)) throw new HttpError(409, 'That transaction already settled another invoice')
  const paid = markPaid(id, result.payer, txHash)
  if (!paid) throw new HttpError(404, 'Invoice not found')
  return paid
}

async function route(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const parts = url.pathname.split('/').filter(Boolean)
  const method = req.method ?? 'GET'

  if (method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true })

  if (parts[0] === 'invoices') {
    if (parts.length === 1 && method === 'GET') {
      const merchant = url.searchParams.get('merchant') ?? ''
      if (!isAddress(merchant, { strict: false })) throw new HttpError(400, 'merchant query param must be an address')
      return send(res, 200, { invoices: listInvoices(merchant) })
    }
    if (parts.length === 1 && method === 'POST') {
      return send(res, 201, { invoice: createInvoice(await readJson(req)) })
    }
    const id = parts[1]
    if (id && !ID_PATTERN.test(id)) throw new HttpError(404, 'Invoice not found')
    if (parts.length === 2 && method === 'GET') {
      const invoice = getInvoice(id)
      if (!invoice) throw new HttpError(404, 'Invoice not found')
      return send(res, 200, { invoice })
    }
    if (parts.length === 3 && parts[2] === 'payments' && method === 'POST') {
      return send(res, 200, { invoice: await settle(id, await readJson(req)) })
    }
  }
  throw new HttpError(404, 'Not found')
}

createServer((req, res) => {
  route(req, res).catch((error: unknown) => {
    if (error instanceof HttpError) return send(res, error.status, { error: error.message })
    console.error('Unhandled server error', error instanceof Error ? error.message : 'unknown')
    send(res, 500, { error: 'Something went wrong on the server' })
  })
}).listen(PORT, () => console.log(`Payments API listening on :${PORT}`))
