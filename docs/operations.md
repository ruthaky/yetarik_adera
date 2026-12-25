# Testing, deployment and troubleshooting

[Home](../README.md) · [Architecture](development.md) · [Integrations](integrations.md)

## Local verification

Run from the repository root after installing dependencies. Use a clean checkout for release testing to catch missing assets and avoid sharing `.next` with a running dev server.

```sh
npx tsc --noEmit --incremental false
npm run build
npm start
```

The build needs network access to retrieve Google Fonts. Check that the route summary includes both locale content and the dynamic payment and email handlers. Type checking alone cannot detect missing translations, image URL errors or incorrect provider responses.

## Smoke tests

With the server running, use a second terminal. These requests need no provider calls. The initialization check uses the missing-key guard or, if a key exists, deliberately invalid JSON so the handler stops before reaching Chapa.

```sh
base=http://localhost:3000
curl -i "$base/"
for lang in en am; do
  for path in "" /about /martyrs /members /events /get-involved /contact-us /donate /donate/receipt /chapa; do
    curl -sS -o /dev/null -w '%{http_code} %{url_effective}\n' "$base/$lang$path"
  done
done
curl -i "$base/api/chapa/verify"
curl -i -X POST "$base/api/chapa/initialize" -H 'Content-Type: application/json' --data '{'
```

Expect a 307 redirect to `/en`, 200 for the listed pages, 400 for verification and 503 for initialization without a key. With a key the malformed request returns 500 and logs a parsing error. Run that check locally only.

### Browser checks

Test both locales at phone and desktop widths. An HTTP success cannot verify rendering or interactive controls.

| Area | Exercise |
| --- | --- |
| Navigation | Scroll, open and close the mobile menu, switch languages on a nested page, follow home and footer links. Check focus order and visible labels. |
| Content | Compare headings and body copy with the dictionaries. Check Ethiopic glyphs, wrapping, image loading and alternative text. |
| Profiles | Search by a partial name in each script, clear the search, open and close a biography and a member profile. Confirm the page scrolls again. |
| Events | Inspect the empty upcoming list, cycle previous event galleries independently and check external destinations. |
| Contact | Reveal the form. With a network mock for `/api/send`, test HTTP 200 and 500. Check form reset on success and retained input on failure. Include a 200 response containing an SDK error to reproduce false success. |
| Donation | Try zero, negative and missing phone inputs. Mock initialization errors and check that the button re-enables. Use a local mock destination for success. Inspect the USD link without paying. |
| Receipt | Open without a reference. Mock verification before visiting `/en/donate/receipt?tx_ref=tx-example` and `/am/donate/receipt?trx_ref=tx-example`. Test success, pending, failure, missing fields and HTTP 500. Compare with [current display behavior](integrations.md#get-apichapaverifytx_reftx-example). |

Use browser request interception or a local test harness for mocks. The repository does not provide a mock mode. Avoid real names, phone numbers, donor data and live provider keys in fixtures, screenshots and logs.

## Before a live release

These are recommended changes and checks. The current code does not implement all of them.

1. **Replace the exposed mail credential.** Revoke the key in Resend, remove the literal from `app/api/send/route.ts`, configure a replacement through a server-only secret such as `RESEND_API_KEY`, and handle missing configuration. Review provider activity. Confirm the verified sender and intended inbox. Handle SDK errors before reporting success.
2. **Control payment callbacks.** Remove the third-party test callback. If callbacks are used, implement an owned endpoint with authenticity checks, duplicate handling and persistent transaction state. Use unique references and compare verified amount, currency, reference and payment status with the expected donation. Review or remove the fixed-amount `/L/chapa` example before release.
3. **Protect API access.** The public handlers lack application-level rate limiting and comprehensive input validation. Validate payment values, phone, allowed locales, transaction references, contact fields and payload size. Restrict receipt access to the appropriate donor, minimize returned personal fields and sanitize errors. Avoid logging receipt query strings.
4. **Check receipt behavior.** Show pending, failed and missing-reference states explicitly. Preserve query parameters on locale switches. Confirm the provider returns a usable reference in a sandbox transaction. Verify the Stripe account and mode independently.
5. **Correct discovery metadata.** [robots.ts](../app/robots.ts) references surge.com. [sitemap.ts](../app/sitemap.ts) lists surgecrops.com and unrelated routes and languages. Generate URLs for the intended public domain and localized public content. Exclude private receipt URLs. Review `metadataBase`, the stale icon path, Twitter site and duplicate Open Graph tags in the locale layout. Check the root document's fixed `lang="en"` on Amharic pages.
6. **Review analytics.** The locale layout includes Microsoft Clarity and Google Analytics snippets with fixed IDs. The Google snippet embeds script tags inside a script string. Check browser errors and requests. The standalone cookie banner is not mounted by the layouts. Confirm consent behavior and exclude sensitive receipt details from tracking.

## Deployment and rollback

Use a Next.js-capable host with server execution for the three API routes and dynamic pages. A static file host alone cannot serve these handlers. No specific production platform or automated deployment pipeline is defined here.

1. Record the Git revision and previous working deployment. Install with `npm ci`. Configure the [environment](integrations.md#configuration) separately for staging and production. Keep credentials in the host's secret store.
2. Build with `npm run build`. Ensure the build environment can fetch fonts and the server can reach the configured providers. Deploy the application with its public assets and runtime dependencies.
3. For a Node deployment, run `npm start` behind HTTPS. To choose a port, run `npm start -- -p 8080`. On a managed platform use its Next.js runtime. Verify the public origin used in return URLs.
4. Check the root redirect, both locales, metadata routes, static assets and browser console. Run provider tests only in an isolated sandbox with controlled callbacks and recipients. Confirm provider records separately.
5. Monitor server error rates, Chapa failures and email delivery. For a regression, restore the last working deployment and compatible configuration, keeping revoked keys disabled. Repeat smoke checks and reconcile payments in progress with provider records before retrying anything. There are no local database migrations to reverse.

## Troubleshooting

| Symptom | Where to look |
| --- | --- |
| Build reports `ENOTFOUND fonts.googleapis.com` | Check DNS and outbound access to Google Fonts and its font asset hosts. Retry the build after restoring access. |
| A page works locally but fails on a case-sensitive host | Compare each import with tracked filenames using `git ls-files public`. Check capitalization, extensions and spaces. |
| A translated heading is empty | Compare the exact nested dictionary key and component prop. For navigation, profiles or events, check the inline bilingual data. |
| Unprefixed URL fails | Use `/en/...` or `/am/...`. Only the root redirect is configured in the active build. |
| Chapa returns 503 or 502 | For 503 check that the server has a key and was restarted. For 502 inspect provider status and submitted details in the sandbox. |
| Receipt has only a heading and back button | Check the return query and verification response in browser developer tools. A missing reference or request error hides the details. |
| Contact form reports success without mail | Inspect the nested Resend error, sender identity, recipient configuration and provider delivery records. |
| Social preview points to localhost | Configure the public metadata base and reconcile relative and hardcoded image URLs in the locale layout. |
