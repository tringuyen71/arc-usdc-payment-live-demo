import { AnimatePresence, motion } from 'framer-motion'
import { ExternalLink, Receipt } from 'lucide-react'
import { CopyLinkButton } from '@/components/CopyLinkButton'
import { payLink } from '@/hooks/useShareBase'
import type { Invoice } from '@/lib/api'
import { txUrl } from '@/lib/chain'
import { formatUsdcDisplay, shortAddress, timeAgo } from '@/lib/format'

function StatusPill({ status }: { status: Invoice['status'] }) {
  const paid = status === 'paid'
  return (
    <span
      className="rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em]"
      style={{
        background: paid ? 'rgba(26,128,71,0.12)' : 'var(--surface-muted)',
        color: paid ? 'var(--success)' : 'var(--muted)',
      }}
    >
      {paid ? 'Paid' : 'Awaiting payment'}
    </span>
  )
}

function Row({ invoice, shareBase }: { invoice: Invoice; shareBase?: string }) {
  const link = shareBase ? payLink(shareBase, invoice.id) : undefined
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="glass-inner rounded-2xl p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold" style={{ color: 'var(--ink)' }}>
            {invoice.title}
          </p>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--subtle)' }}>
            {invoice.status === 'paid' && invoice.paidAt ? `Paid ${timeAgo(invoice.paidAt)}` : `Created ${timeAgo(invoice.createdAt)}`}
          </p>
        </div>
        <div className="text-right">
          <p className="display text-lg font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
            {formatUsdcDisplay(invoice.amountRaw)}
          </p>
          <p className="text-[11px] font-medium" style={{ color: 'var(--subtle)' }}>
            USDC
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <StatusPill status={invoice.status} />
        {invoice.status === 'paid' && invoice.txHash ? (
          <a
            href={txUrl(invoice.txHash)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold"
            style={{ color: 'var(--accent-hover)' }}
          >
            {invoice.payer ? `From ${shortAddress(invoice.payer)}` : 'View receipt'}
            <ExternalLink className="size-3" />
          </a>
        ) : (
          <div className="flex gap-2">
            <CopyLinkButton link={link} />
            {link && (
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open checkout in a new tab"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl"
                style={{ background: 'var(--surface-muted)', border: '1px solid var(--border)', color: 'var(--ink)' }}
              >
                <ExternalLink className="size-4" />
              </a>
            )}
          </div>
        )}
      </div>
    </motion.li>
  )
}

export function InvoiceList({ invoices, loading, shareBase }: { invoices: Invoice[]; loading: boolean; shareBase?: string }) {
  return (
    <section>
      <h2 className="display mb-3 px-1 text-lg font-bold" style={{ color: 'var(--ink)' }}>
        Payment links
      </h2>
      {loading ? (
        <div className="glass-card h-24 animate-pulse rounded-3xl" />
      ) : invoices.length === 0 ? (
        <div className="glass-card flex flex-col items-center gap-2 rounded-3xl px-6 py-8 text-center">
          <Receipt className="size-6" style={{ color: 'var(--subtle)' }} />
          <p className="text-sm text-pretty" style={{ color: 'var(--muted)' }}>
            No payment links yet. Create one above and share it to get paid.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          <AnimatePresence initial={false}>
            {invoices.map((invoice) => (
              <Row key={invoice.id} invoice={invoice} shareBase={shareBase} />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  )
}
