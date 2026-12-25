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
| `CHAPA_SECRET_KEY` | Server-side bearer key shared by initialization and verification. Leave empty for offline browsing. Initialization returns 503 without it. Verification lacks that guard. Never use a public prefix for a secret. |

These are the two application environment variables read by the route handlers. The Stripe link, Chapa callback, analytics IDs, Resend credential and mail addresses are in source. Setting `RESEND_API_KEY` alone has no effect on the current implementation.

**Before connecting providers**, revoke the embedded Resend key, change the handler to read a server secret and replace the Chapa test callback with a controlled endpoint. See [release prerequisites](operations.md#before-a-live-release). Use synthetic data and mocked responses during development. The examples below describe payloads and do not require a live request.

## ETB checkout

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Next.js
    participant C as Chapa
    B->>N: POST /api/chapa/initialize
    N->>C: Initialize ETB transaction
    C-->>N: JSON with checkout URL
    N-->>B: Successful provider response
    B->>C: Navigate to hosted checkout
    C-->>B: Return to localized receipt
    opt Return URL contains tx_ref or trx_ref
        B->>N: GET /api/chapa/verify?tx_ref=...
        N->>C: Verify transaction
        C-->>N: Provider JSON
        N-->>B: Verification payload
    end
```

[The donation form](../app/%5Blang%5D/donate/page.tsx) checks that the amount is finite and positive and that a phone number is present. It disables submission while processing. Frequency is absent from the request and there is no recurring billing implementation. The separate [Chapa example](../app/%5Blang%5D/chapa/page.tsx) sends only `{"amount":100}` regardless of form choices.

### POST /api/chapa/initialize

[Handler](../app/api/chapa/initialize/route.ts) · Request content type `application/json`

```json
{
  "amount": "250",
  "phone_number": "0900000000",
  "lang": "am"
}
```

The handler forwards amount and phone without server validation, fixes currency to ETB and creates `tx-<Date.now()>`. A trimmed nonempty language is accepted, otherwise it uses `en`. It posts to `https://api.chapa.co/v1/transaction/initialize` with bearer authorization.

- The browser return URL is `<base>/<lang>/donate/receipt`. The handler does not append the reference or store it locally. Verify the actual return query in a controlled test.
- The separate callback URL points to `webhook.site`. This repository has no callback receiver or durable transaction record.
- The form redirects only for an OK response with `status === "success"` and a truthy `data.checkout_url`.

| HTTP | Response |
| --- | --- |
| 200 | Provider JSON passed through. Example shape below. |
| 503 | Missing key, checked before reading the body |
| 502 | Provider returned parseable JSON with non-OK HTTP status or a status other than success |
| 500 | Exception, including malformed request JSON, network failure or unparseable provider response |

```json
{"status":"success","data":{"checkout_url":"https://checkout.example.invalid/session"}}
```

Errors use a JSON object with an `error` string.

### GET /api/chapa/verify?tx_ref=tx-example

[Handler](../app/api/chapa/verify/route.ts) · [Receipt UI](../app/%5Blang%5D/donate/receipt/page.tsx)

The browser accepts `tx_ref` first and falls back to `trx_ref`. It URL-encodes the value and calls the API using `tx_ref` only. The handler inserts the decoded reference into `https://api.chapa.co/v1/transaction/verify/<tx_ref>` and sends the bearer key.

| HTTP | Response |
| --- | --- |
| 400 | Missing or empty `tx_ref` returns `{"error":"Missing tx_ref"}` |
| 200 | Any parsed provider JSON, including upstream failures. The upstream HTTP status is discarded. |
| 500 | Exception message or a generic verification error in `error` |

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

The receipt displays `data.status`, then top-level `status`, then `unknown`. It also reads `first_name`, `last_name`, `email` and `mobile` under `data`. Missing values generally display as `N/A`. With no reference, it skips verification. While loading or on a local error, it hides the details without rendering an error or progress message. **The heading always says “Donation Complete”.** Neither that heading nor HTTP 200 establishes settlement. Reconcile through the provider before acknowledging a payment.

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
