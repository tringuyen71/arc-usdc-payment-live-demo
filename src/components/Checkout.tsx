import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ConnectKitButton } from 'connectkit'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, ExternalLink, Loader2 } from 'lucide-react'
import { erc20Abi, getAddress } from 'viem'
import { useAccount, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from 'wagmi'
import { Link } from '@/components/Link'
import { useUsdcBalance } from '@/hooks/useUsdcBalance'
import { ApiError, api } from '@/lib/api'
import { CHAIN_ID, CHAIN_NAME, USDC_ADDRESS, txUrl } from '@/lib/chain'
import { formatUsdcDisplay, parseOnchainError, shortAddress } from '@/lib/format'

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 pb-24 pt-6">{children}</main>
}

export function Checkout({ id }: { id: string }) {
  const queryClient = useQueryClient()
  const { chainId, isConnected } = useAccount()
  const { switchChain, isPending: switching } = useSwitchChain()
  const { data: balance } = useUsdcBalance()

  const { data: invoice, error, isLoading } = useQuery({
    queryKey: ['invoice', id],
    queryFn: () => api.getInvoice(id),
    refetchInterval: (query) => (query.state.data?.status === 'paid' ? false : 4000),
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
  })

  const { writeContract, data: hash, isPending: signing, error: writeError, reset } = useWriteContract()
  const { isLoading: confirming, isSuccess: confirmed, error: receiptError } = useWaitForTransactionReceipt({ hash })

  const settle = useMutation({
    mutationFn: (txHash: string) => api.settleInvoice(id, txHash),
    onSuccess: (paid) => queryClient.setQueryData(['invoice', id], paid),
    // The server may not see a brand-new receipt immediately; retry only that case.
    retry: (count, err) => err instanceof ApiError && err.status === 404 && count < 4,
    retryDelay: 1500,
  })

  const open = invoice?.status === 'open'
  useEffect(() => {
    if (confirmed && hash && open && settle.isIdle) settle.mutate(hash)
  }, [confirmed, hash, open, settle])

  if (isLoading) {
    return (
      <Shell>
        <div className="glass-card h-64 animate-pulse rounded-3xl" />
      </Shell>
    )
  }

  if (error || !invoice) {
    return (
      <Shell>
        <section className="glass-card rounded-3xl p-6 text-center">
          <h1 className="display text-2xl font-bold" style={{ color: 'var(--ink)' }}>
            Payment link not found
          </h1>
          <p className="mt-2 text-sm" style={{ color: 'var(--muted)' }}>
            {error?.message ?? 'This link may be wrong or expired.'}
          </p>
          <Link to="/" className="btn-primary mt-4 inline-flex min-h-12 items-center rounded-2xl px-5 text-sm font-semibold">
            Create your own link
          </Link>
        </section>
      </Shell>
    )
  }

  const amount = BigInt(invoice.amountRaw)
  const wrongChain = isConnected && chainId !== CHAIN_ID
  const insufficient = balance !== undefined && balance < amount
  const busy = signing || confirming || settle.isPending
  const sendError = writeError ? parseOnchainError(writeError) : receiptError ? parseOnchainError(receiptError) : null

  const pay = () => {
    reset()
    writeContract({
      address: USDC_ADDRESS,
      abi: erc20Abi,
      functionName: 'transfer',
      args: [getAddress(invoice.merchant), amount],
      chainId: CHAIN_ID,
    })
  }

  const paid = invoice.status === 'paid'

  return (
    <Shell>
      <section className="glass-card overflow-hidden rounded-3xl">
        <div
          className="h-1"
          style={{ background: 'linear-gradient(90deg, #85b1ed, #acc6e9 40%, #f5d5a8 70%, #f2a7b6)' }}
          aria-hidden="true"
        />
        <div className="p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--subtle)' }}>
            Pay {shortAddress(invoice.merchant)}
          </p>
          <h1 className="display mt-1 text-2xl font-bold text-balance" style={{ color: 'var(--ink)' }}>
            {invoice.title}
          </h1>
          {invoice.note && (
            <p className="mt-1 text-sm text-pretty" style={{ color: 'var(--muted)' }}>
              {invoice.note}
            </p>
          )}

          <div className="mt-5 flex items-baseline gap-1.5">
            <span className="display text-5xl font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
              {formatUsdcDisplay(amount)}
            </span>
            <span className="text-lg font-medium" style={{ color: 'var(--subtle)' }}>
              USDC
            </span>
          </div>

          <dl className="glass-inner mt-5 divide-y rounded-2xl text-sm" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center justify-between px-4 py-3">
              <dt style={{ color: 'var(--muted)' }}>Network</dt>
              <dd className="font-medium" style={{ color: 'var(--ink)' }}>
                {CHAIN_NAME}
              </dd>
            </div>
            <div className="flex items-center justify-between px-4 py-3" style={{ borderColor: 'var(--border)' }}>
              <dt style={{ color: 'var(--muted)' }}>Network fee</dt>
              <dd className="font-medium" style={{ color: 'var(--ink)' }}>
                Paid in USDC
              </dd>
            </div>
            {isConnected && balance !== undefined && (
              <div className="flex items-center justify-between px-4 py-3" style={{ borderColor: 'var(--border)' }}>
                <dt style={{ color: 'var(--muted)' }}>Your balance</dt>
                <dd className="font-medium tabular-nums" style={{ color: 'var(--ink)' }}>
                  {formatUsdcDisplay(balance)} USDC
                </dd>
              </div>
            )}
          </dl>

          <div className="mt-5" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              {paid ? (
                <motion.div key="paid" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="glass-inner rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--success)' }}>
                    <CheckCircle2 className="size-5" /> Payment confirmed
                  </div>
                  <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                    {invoice.payer ? `From ${shortAddress(invoice.payer)}. ` : ''}Settled onchain on {CHAIN_NAME}.
                  </p>
                  {invoice.txHash && (
                    <a
                      href={txUrl(invoice.txHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex min-h-11 items-center gap-1 text-xs font-semibold"
                      style={{ color: 'var(--accent-hover)' }}
                    >
                      View receipt on explorer <ExternalLink className="size-3" />
                    </a>
                  )}
                </motion.div>
              ) : (
                <motion.div key="open" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-3">
                  {!isConnected ? (
                    <ConnectKitButton.Custom>
                      {({ show }) => (
                        <button
                          type="button"
                          onClick={show}
                          className="btn-primary min-h-12 w-full rounded-2xl text-sm font-semibold transition-all active:scale-[0.99]"
                        >
                          Connect wallet to pay
                        </button>
                      )}
                    </ConnectKitButton.Custom>
                  ) : wrongChain ? (
                    <button
                      type="button"
                      disabled={switching}
                      onClick={() => switchChain({ chainId: CHAIN_ID })}
                      className="btn-primary min-h-12 w-full rounded-2xl text-sm font-semibold disabled:opacity-40"
                    >
                      {switching ? 'Switching...' : `Switch to ${CHAIN_NAME}`}
                    </button>
                  ) : settle.isError && hash ? (
                    <button
                      type="button"
                      onClick={() => settle.mutate(hash)}
                      disabled={settle.isPending}
                      className="btn-primary min-h-12 w-full rounded-2xl text-sm font-semibold disabled:opacity-40"
                    >
                      Retry confirming payment
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={pay}
                      disabled={busy || insufficient}
                      className="btn-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {signing ? (
                        <>
                          <Loader2 className="size-4 animate-spin" /> Confirm in wallet...
                        </>
                      ) : confirming ? (
                        <>
                          <Loader2 className="size-4 animate-spin" /> Confirming onchain...
                        </>
                      ) : settle.isPending ? (
                        <>
                          <Loader2 className="size-4 animate-spin" /> Recording payment...
                        </>
                      ) : (
                        `Pay ${formatUsdcDisplay(amount)} USDC`
                      )}
                    </button>
                  )}

                  {isConnected && !wrongChain && insufficient && (
                    <p role="alert" className="text-sm text-pretty" style={{ color: 'var(--danger)' }}>
                      Your balance is below this amount. Use Get test USDC in the Arc Studio sidebar to top up.
                    </p>
                  )}
                  {sendError && (
                    <p role="alert" className="text-sm" style={{ color: 'var(--danger)' }}>
                      {sendError}
                    </p>
                  )}
                  {settle.isError && (
                    <p role="alert" className="text-sm text-pretty" style={{ color: 'var(--danger)' }}>
                      {settle.error.message}
                    </p>
                  )}
                  {hash && !paid && (
                    <a
                      href={txUrl(hash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold"
                      style={{ color: 'var(--accent-hover)' }}
                    >
                      Your transaction <ExternalLink className="size-3" />
                    </a>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>

      <p className="px-2 text-center text-xs text-pretty" style={{ color: 'var(--subtle)' }}>
        USDC moves straight from your wallet to the merchant. Arc Pay never holds your funds.
      </p>
    </Shell>
  )
}
