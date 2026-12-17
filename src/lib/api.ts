export type InvoiceStatus = 'open' | 'paid'

export interface Invoice {
  id: string
  merchant: string
  title: string
  note: string
  /** USDC in the 6-decimal ERC-20 view, as the raw integer in a string. */
  amountRaw: string
  createdAt: number
  status: InvoiceStatus
  paidAt?: number
  payer?: string
  txHash?: string
}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', ...init?.headers },
    })
  } catch {
    throw new ApiError('The payments server is unreachable. Try again in a moment.', 0)
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T
  if (!res.ok) throw new ApiError(data.error ?? 'Request failed', res.status)
  return data
}

export const api = {
  async createInvoice(input: { merchant: string; title: string; amount: string; note: string }): Promise<Invoice> {
    const data = await request<{ invoice: Invoice }>('/invoices', { method: 'POST', body: JSON.stringify(input) })
    return data.invoice
  },
  async getInvoice(id: string): Promise<Invoice> {
    const data = await request<{ invoice: Invoice }>(`/invoices/${encodeURIComponent(id)}`)
    return data.invoice
  },
  async listInvoices(merchant: string): Promise<Invoice[]> {
    const data = await request<{ invoices: Invoice[] }>(`/invoices?merchant=${encodeURIComponent(merchant)}`)
    return data.invoices
  },
  async settleInvoice(id: string, txHash: string): Promise<Invoice> {
    const data = await request<{ invoice: Invoice }>(`/invoices/${encodeURIComponent(id)}/payments`, {
      method: 'POST',
      body: JSON.stringify({ txHash }),
    })
    return data.invoice
  },
}
