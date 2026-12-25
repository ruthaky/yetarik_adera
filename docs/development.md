# Architecture and routes

[Home](../README.md) · [Integrations](integrations.md) · [Operations](operations.md)

## How a request becomes a page

1. [Next configuration](../next.config.ts) redirects `/` to `/en` with HTTP 307. For other pages, the first path segment becomes `params.lang`. Use explicit locale paths for links.
2. [Root layout](../app/layout.tsx) imports global CSS, sets the document language to English and paints the textured SVG background. [Locale layout](../app/%5Blang%5D/layout.tsx) adds social metadata, scripts, Noto Serif Ethiopic, MantineProvider and the navbar.
3. The seven content routes set `dynamic = "force-static"`. Their server pages await `params`, load a dictionary and pass a section to a component. The production build lists the payment pages and API handlers as dynamic.
4. Client components manage interactions with React state and effects. Profile lists, images and translations ship with the app. There is no CMS, database, user account system or background worker in this repository.
5. Pages or their sections opt into [the shared footer](../app/shared/footer/footer.tsx). Check existing layout ownership before adding shared elements. The donation and receipt pages already render another navbar inside the layout.

## Route index

Replace `L` with `en` or `am`. Paths in the last column are relative to [app/[lang]](../app/%5Blang%5D/). Each route starts at its own `page.tsx`. The home page starts at the locale root. The `home` directory holds components.

| URL | Dictionary key | Main implementation |
| --- | --- | --- |
| `/L` | `heroSection` | `home/index.tsx` gallery and links |
| `/L/about` | `aboutpage` | `about/sections/aboutsection.tsx` |
| `/L/martyrs` | `martyrspage` | `martyrs/martyrspage.tsx` search and profiles |
| `/L/members` | `memberspage` | `members/memberspage.tsx` board profiles |
| `/L/events` | `eventPage` | `events/eventPage.tsx` event lists and galleries |
| `/L/get-involved` | `getInvolved` | `get-involved/index.tsx` testimonials, contact and donation links |
| `/L/contact-us` | `contactPage` | `contact-us/sections/index.tsx` contact form |
| `/L/donate` | Inline copy | `donate/page.tsx` ETB and USD options |
| `/L/donate/receipt` | Inline copy | `donate/receipt/page.tsx` verification result |
| `/L/chapa` | Inline copy | `chapa/page.tsx` fixed-amount example |

[API routes](integrations.md) live outside the locale tree. The metadata routes are `/robots.txt` and `/sitemap.xml`. Global and localized missing-page components live in `app/not-found.tsx` and `app/[lang]/not-found.tsx`.

## Localization

[The server-only loader](../app/%5Blang%5D/dictionaries.ts) dynamically imports [English](../app/%5Blang%5D/dictionaries/en.json) or [Amharic](../app/%5Blang%5D/dictionaries/am.json). An unsupported locale or failed import calls `notFound()`. There is no per-key fallback. Missing keys can produce blank UI because many props use `any`. The payment pages bypass this loader.

[The navbar](../app/shared/navbar/navbar.tsx) maintains its own bilingual `navLinks` and flag map. Switching languages replaces the first segment of `usePathname()`. Query parameters are lost, including receipt references. The switcher does not set a locale cookie.

[proxy.ts](../proxy.ts) contains cookie and Accept-Language negotiation code. The locked Next.js 15.5.12 build does not register it as middleware. In a production smoke test, `/about` returned 404 and `/fr/about` returned HTTP 200 despite the loader's missing-page path. Inspect the rendered result when testing invalid routes. Do not depend on the status alone.

## Content maintenance

### Change text or add a route

For a text edit, find the section in the table and update the same nested key in both JSON files. Preserve capitalization, arrays and any formatting expected by the component. Check inline copy, navigation and footer text separately. Rebuild to publish.

For a new page, add a section such as `history` with a `heading` string in both dictionaries. Create `app/[lang]/history/page.tsx` following the existing server page pattern.

```tsx
import { getDictionary } from "../dictionaries"

export const dynamic = "force-static"

export default async function Page({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const { history } = await getDictionary(lang)
  return <main className="px-6 pt-32"><h1>{history.heading}</h1></main>
}
```

Add a `history` slug with both labels to `navLinks` if it belongs in the menu. Review the footer, sitemap and both localized URLs. Keep the loader on the server. Pass serializable props to a separate `"use client"` component for browser interactions.

To support another language, extend both the loader map and locale guard, add the dictionary, update the navbar and audit components that explicitly choose between English and Amharic. Include profile and event fields, fonts, document language, metadata, payment return paths and any future middleware.

### Edit profiles and events

| Change | Source and procedure |
| --- | --- |
| Memorial biography | Import a portrait from `@/public/martyrs/` in [martyrs.ts](../app/%5Blang%5D/martyrs/data/martyrs.ts). Add one record to the appropriate `Martyrs`, `Martyrs2` or `Martyrs3` array. Provide `image` and bilingual `name` and `description`. The page merges the groups and filters the current language's display name by case-insensitive substring. |
| Board member | Edit `members` in [memberspage.tsx](../app/%5Blang%5D/members/memberspage.tsx). Supply an imported image, bilingual name and title, and optional bilingual description. Check the detail dialog and scroll restoration. |
| Event | In [eventPage.tsx](../app/%5Blang%5D/events/eventPage.tsx), add to `upcoming_events` or `previous_events`. Use `{ en, am }` strings for date, month, title, location and description. Include a link and at least one imported image. Verify both calendar labels and move past events manually. |
| Home gallery or testimonials | Edit `images` in `home/index.tsx` or `testimonials` in `get-involved/index.tsx`. Check narrow screens, image order and controls. |

Use exact filename case and spaces when importing assets. Most non-portrait assets live under `public/asset/`. For a public URL omit `public`, for example `/asset/OG.png`. Use approved imagery, meaningful alternative text and compressed files.

## UI and tooling

- [TypeScript](../tsconfig.json) enables strict checking and maps `@/*` to the repository root. Keep browser APIs inside client effects or event handlers when rendering on the server.
- [Tailwind](../tailwind.config.ts) scans `app`, `components` and `pages`. Change global styles in [globals.css](../app/globals.css). The theme defines primary gold `#B27C3A`, charcoal `#2B2A28` and custom marquee and scroll animations.
- [UI primitives](../components/ui/) include buttons, cards, drawers and selects. [cn()](../lib/utils.ts) combines conditional classes with clsx and resolves conflicts with tailwind-merge. Mantine supplies layout and navigation controls. Framer Motion handles transitions.
- Arapey and Noto Serif Ethiopic are loaded through `next/font/google`. Check both scripts for clipping and line wrapping after typography changes.
