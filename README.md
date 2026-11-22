# Church Management – Web (core slice)

React 18 + Vite + TypeScript front end for the Church Management System API.

**Included:** login, role-aware layout, dashboard, members (list, search, filter, detail, create, edit, archive/restore, photo), "My profile", an API client with automatic token refresh.

## Run it

1. Start the API (it should be listening on `https://localhost:7180`).
2. In this folder:

   ```bash
   npm install
   npm run dev
   ```

3. Open <http://localhost:3000> and sign in with the seeded admin account.

The Vite dev server proxies `/api` to the API, so there is no CORS setup in development.
If your API runs on a different address, change `target` in `vite.config.ts`.

## Roles

| Role | Sees |
| --- | --- |
| Admin, Pastor | Dashboard (Congregation, Attendance and Giving tabs), Members, My profile |
| Treasurer | Dashboard, My profile |
| Member | My profile |

Hiding links only improves the experience; the API enforces every rule.

## Production build

```bash
npm run build      # type-checks, then outputs dist/
```

Serve `dist/` from any static host (with a fallback to `index.html` for client-side routes) and either:

- put the site and the API behind the same domain (proxy `/api`), or
- set `VITE_API_BASE_URL=https://api.example.com` at build time and add the site's origin to `Cors:AllowedOrigins` in the API.

## Notes

- The access token lives in memory; the refresh token is in `localStorage` so a page reload keeps you signed in. That is convenient but readable by any script on the page, so keep dependencies lean and add a strict Content-Security-Policy when deploying.
- Member photos need the auth header, so they are fetched as blobs rather than plain `<img src>`.
- Editing uses the API's `rowVersion`; a 409 shows a "Reload latest" prompt.

## Also included

- **Attendance** (Admin, Pastor): gatherings list with filters, create/edit, and a tick-list page that saves the full present list plus visitor count. Attendance is view-only 24 hours after it was first recorded.
- **Ministries** (everyone can browse; Admin/Pastor create and edit): roster with add, change role and remove for Admin, Pastor and that ministry's leaders.
- **Users** (Admin): create accounts, change roles, activate/deactivate. Admins can link a sign-in account to a member from the member's page.
- **My profile** also shows your ministries and recent attendance.

- **Giving** (Admin, Pastor, Treasurer): Admin and Treasurer manage batches; a Pastor sees the totals view only. Batches with a declared total, a "Record collections" form (no giver is captured), edit and void with a reason, and a Close button that only enables when the recorded contributions match the declared total. Only an Admin can reopen a closed batch, within an hour of closing, with a logged reason (other users see the button greyed out with a "Forbidden" note until the API enforces it). Giving types are managed on their own page.
- **Reports** (Admin, Pastor, Treasurer): attendance summary (Admin, Pastor) and giving summary by type (all three), for any date range (quick ranges include This month and Last month), each compared with the previous period of the same length, with charts and CSV export. Everything on the page follows the one From/To range. Pastors see totals only, never individual gifts.

- **Passwords:** "Forgot your password?" on the login page, the reset page the emailed link opens (`/reset-password?email=...&token=...`), and "Change password" under Settings. Both reset and change sign you out everywhere (the API revokes every session), so you land on the login page with a notice.

The reset email link is built by the API from `Email:FrontendBaseUrl`. Keep that equal to the address the site is served from (`http://localhost:3000` in development).

- **Members:** while adding or editing a member you can create a new household on the spot ("+ New household"); it is selected for the member automatically.
- **Import members from CSV** (Admin, Pastor): "Import CSV" beside "Add member". The page explains the columns, offers a template to download, shows a preview with every problem flagged, then creates the members with a progress bar. Only First name, Last name and Gender are required. Rows that fail are listed and can be downloaded as a CSV (with a Problem column) to fix and re-import. Households named in the file are matched to existing ones or created.
- **New user:** search for a member to link the account to. Name and email are filled from the member, and the account is linked as soon as it is created.
- **Themes:** under Settings > Appearance, pick Light, Dark, Same as device, or one of three church themes: Matte Stone (greige and wine, flat with a fine grain), Summer Linen (linen texture, terracotta and sea blue) or Spring Garden (greens with a blossom glow). The choice is remembered on that device. The sign-in, forgot-password and reset-password pages keep a small light/dark toggle in the corner. A theme is a block of colour variables in `src/index.css` (`:root[data-theme='...']`); to add one, copy a block, add its name to `FIXED_THEMES` in `src/theme.ts`, to the inline script in `index.html` and to the list in `SettingsPage.tsx`.
- **Sidebar:** icons on every item, collapsible to an icon-only rail (remembered between visits), with My profile and Settings at the bottom. Sign out is on the My profile page (with a confirmation), including when your account is not linked to a member. The old `/me/password` address redirects to Settings.
- **Calendar** (everyone): a month view of church events with a panel for the selected day. Admin and Pastor add, edit and delete events (title, date, details). Needs the API's `/api/v1/events` endpoints and a new migration (`dotnet ef migrations add AddEvents`).
- **Messages** (Admin): send a text message to all active members, first-time visitors (optionally only those added in the last N days), one ministry, or chosen members. `{FirstName}` and `{FullName}` are filled in per person, you see how many people it reaches (and who is left out) before sending, and a sent message shows live progress with any failures. Needs the API's `/api/v1/sms` endpoints and the BMS settings described in the API change notes.

## OVERSEER branding

- **Intro screen** (`index.html`): the logo fades in from dark over about 2.5 s and crossfades into sign-in at about 4 s. It plays once per browser session, never when you are already signed in, and any click, tap or key skips it. With "reduce motion" on it shows a still logo for 1 s. Add `?intro=off` to the address to turn it off (handy for tests).
- **Artwork** lives in `public/brand/` (`wordmark-light.png` for dark backgrounds, `wordmark-dark.png` for light ones, `emblem.png`) and `public/icons/` (favicon, app icons). Replace the files, keep the names.
- **Branding layer** (`src/branding/`): reads the public `GET /api/v1/branding` and falls back to OVERSEER if it is missing or fails. The result is cached in the browser so repeat visits are instant.
- **Settings > Church profile** (Admin and Pastor): church name and logo, with a preview on every theme. Pictures are checked, scaled to 512 px and re-saved as PNG in the browser (which removes hidden metadata), then checked again by the API.
- **Church code at sign-in** is hidden until the API serves several churches. Set `VITE_MULTI_TENANT=true` in `.env` to show the field; the code is sent as `churchCode` on sign-in so the account is checked against that church. It never changes how the page looks.
- **The sign-in pages and the back office always show OVERSEER** (the PNGs in `public/brand`). A church's own name and logo only appear inside the app for a signed-in church user (menu, browser tab); they are fetched with the sign-in token, so one church can never see another's.
- The app can be installed from the browser (`public/manifest.webmanifest`).

## Back office and plans

- Users with the `SuperAdmin` role land on `/platform` (own layout, no church menu): Overview, Churches (create, record payment, change plan, suspend, cancel, reactivate) and Plans (prices, limits, messaging, own name/logo).
- Church users get `GET /entitlements` (`EntitlementsProvider`). It drives the renewal banner, the "Your plan" card in Settings, and the upgrade notices on Messages and Church profile.
- Expired, suspended or cancelled churches are read-only: the API answers writes with 402 and the banner explains why.
- The UI only hides things; the API enforces every rule. See `EDITS.md` in platform-api.zip for the server side.

## Activity log (back office)
`/platform/activity` shows what churches did in the last 7 days (requests, sign-ins, data changes, errors), filtered by church, level, kind or **support code**
(the code a user sees on an error screen). Each church page also has a "Last 7 days" summary with the endpoints failing most.
The data comes from the API (`docs/ACTIVITY-LOG.md` in the API repo).

## Hosting (Cloudflare)
The site is static, so it is hosted on Cloudflare (free, no CPU quota, unlimited static bandwidth). `.github/workflows/deploy-cloudflare.yml` builds it on every push to `main` and
publishes `dist/` with `wrangler.jsonc`, which also makes unknown paths return `index.html` (so refreshing `/platform/activity` works). `public/_headers` sets caching and security headers.

One-time setup:
1. Create a free Cloudflare account. Copy the **Account ID** (Workers & Pages overview page).
2. My profile -> API Tokens -> Create Token -> template **Edit Cloudflare Workers**. Copy the token once.
3. In this repo (Settings -> Secrets and variables -> Actions) add the secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and `VITE_API_URL` (the API address: `https://...`, no trailing slash, no `/api`).
   Optional repository variable `VITE_MULTI_TENANT=true` to show the church-code field at sign-in.
4. Run the workflow. The site address is shown in its log: `https://overseer-web.<your-subdomain>.workers.dev`.
5. On the API (Azure) set `Cors__AllowedOrigins__0` and `Email__FrontendBaseUrl` to that address (no trailing slash) and restart it.

## Security headers

`public/_headers` sets a Content-Security-Policy and other headers on the deployed site. The two inline scripts in `index.html` are allowed by their SHA-256 hash, and `npm run build` fails (`scripts/check-csp.mjs`) if you change one without updating the hash. The policy allows API calls to `https://*.azurewebsites.net`: if the API moves to another domain (for example a custom domain), add it to `connect-src`.
