import { useQuery } from '@tanstack/react-query'
import { ConnectKitButton } from 'connectkit'
import { Wallet } from 'lucide-react'
import { useAccount } from 'wagmi'
import { CreateInvoice } from '@/components/CreateInvoice'
import { InvoiceList } from '@/components/InvoiceList'
import { payLink, useShareBase } from '@/hooks/useShareBase'
import { CopyLinkButton } from '@/components/CopyLinkButton'
import { api, type Invoice } from '@/lib/api'
import { formatUsdcDisplay } from '@/lib/format'
import { useState } from 'react'

export function Dashboard() {
  const { address, isConnected } = useAccount()
  const shareBase = useShareBase()
  const [latest, setLatest] = useState<Invoice>()

  const { data: invoices = [], isLoading, error } = useQuery({
    queryKey: ['invoices', address],
    queryFn: () => api.listInvoices(address as string),
    enabled: Boolean(address),
    refetchInterval: 5000,
  })

  const paid = invoices.filter((invoice) => invoice.status === 'paid')
  const received = paid.reduce((sum, invoice) => sum + BigInt(invoice.amountRaw), 0n)
  const open = invoices.length - paid.length
  const latestLink = latest && shareBase ? payLink(shareBase, latest.id) : undefined

  return (
    <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 pb-24 pt-6">
      <section className="glass-card rounded-3xl p-5">
        <div className="mb-3 flex items-center gap-1.5">
          <div className="flex size-5 items-center justify-center rounded-md" style={{ background: 'rgba(26,128,71,0.12)' }}>
            <Wallet className="size-3" style={{ color: 'var(--success)' }} />
          </div>
          <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            Received
          </span>
        </div>

        {isConnected ? (
          <>
            <div className="flex items-baseline gap-1.5">
              <span className="display text-5xl font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                {isLoading ? '...' : formatUsdcDisplay(received)}
              </span>
              <span className="text-lg font-medium" style={{ color: 'var(--subtle)' }}>
                USDC
              </span>
            </div>
            <p className="mt-1.5 text-xs" style={{ color: 'var(--muted)' }}>
              {paid.length} paid, {open} awaiting payment
            </p>
          </>
        ) : (
          <>
            <h1 className="display text-3xl font-bold text-balance" style={{ color: 'var(--ink)' }}>
              Get paid in USDC with a link
            </h1>
            <p className="mt-2 text-sm text-pretty" style={{ color: 'var(--muted)' }}>
              Create a payment link, share it, and the money lands in your wallet on Arc in seconds.
            </p>
            <ConnectKitButton.Custom>
              {({ show }) => (
                <button
                  type="button"
                  onClick={show}
                  className="btn-primary mt-4 min-h-12 w-full rounded-2xl text-sm font-semibold transition-all active:scale-[0.99]"
                >
                  Connect wallet to start
                </button>
              )}
            </ConnectKitButton.Custom>
          </>
        )}
      </section>

      {isConnected && address && (
        <>
          <CreateInvoice merchant={address} onCreated={setLatest} />

          {latest && (
            <section className="glass-card rounded-3xl p-5" aria-live="polite">
              <p className="text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--subtle)' }}>
                Ready to share
              </p>
              <p className="mono mt-2 break-all rounded-xl px-3 py-2.5 text-xs" style={{ background: 'var(--surface-muted)', color: 'var(--ink-2)' }}>
                {latestLink ?? 'Preparing link...'}
              </p>
              <div className="mt-3">
                <CopyLinkButton link={latestLink} label="Copy payment link" />
              </div>
            </section>
          )}

          {error && (
            <p role="alert" className="px-1 text-sm" style={{ color: 'var(--danger)' }}>
              {error.message}
            </p>
          )}
          <InvoiceList invoices={invoices} loading={isLoading} shareBase={shareBase} />
        </>
      )}
    </main>
  )
}
