import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const txRef = new URL(req.url).searchParams.get("tx_ref");
  if (!txRef || !/^tx-[\w-]{1,100}$/.test(txRef)) {
    return NextResponse.json({ error: "Missing or invalid tx_ref" }, { status: 400 });
  }

  const secretKey = process.env.CHAPA_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.json({ error: "Verification unavailable" }, { status: 503 });
  }

  try {
    const response = await fetch(`https://api.chapa.co/v1/transaction/verify/${txRef}`, {
      headers: { Authorization: `Bearer ${secretKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error("Chapa verification unavailable");

    const result = await response.json();
    if (result?.data?.tx_ref !== txRef) throw new Error("Unmatched transaction");

    const { status, amount, currency, reference } = result.data;
    return NextResponse.json(
      { status: result.status, data: { tx_ref: txRef, status, amount, currency, reference } },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "Could not verify payment" }, { status: 502 });
  }
}
