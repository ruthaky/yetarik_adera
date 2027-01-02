'use client'

import React, { Suspense, useEffect, useState } from 'react'
import { monitorCheckout } from "@/lib/chapa-checkout"
import Image from 'next/image'
import donationImage from '@/public/asset/asset12.jpeg'
import { Button } from '@/components/ui/button'
import Footer from '@/app/shared/footer/footer'
import { Arapey, Noto_Serif_Ethiopic } from 'next/font/google'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'

// Fonts
const arapey = Arapey({
  weight: ["400"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-arapey",
})

const notoSerifEthiopic = Noto_Serif_Ethiopic({
  weight: ["400"],
  subsets: ["ethiopic"],
  display: "swap",
  variable: "--font-noto-ethiopic",
})

function PaymentNotice({ lang, failed }: { lang: string; failed: boolean }) {
  const payment = useSearchParams().get("payment")
  if (!failed && payment !== "failed") return null

  return (
    <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-900">
      {lang === "am"
        ? "ክፍያው አልተጠናቀቀም። እባክዎ እንደገና ይሞክሩ።"
        : "Your payment didn’t go through. Please check your details and try again."}
    </p>
  )
}

const DonationSection = () => {
  const params = useParams<{ lang: string }>()
  const lang = params?.lang || "en"
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null)
  const [customAmount, setCustomAmount] = useState<string>("")
  const [phoneNumber, setPhoneNumber] = useState<string>("")
  const [frequency, setFrequency] = useState<'One time' | 'Monthly'>('One time')
  const [loading, setLoading] = useState(false)
  const [checkout, setCheckout] = useState<{ popup: Window; ref: string } | null>(null)
  const [failed, setFailed] = useState(false)
  const [unconfirmed, setUnconfirmed] = useState("")
  const am = lang === "am"

  useEffect(() => {
    if (!checkout) return
    const { popup, ref } = checkout
    return monitorCheckout(popup, ref, outcome => {
      setCheckout(null)
      if (outcome === "success") {
        window.location.replace(`/${lang}/donate/receipt?tx_ref=${encodeURIComponent(ref)}`)
      } else if (outcome === "failed") {
        setFailed(true)
        window.focus()
        document.getElementById("donation-amount")?.focus()
      } else {
        setUnconfirmed(ref)
      }
    })
  }, [checkout, lang])

  const handleDonate = async () => {
    const amount = selectedAmount || Number(customAmount)

    if (!Number.isFinite(amount) || amount <= 0) {
      alert("Please enter a valid donation amount.")
      return
    }

    if (!phoneNumber) {
      alert("Please enter your phone number.")
      return
    }

    // Open during the click, before awaiting initialization, for popup blockers.
    const popup = window.open("", "_blank", "popup,width=520,height=760")
    if (popup) {
      popup.opener = null
      popup.document.body.textContent = am ? "ቻፓ እየተከፈተ ነው…" : "Opening Chapa checkout…"
    }
    setFailed(false)
    setLoading(true)

    try {
      const response = await fetch(
        "/api/chapa/initialize",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: amount.toString(),
            phone_number: phoneNumber,
            lang,
          }),
        }
      )

      const data = await response.json().catch(() => null)

      if (response.ok && data?.status === "success" && data?.data?.checkout_url && data.tx_ref) {
        if (!popup) {
          window.location.assign(data.data.checkout_url)
          return
        }
        if (popup.closed) return
        popup.location.replace(data.data.checkout_url)
        setCheckout({ popup, ref: data.tx_ref })
      } else {
        popup?.close()
        alert(typeof data?.error === "string" ? data.error : "Payment initialization failed. Please try again.")
      }
    } catch (error) {
      popup?.close()
      console.error("Error initializing donation:", error)
      alert("Could not connect to the payment service. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <section
        className={`${notoSerifEthiopic.variable} font-notoSerifEthiopic text-black px-4 sm:px-6 py-12 pt-24 md:pt-32 flex items-center text-[#4A2C13]`}
      >
        <div className="relative max-w-6xl mx-auto flex flex-col md:flex-row items-center gap-8">
          {/* Image Section */}
          <div className="w-full md:w-1/2 flex justify-center">
            <Image
              src={donationImage}
              alt="Donation"
              className="rounded-md shadow-lg w-full h-auto object-cover max-h-[400px] md:max-h-[650px]"
              priority
            />
          </div>

          {/* Donation Form IN ETB */}
          <div className="bg-white p-6 sm:p-8 rounded-md w-full md:w-1/2 space-y-6 border border-[#B27C3A]">
            {checkout ? (
              <p role="status">
                {am ? "እባክዎ ክፍያዎን በቻፓ መስኮት ያጠናቅቁ።" : "Complete your payment in the Chapa window."}
                {" "}<button className="underline" onClick={() => checkout.popup.focus()}>
                  {am ? "ወደ ቻፓ ይመለሱ" : "Return to Chapa"}
                </button>
              </p>
            ) : unconfirmed ? (
              <p role="alert">
                {am ? "ክፍያዎ አልተረጋገጠም።" : "Your payment hasn’t been confirmed."}{" "}
                <Link className="underline" href={`/${lang}/donate/receipt?tx_ref=${encodeURIComponent(unconfirmed)}`}>
                  {am ? "ክፍያዎን ያረጋግጡ" : "Check payment status"}
                </Link>
              </p>
            ) : !loading && (
              <Suspense fallback={null}>
                <PaymentNotice lang={lang} failed={failed} />
              </Suspense>
            )}
            {/* Amount Section */}
            <div>
              <h2 className="text-lg sm:text-xl mb-4 border-b-2 border-[#B27C3A] pb-1 text-[#4A2C13]">
               Donate in Birr
              </h2>
              <div className="space-y-4">

                {/* Custom Amount */}
                <input
                  id="donation-amount"
                  type="number"
                  placeholder="Enter donation amount"
                  className="w-full h-[40px] p-2 rounded-md border border-gray-300 text-black"
                  value={customAmount}
                  onChange={(e) => {
                    setCustomAmount(e.target.value)
                    setSelectedAmount(null)
                  }}
                />
              </div>
            </div>

            {/* Phone Number */}
            <div>
            
              <input
                type="tel"
                placeholder="Enter phone number, e.g. 0912345678"
                className="w-full h-[40px] p-2 rounded-md border border-gray-300 text-black"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
            </div>

           

            {/* Donate Button */}
            <Button
              onClick={handleDonate}
              disabled={loading || !!checkout || !!unconfirmed}
              className="mt-6 sm:mt-10 w-full sm:w-auto"
            >
              {loading || checkout ? "Processing..." : failed ? (am ? "እንደገና ይሞክሩ" : "Try again") : "Donate"}
            </Button>
         
          </div>
   <Link href="https://buy.stripe.com/dRmfZh21ndJs3g92TI87K00">
            <Button
             
              disabled={loading}
              className="mt-6 sm:mt-10 w-full sm:w-auto"
            >
            Donate in USD
            </Button>
            </Link>

            {/* Donation Form IN USD */}
            <div className="hidden bg-white p-6 sm:p-8 rounded-md w-full md:w-1/2 space-y-6 border border-[#B27C3A]">
            {/* Amount Section */}
            <div>
              <h2 className="text-lg sm:text-xl mb-4 border-b-2 border-[#B27C3A] pb-1">
               Donate in USD
              </h2>
              <div className="space-y-4">

                {/* Custom Amount */}
                <input
                  type="number"
                  placeholder="Enter donation amount"
                  className="w-full h-[40px] p-2 rounded-md border border-gray-300 text-black"
                  value={customAmount}
                  onChange={(e) => {
                    setCustomAmount(e.target.value)
                    setSelectedAmount(null)
                  }}
                />
              </div>
            </div>

            {/* Phone Number */}
            <div>
            
              <input
                type="tel"
                placeholder="Enter phone number, e.g. 0912345678"
                className="w-full h-[40px] p-2 rounded-md border border-gray-300 text-black"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
            </div>

           

            {/* Donate Button */}
            <Button
              onClick={handleDonate}
              disabled={loading}
              className="mt-6 sm:mt-10 w-full sm:w-auto"
            >
              {loading ? "Processing..." : "Donate"}
            </Button>
          </div>
        </div>
      </section>
      <Footer />
    </>
  )
}

export default DonationSection
