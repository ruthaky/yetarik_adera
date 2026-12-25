# Yetarik Adera

Yetarik Adera is an English and Amharic memorial website honoring Ethiopian imperial government officials and their colleagues. Visitors can search biographies, meet the board, browse events, contact the organization and donate.

The application uses the Next.js App Router with React and TypeScript. Content lives in the repository. Next.js route handlers connect the browser to Chapa and Resend. A separate Stripe Payment Link handles USD donations.

**Before using live services**, review the [release checklist](docs/operations.md#before-a-live-release). The source includes a Resend credential that should be revoked and a third-party test callback for Chapa. Neither is needed to browse the site locally.

## Run locally

Use Node.js and npm. The reference environment uses Node 24.4.1 and npm 11.4.2. The repository includes a version 3 npm lockfile. Run these commands from a fresh checkout.

```sh
git clone https://github.com/ruthaky/yetarik_adera.git
cd yetarik_adera
npm ci
npm run dev
```

Open [English](http://localhost:3000/en) or [Amharic](http://localhost:3000/am). The root redirects to English. Use the port printed by Next.js if 3000 is busy. Font compilation needs access to Google Fonts. A basic local session requires no database, migrations or provider keys.

For local browsing, leave Chapa disabled, avoid submitting the contact form and skip the external Stripe checkout. The email route has its own embedded configuration even with an empty environment. See [configuration and API behavior](docs/integrations.md) before testing integrations.

## Developer handbook

| Task | Guide |
| --- | --- |
| Find a page, trace rendering or change styles | [Architecture and routes](docs/development.md) |
| Translate text, add a biography, update an event or create a page | [Content maintenance](docs/development.md#content-maintenance) |
| Configure the environment, trace a payment or inspect JSON contracts | [Donations and email](docs/integrations.md) |
| Test changes, troubleshoot errors, deploy or roll back | [Operations](docs/operations.md) |

## Commands

| Command | Use |
| --- | --- |
| `npm ci` | Install the locked dependency tree. Replaces existing `node_modules`. |
| `npm run dev` | Start the development server with hot reload. |
| `npx tsc --noEmit --incremental false` | Check types without writing build output or an incremental cache. |
| `npm run build` | Compile the production application into `.next/`. Stop the dev server first if using the same directory. |
| `npm start` | Serve an existing production build. |
| `npm run lint` | Invokes `next lint`. ESLint and its configuration are absent from the checked-in setup. This may prompt for setup. |

There is no `npm test` script or checked-in CI workflow. Use the [manual checks](docs/operations.md#smoke-tests) alongside type checking and a production build.
