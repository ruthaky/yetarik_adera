export type Receipt = {
  tx_ref: string
  status: string
  amount: string | number
  currency: string
  reference?: string
}

function paymentOutcome(payload: { status: string; data?: Receipt }, ref: string) {
  const payment = payload?.data
  if (payment?.tx_ref !== ref) return "unknown"
  if (["failed", "cancelled", "canceled", "expired"].includes(payment.status)) return "failed"
  if (payment.status === "pending") return "pending"
  if (payload.status === "success" && payment.status === "success"
    && payment.currency === "ETB" && Number(payment.amount) > 0) return "success"
  return "unknown"
}

export async function checkPayment(ref: string, signal: AbortSignal): Promise<
  { outcome: "success"; payment: Receipt } |
  { outcome: "failed" | "pending" | "unknown"; payment?: never }
> {
  try {
    const response = await fetch(`/api/chapa/verify?tx_ref=${encodeURIComponent(ref)}`, {
      cache: "no-store",
      signal,
    })
    if (response.ok) {
      const payload = await response.json()
      const outcome = paymentOutcome(payload, ref)
      return outcome === "success" ? { outcome, payment: payload.data } : { outcome }
    }
  } catch {
    // A network error cannot establish whether the donor was charged.
  }
  return { outcome: "unknown" as const }
}

export function monitorCheckout(
  popup: Window,
  ref: string,
  finish: (outcome: "success" | "failed" | "unknown") => void,
) {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout>
  const deadline = Date.now() + 15 * 60_000

  async function poll() {
    const { outcome } = await checkPayment(ref, controller.signal)
    if (controller.signal.aborted) return
    if (outcome === "failed" || outcome === "success") {
      popup.close()
      finish(outcome)
    } else if (popup.closed || Date.now() >= deadline) {
      finish("unknown")
    } else {
      timer = setTimeout(poll, 3000)
    }
  }

  timer = setTimeout(poll, 3000)
  return () => {
    clearTimeout(timer)
    controller.abort()
  }
}
