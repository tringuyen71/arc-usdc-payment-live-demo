import { ConnectKitButton } from 'connectkit'
import { TokenUSDC } from '@web3icons/react'
import { Link } from '@/components/Link'
import { CHAIN_NAME } from '@/lib/chain'

export function Header() {
  return (
    <header className="mx-auto flex w-full max-w-lg items-center justify-between gap-3 px-4 pt-5">
      <Link to="/" className="flex min-h-11 items-center gap-2.5" aria-label="Arc Pay home">
        <TokenUSDC variant="branded" size={30} />
        <span className="flex flex-col leading-tight">
          <span className="display text-lg font-bold" style={{ color: 'var(--ink)' }}>
            Arc Pay
          </span>
          <span className="text-[11px] font-medium uppercase tracking-[0.08em]" style={{ color: 'var(--subtle)' }}>
            {CHAIN_NAME}
          </span>
        </span>
      </Link>
      <ConnectKitButton showBalance={false} />
    </header>
  )
}
