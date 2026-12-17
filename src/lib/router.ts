import { useSyncExternalStore } from 'react'

const NAVIGATE_EVENT = 'arcpay:navigate'

function subscribe(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange)
  window.addEventListener(NAVIGATE_EVENT, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener(NAVIGATE_EVENT, onChange)
  }
}

const getPath = () => window.location.pathname

export function usePath(): string {
  return useSyncExternalStore(subscribe, getPath, () => '/')
}

export function navigate(to: string): void {
  if (to === window.location.pathname) return
  window.history.pushState({}, '', to)
  window.dispatchEvent(new Event(NAVIGATE_EVENT))
  window.scrollTo({ top: 0 })
}

const PAY_PATH = /^\/pay\/([a-f0-9]{10})\/?$/

/** Returns the invoice id when the path is a checkout route. */
export function matchPay(path: string): string | undefined {
  return PAY_PATH.exec(path)?.[1]
}
