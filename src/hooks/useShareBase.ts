import { useEffect, useState } from 'react'
import { getShareBase } from '@/lib/share'

/** Resolves the link base once; undefined until the Studio handshake finishes. */
export function useShareBase(): string | undefined {
  const [base, setBase] = useState<string>()
  useEffect(() => {
    let cancelled = false
    void getShareBase().then((resolved) => {
      if (!cancelled) setBase(resolved)
    })
    return () => {
      cancelled = true
    }
  }, [])
  return base
}

export const payLink = (base: string, id: string) => `${base}/pay/${id}`
