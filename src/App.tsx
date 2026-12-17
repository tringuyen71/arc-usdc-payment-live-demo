import { Checkout } from '@/components/Checkout'
import { Dashboard } from '@/components/Dashboard'
import { Header } from '@/components/Header'
import { matchPay, usePath } from '@/lib/router'

export default function App() {
  const path = usePath()
  const invoiceId = matchPay(path)

  return (
    <div className="min-h-dvh">
      <Header />
      {invoiceId ? <Checkout key={invoiceId} id={invoiceId} /> : <Dashboard />}
    </div>
  )
}
