import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { api, type Invoice } from '@/lib/api'

const CHIPS = ['0.10', '1.00', '5.00']
const AMOUNT_PATTERN = /^\d*\.?\d{0,6}$/

export function CreateInvoice({ merchant, onCreated }: { merchant: string; onCreated: (invoice: Invoice) => void }) {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')

  const create = useMutation({
    mutationFn: () => api.createInvoice({ merchant, title, amount, note }),
    onSuccess: (invoice) => {
      setTitle('')
      setAmount('')
      setNote('')
      void queryClient.invalidateQueries({ queryKey: ['invoices', merchant] })
      toast.success('Payment link ready')
      onCreated(invoice)
    },
  })

  const numeric = Number(amount)
  const ready = title.trim().length > 0 && amount !== '' && numeric > 0

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (ready && !create.isPending) create.mutate()
  }

  return (
    <form onSubmit={submit} className="glass-card rounded-3xl p-5">
      <h2 className="display text-xl font-bold" style={{ color: 'var(--ink)' }}>
        New payment link
      </h2>
      <p className="mt-1 text-sm text-pretty" style={{ color: 'var(--muted)' }}>
        Payments go straight to your connected wallet in USDC.
      </p>

      <label className="mt-4 block text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--subtle)' }}>
        What is it for
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={80}
          placeholder="Logo design, coffee, invoice #12"
          className="glass-inner mt-1.5 min-h-12 w-full rounded-2xl px-4 text-base font-medium normal-case tracking-normal outline-none"
          style={{ color: 'var(--ink)' }}
        />
      </label>

      <div className="glass-inner mt-3 rounded-2xl p-4">
        <input
          inputMode="decimal"
          aria-label="Amount in USDC"
          value={amount}
          onChange={(event) => {
            const value = event.target.value.replace(/[^0-9.]/g, '')
            if (AMOUNT_PATTERN.test(value)) setAmount(value)
          }}
          placeholder="0.00"
          className="display w-full bg-transparent text-4xl font-bold tabular-nums outline-none placeholder:text-slate-300"
          style={{ color: 'var(--ink)' }}
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold" style={{ color: 'var(--subtle)' }}>
            USDC
          </span>
          <div className="flex gap-1.5">
            {CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setAmount(chip)}
                className="min-h-9 rounded-full px-3 text-xs font-semibold tabular-nums"
                style={{ background: 'var(--surface-muted)', color: 'var(--ink-2)' }}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      </div>

      <label className="mt-3 block text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--subtle)' }}>
        Note (optional)
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={200}
          placeholder="Shown to the payer"
          className="glass-inner mt-1.5 min-h-12 w-full rounded-2xl px-4 text-base normal-case tracking-normal outline-none"
          style={{ color: 'var(--ink)' }}
        />
      </label>

      {create.isError && (
        <p role="alert" className="mt-3 text-sm" style={{ color: 'var(--danger)' }}>
          {create.error.message}
        </p>
      )}

      <button
        type="submit"
        disabled={!ready || create.isPending}
        className="btn-primary mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {create.isPending ? (
          <>
            <Loader2 className="size-4 animate-spin" /> Creating...
          </>
        ) : (
          'Create payment link'
        )}
      </button>
    </form>
  )
}
