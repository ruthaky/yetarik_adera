'use client'

import { Suspense, useEffect, useState } from "react"
import { checkPayment, type Receipt } from "@/lib/chapa-checkout"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { CircleCheck } from "lucide-react"
import Footer from "@/app/shared/footer/footer"
import { Button } from "@/components/ui/button"

function PaymentResult({ txRef, lang }: { txRef: string | null; lang: string }) {
  const router = useRouter()
  const donate = `/${lang}/donate`
  const am = lang === "am"
  const [result, setResult] = useState<"checking" | "unknown" | "pending" | Receipt>("checking")
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!txRef) return
    const controller = new AbortController()

    checkPayment(txRef, controller.signal).then(({ outcome, payment }) => {
      if (controller.signal.aborted) return
      if (outcome === "failed") {
        router.replace(`${donate}?payment=failed`)
      } else {
        setResult(outcome === "success" ? payment : outcome)
      }
    })
    return () => controller.abort()
  }, [attempt, donate, router, txRef])

  if (!txRef) {
    return (
      <>
        <h1>{am ? "የክፍያ መለያ ቁጥር አልተገኘም።" : "The payment reference is missing."}</h1>
        <Link className="underline" href={donate}>{am ? "ወደ ልገሳ ይመለሱ" : "Back to donations"}</Link>
      </>
    )
  }

  if (result === "checking") {
    return <p role="status">{am ? "ክፍያዎ እየተረጋገጠ ነው…" : "Checking your payment…"}</p>
  }

  if (typeof result === "string") {
    return (
      <>
        <h1 className="text-xl font-semibold">
          {result === "pending"
            ? (am ? "ክፍያዎ በሂደት ላይ ነው።" : "Your payment is pending")
            : (am ? "ክፍያዎን ማረጋገጥ አልቻልንም።" : "We couldn’t confirm your payment")}
        </h1>
        <p>{am ? "እንደገና ከመክፈልዎ በፊት የክፍያዎን ሁኔታ ያረጋግጡ።" : "Check the payment status before making another donation."}</p>
        <Button onClick={() => {
          setResult("checking")
          setAttempt(value => value + 1)
        }}>{am ? "እንደገና ያረጋግጡ" : "Check again"}</Button>
      </>
    )
  }

  return (
    <>
      <CircleCheck aria-hidden className="mx-auto size-14 text-green-700" />
      <h1 className="text-2xl font-semibold">{am ? "ክፍያዎ ተሳክቷል" : "Payment successful"}</h1>
      <p>{am ? "ስለ ልገሳዎ እናመሰግናለን።" : "Thank you for your donation."}</p>
      <p className="text-xl font-semibold">{result.amount} {result.currency}</p>
      <p className="break-all text-sm">{am ? "የክፍያ መለያ ቁጥር" : "Payment reference"} · {result.reference || txRef}</p>
      <Button asChild><Link href={`/${lang}`}>{am ? "ወደ መነሻ ገጽ" : "Back to home"}</Link></Button>
    </>
  )
}

function Receipt() {
  const { lang } = useParams<{ lang: string }>()
  const query = useSearchParams()
  const txRef = query.get("tx_ref") || query.get("trx_ref")
  return <PaymentResult key={txRef} txRef={txRef} lang={lang} />
}

export default function DonateReceiptPage() {
  return (
    <>
      <main className="min-h-screen px-4 pt-32 sm:px-6">
        <div aria-live="polite" className="mx-auto max-w-lg space-y-5 rounded-md border border-[#B27C3A] bg-white p-8 text-center text-[#4A2C13]">
          <Suspense fallback={null}><Receipt /></Suspense>
        </div>
      </main>
      <Footer />
    </>
  )
}
