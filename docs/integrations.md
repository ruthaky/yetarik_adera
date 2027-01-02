# Donations and email

[Home](../README.md) · [Architecture](development.md) · [Operations](operations.md)

## Configuration

For a fresh checkout, these optional settings belong in `.env.local` at the project root. Merge them with any existing settings. Restart Next.js after changes. Git ignores `.env*`.

```dotenv
NEXT_PUBLIC_BASE_URL=http://localhost:3000
CHAPA_SECRET_KEY=
```

| Setting | Current behavior |
| --- | --- |
| `NEXT_PUBLIC_BASE_URL` | Public origin for Chapa's browser return URL. Defaults to the incoming request origin. One trailing slash is stripped. Set the externally reachable HTTPS origin without a locale or path for deployment. Configure it before building. |
| `CHAPA_SECRET_KEY` | Server-side bearer key shared by initialization and verification. Leave empty for offline browsing. Both routes return 503 without it for otherwise valid requests. Never use a public prefix for a secret. |

These are the two application environment variables read by the route handlers. The Stripe link, analytics IDs, Resend credential and mail addresses are in source. Setting `RESEND_API_KEY` alone has no effect on the current implementation.

**Before connecting providers**, revoke the embedded Resend key and change the handler to read a server secret. See [release prerequisites](operations.md#before-a-live-release). Use synthetic data and mocked responses during development. The examples below describe payloads and do not require a live request.

## ETB checkout

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Next.js
    participant C as Chapa
    B->>N: POST /api/chapa/initialize
    N->>C: Initialize ETB transaction
    C-->>N: JSON with checkout URL
    N-->>B: Checkout URL and transaction reference
    B->>C: Open hosted checkout
    loop While the checkout window is open
        B->>N: Check payment status every three seconds
        N->>C: Verify transaction
        C-->>N: Transaction status
        N-->>B: Matched payment details
    end
    C-->>B: On success return to localized receipt
    opt Return URL contains tx_ref or trx_ref
        B->>N: GET /api/chapa/verify?tx_ref=...
        N->>C: Verify transaction
        C-->>N: Provider JSON
        N-->>B: Verification payload
    end
```

[The donation form](../app/%5Blang%5D/donate/page.tsx) checks that the amount is finite and positive and that a phone number is present. It disables submission while processing. Frequency is absent from the request and there is no recurring billing implementation. The separate [Chapa example](../app/%5Blang%5D/chapa/page.tsx) sends only `{"amount":100}` regardless of form choices.

The donation form monitors the checkout window for up to 15 minutes. A verified failure closes checkout and keeps the entered details available for another attempt. Success opens the receipt. If verification is inconclusive when the window closes or monitoring times out, use the status link before paying again. Browsers that block pop-ups use same-tab checkout, where Chapa controls failure retries.

### POST /api/chapa/initialize

[Handler](../app/api/chapa/initialize/route.ts) · Request content type `application/json`

```json
{
  "amount": "250",
  "phone_number": "0900000000",
  "lang": "am"
}
```

The handler forwards amount and phone without server validation, fixes currency to ETB and creates `tx-<UUID>`. The language defaults to `en` unless the request specifies `am`. It posts to `https://api.chapa.co/v1/transaction/initialize` with bearer authorization.

- The browser return URL is `<base>/<lang>/donate/receipt?tx_ref=<tx_ref>`. [Chapa documents the return for successful payments](https://developer.chapa.co/integrations/accept-payments) and may handle failed attempts on its hosted checkout.
- No callback URL is configured. There is no durable transaction record.
- The form redirects only for an OK response with `status === "success"` and a truthy `data.checkout_url`.

| HTTP | Response |
| --- | --- |
| 200 | Provider JSON with the generated tx_ref. Example shape below. |
| 503 | Missing key, checked before reading the body |
| 502 | Provider returned parseable JSON with non-OK HTTP status or a status other than success |
| 500 | Exception, including malformed request JSON, network failure or unparseable provider response |

```json
{"status":"success","tx_ref":"tx-example","data":{"checkout_url":"https://checkout.example.invalid/session"}}
```

Errors use a JSON object with an `error` string.

### GET /api/chapa/verify?tx_ref=tx-example

[Handler](../app/api/chapa/verify/route.ts) · [Receipt UI](../app/%5Blang%5D/donate/receipt/page.tsx)

The browser accepts `tx_ref` first and falls back to `trx_ref`. It URL-encodes the value and calls the API using `tx_ref` only. The handler inserts the decoded reference into `https://api.chapa.co/v1/transaction/verify/<tx_ref>` and sends the bearer key.

| HTTP | Response |
| --- | --- |
| 400 | Missing or invalid transaction reference |
| 200 | Matched verification response with payment status, amount, currency and references |
| 502 | Upstream HTTP error, invalid response, timeout or mismatched reference |
| 503 | Missing key |

Example fixture for a browser mock follows.

```json
{
  "status": "success",
  "data": {
    "status": "success",
    "tx_ref": "tx-example",
    "amount": "250",
    "currency": "ETB",
    "reference": "example-reference",
    "created_at": "2026-01-01T12:00:00Z"
  }
}
```

The receipt shows success only when both statuses are `success`, the reference matches and the amount is positive in ETB. Failed, cancelled and expired payments redirect to `/<lang>/donate?payment=failed`. Pending or unavailable results offer another verification attempt without initiating a payment. Missing references show a link back to donations. Reconcile amounts with Chapa before acknowledging settlement.

## USD checkout

The visible USD button opens a hardcoded Stripe Payment Link in the donation page. The hidden USD form shares the ETB handler. There is no Stripe SDK route, webhook or Stripe receipt verifier here. Check the link's destination and account separately when changing environments.

## POST /api/send

[Contact form](../app/%5Blang%5D/contact-us/sections/index.tsx) · [Handler](../app/api/send/route.ts) · [Email template](../components/email-template.tsx)

Reveal the form on `/en/contact-us` or `/am/contact-us`. The component sends JSON with the following field names. The phone key differs from Chapa's.

```json
{
  "firstName": "Example",
  "lastName": "Visitor",
  "email": "visitor@example.invalid",
  "phonenumber": "0900000000",
  "subject": "generalInquiry",
  "message": "Example message for a local mock."
}
```

React Email renders all six fields in the body. The mail subject is fixed to “New Contact Form Submission”. Sender and recipient are fixed in the handler. The form's subject selection changes the body only.

The handler returns HTTP 200 with `{ status: "success", data }` for a resolved Resend call. Here `data` is the entire SDK result, which may contain its own `error`. The client resets the form on any OK response. A thrown exception, including invalid JSON, returns HTTP 500 with `{"error":"Internal Server Error"}`. Check the nested SDK result and provider delivery records before concluding mail was delivered.
