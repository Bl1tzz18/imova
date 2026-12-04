# Development guide

How to run, build, and test the IMOVA stack locally — Docker Compose commands, the
backend-only/frontend-only dev loops, EF Core migrations, and a `dotnet test`/`vstest` quirk
specific to some sandboxes.

## Running the stack

Run all services together via Docker Compose — this is the primary way to run and test the app as
a whole (it's the only way to get PostGIS, and matches how it actually deploys):

```bash
docker compose up -d --build   # build and start postgres, backend, frontend
docker compose ps              # check status
docker compose logs backend    # or frontend / postgres
docker compose down            # stop (add -v to also drop the postgres volume)
```

The backend applies EF Core migrations automatically on startup (`dbContext.Database.Migrate()` in
`Program.cs`) — no manual migration step needed to run the stack.

A local .NET 10 SDK lets `dotnet build`/`dotnet run`/`dotnet ef` work directly without a
container — much faster for quick build/test loops than round-tripping through Docker. Use it for
that; still use Docker Compose to actually run/verify the app, since PostGIS only exists there. To
add a migration after changing an entity or its configuration, from the repo root:

```bash
dotnet tool install --tool-path /tmp/ef-tools dotnet-ef   # once per shell/session
/tmp/ef-tools/dotnet-ef migrations add <Name> \
  --project src/backend/Imova.Infrastructure --startup-project src/backend/Imova.Api
```

Build/test the whole solution the normal way — `dotnet build src/backend/Imova.sln`. For running
tests, `dotnet test`'s own console output has been observed to go silent in some sandboxes (exit
code 0, no output) while `dotnet vstest <path-to-dll>` printed normally; try `dotnet test` first
and fall back to `dotnet vstest tests/<Project>/bin/Debug/net10.0/<Project>.dll` if it goes quiet.

Integration tests use their **own database**, `imova_test`, on the same compose Postgres — never the
dev `imova` database. Every run **drops and recreates it** before the first test, then migrates and
seeds it (`tests/Imova.IntegrationTests/TestSupport/TestDatabase.cs`), so each run starts clean —
don't keep anything in it you want to see after the run. Set `IMOVA_TEST_CONNECTION_STRING` to use
another server; the database name must end in `_test` (anything else is refused rather than
dropped). The default is `Host=localhost;Port=5432;Database=imova_test;Username=imova;Password=imova`.

`Imova.IntegrationTests` needs a reachable Postgres (it runs the real `Program.cs` startup,
migrations included) — point it at the running compose Postgres (`localhost:5432`).

If a one-off SDK *container* is ever needed instead (e.g. no local SDK in some other environment),
mount the repo root, not just `src/backend` — `Directory.Build.props`/`Directory.Packages.props`
live at the repo root and MSBuild won't find them otherwise:

```bash
docker run --rm -v "$(pwd)":/repo -v imova-nuget-cache:/root/.nuget/packages -w /repo \
  mcr.microsoft.com/dotnet/sdk:10.0 bash -c "dotnet build src/backend/Imova.sln"
```

The frontend is a Next.js Server Component that fetches from the backend server-side using the
`API_URL` env var, which docker-compose sets to `http://backend:8080` (the Docker service name) —
not `localhost`. If running the frontend outside Docker, `API_URL` defaults to
`http://localhost:8080`.

`SITE_URL` (server-only, default `http://localhost:3000`) is the site's own public address: page
metadata (canonical links, the `og:url` of link previews) and the listing page's JSON-LD use it. Set
it to `https://imova.md` in production, or shared links will point at localhost.

Backend CORS origins come from `Cors:AllowedOrigins` (default `http://localhost:3000`; production
`https://imova.md`) — see "CORS" below.

### Backend only

```bash
cd src/backend
dotnet run --project Imova.Api     # needs a reachable Postgres with PostGIS — e.g. `docker compose up -d postgres`
```

### Frontend only

```bash
cd src/frontend/imova-web
npm install
npm run dev                # requires Node 18+ locally
```

Backend test suite exists (`tests/`, see above) but there's no CI pipeline running it yet, and the
frontend still has no linter config beyond `next lint` and no tests.

### Disk space (WSL2)

Every `docker compose up -d --build` leaves the previous image behind as an untagged
("dangling") image, and BuildKit keeps its build cache. Clean up now and then:

```bash
docker image prune -f && docker builder prune -f   # never `docker volume prune` — that's the DB
```

On WSL2 that alone doesn't give space back to Windows: the distro's virtual disk
(`%LOCALAPPDATA%\Packages\CanonicalGroupLimited.Ubuntu_*\LocalState\ext4.vhdx`) grows but never
shrinks by itself. Make it sparse once, from PowerShell, so freed space is returned:

```powershell
wsl --shutdown
wsl --manage Ubuntu --set-sparse true
```

then, back in WSL, `sudo fstrim -av` hands the currently free blocks back to Windows.

## Secrets and configuration

- Docker Compose reads secrets (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `JWT_SIGNING_KEY`,
  `POSTGRES_USER`, `POSTGRES_PASSWORD`) from a root `.env` file — copy `.env.example` to `.env` and
  fill in real values. `.env` is gitignored and must never be committed.
- For running the backend standalone with `dotnet run` (outside Docker), the equivalent secrets
  live in .NET user-secrets rather than `appsettings.Development.json`:

  ```bash
  dotnet user-secrets list --project src/backend/Imova.Api/Imova.Api.csproj
  dotnet user-secrets set "Jwt:Key" "<value>" --project src/backend/Imova.Api/Imova.Api.csproj
  ```

  `appsettings.Development.json` itself is gitignored and kept with empty placeholder values.

## Account emails, rate limiting and proxies

**Sessions.** A login token is only accepted while the account's security stamp is unchanged (the
`sst` claim, checked on every request). Changing or resetting the password, or "Deconectează
celelalte dispozitive" on /account, signs out every other session at once; the session that did it
gets a fresh token. If you rotate or edit `AspNetUsers.SecurityStamp` by hand, that user is signed
out everywhere.

The login token lasts 15 minutes; `src/middleware.ts` in the web app renews it from the
`imova_refresh` cookie before each request (30 days idle with "Ține-mă minte", else 24 hours;
90 days at most — the `Sessions` settings). To watch a renewal locally, set
`Jwt__ExpiryMinutes: "2"` for the backend in docker-compose.yml, sign in, wait a minute and reload:
a new row appears in `RefreshTokens` with the previous one marked `ReplacedAt`.

- **Links in emails** (email confirmation, password reset, new-message notifications) point at
  `App:WebBaseUrl` (compose: `App__WebBaseUrl=http://localhost:3000`; production:
  `https://imova.md`, for the API and the Worker alike). In compose the emails land in
  Mailpit (http://localhost:8025); without an `Email:Host` they're only logged.
- **Link tokens** are ASP.NET data-protection tokens, valid 24 h. The key ring is stored in Postgres
  (`DataProtectionKeys` table), so links survive a backend rebuild/restart. Deleting that table's
  rows invalidates every outstanding link.
- **Auth rate limit** (`RateLimiting:Auth` — `Enabled`, `PermitLimit` = 10, `WindowSeconds` = 60):
  per client IP on login, register, Google sign-in, forgot/reset password, confirm/resend. Hitting it
  locally? Wait a minute, or restart the backend (the counters are in memory).
- **Client IP**: the web app's server actions forward the visitor's IP as `X-Forwarded-For`, and the
  API only believes that header from `ForwardedHeaders:KnownNetworks` (plus loopback). Compose
  trusts `172.16.0.0/12` with one hop. In Azure the Container Apps ingress sits in front of both
  apps (it's the reverse proxy Next needs) and appends what it saw, so the API trusts the private
  ranges and walks back two hops (`ForwardedHeaders:ForwardLimit = 2`), and the web server calls the
  API by its internal app name — see `infra/README.md`, "Custom domain".
- **Login lockout**: 5 wrong passwords lock the account's sign-in for 15 minutes (429). A password
  reset lifts it; so does clearing `LockoutEnd` in `AspNetUsers`.
- **CORS** (`Cors:AllowedOrigins`, array): the origins whose browser JS may call the API directly
  (photo uploads to the SAS URL are separate — that's storage's CORS). Defaults to
  `http://localhost:3000` when unset; production must list the site's own origin(s), e.g.
  `Cors__AllowedOrigins__0=https://imova.md`.
- **Photo uploads** need a signed-in owner: `upload-url`/`confirm` go through the web app's server
  actions (`requestPhotoUploadUrl`/`confirmPhotoUpload`), only the file PUT to storage is done by the
  browser. Before a listing exists, the first user to upload under its id owns that id.

## Worker (background jobs)

`Imova.Worker` runs next to the API (compose service `worker`, same database and email settings)
and hosts scheduled jobs, each on its own timer (`ScheduledJobWorker<TJob>`, jobs implement
`IScheduledJob` and live in Application). It never runs migrations; it starts after the backend and
simply retries a failed run on its next tick.

| Job | Interval setting (default) | What it does |
| --- | --- | --- |
| `SavedSearchAlerts` | `SavedSearchAlerts:IntervalSeconds` (300) | emails new matches for saved searches |
| `FavoriteAlerts` | `FavoriteAlerts:IntervalSeconds` (3600) | emails people who saved a listing when its price changes (≤1 a day per listing) or it ends |
| `ListingExpiry` | `ListingExpiry:IntervalSeconds` (3600) | Active listings live 6 months (`Listing.ActiveMonths`); reminder email 7 days before, then Expired + email |
| `AbandonedPhotoCleanup` | `PhotoCleanup:IntervalSeconds` (21600) | deletes photos (blob + row) whose listing was never created, after 7 days |
| `PhotoSizeBackfill` | `PhotoSizes:IntervalSeconds` (300) | makes the display sizes of photos that lack the current `PhotoSizes.CurrentVersion` (100 per run, newest first) |
| `DataRetentionCleanup` | `DataRetention:IntervalSeconds` (86400) | the retention limits the privacy policy states: ended listings 12 months after their last change (`Listing.EndedKeepFor`), conversations 24 months after the last message unless a report is open (`Conversation.InactiveKeepFor`), the IP on admin audit entries after 12 months (`AdminAuditEntry.IpKeepFor`) |

Compose sets these to 60 seconds so they're quick to try; emails land in Mailpit. To see
expiry locally, move a listing's `ExpiresAt` in the database (e.g. `now() + interval '3 days'` for
the reminder, `now() - interval '1 minute'` to expire it) and wait a minute.

- It shares the API's data-protection key ring (`ApplicationName` "Imova.Api" + the
  `DataProtectionKeys` table), so the unsubscribe links it puts in emails verify in the API.
- After changing Application/Infrastructure code, rebuild it too:
  `docker compose up -d --build backend worker`.
- Run it outside Docker with `dotnet run --project src/backend/Imova.Worker` and a
  `ConnectionStrings:Default` pointing at the compose Postgres.

## Languages in the address and SEO

The site's language is part of every page address: Romanian has no prefix (`/search`), Russian
and English do (`/ru/search`, `/en/search`). Search engines never send cookies, so this is what lets
them index all three. Every page lives under `src/app/[locale]/`; `src/middleware.ts` maps the
address onto that segment (next-intl, `src/i18n/routing.ts`), after renewing the session.

- **Links and redirects:** use `Link`, `useRouter` and `usePathname` from `@/i18n/navigation`
  (never `next/link` or next/navigation's router), and on the server `return redirectTo(path)` /
  `permanentRedirectTo(path)` from `@/i18n/redirect`. They keep the visitor in their language.
  `notFound` and `useSearchParams` still come from `next/navigation`. A plain `<a>` (downloads,
  route handlers) needs `localizedPath(locale, path)` from `@/i18n/localePaths`.
- **The cookie** (`NEXT_LOCALE`) only steers an unprefixed *page visit*: someone whose language is
  Russian or English who opens `/search` (an old link, a bookmark) is sent to `/ru/search`. Opening
  a prefixed page sets the cookie; the language switcher sets it and moves to the same page in the
  other language. The browser's Accept-Language is ignored on purpose.
- **hreflang:** every page answers with a `Link` header naming its address in all three languages
  (built from `SITE_URL`); listing, agency, search and home pages also set a per-language canonical.
- **Listing addresses:** `/property/100015-apartament-2-camere-botanica` — the short number finds
  it (`GET /api/v1/listings/by-number/{n}`), the words come from the title
  (`lib/listing/listingUrl.ts`, Romanian diacritics and Cyrillic in Latin letters). Any other
  words, or an old `/property/<guid>` link, get a permanent redirect to that address.
- **Sitemap and robots:** `/sitemap.xml` is an index of `/sitemaps/pages.xml` (home, agencies,
  search per transaction × type, agency pages) and `/sitemaps/listings-N.xml` (10 000 public
  listings each, from `GET /api/v1/sitemap/listings?page=N`), each page once per language with
  its hreflang alternates. `/robots.txt` keeps private pages out in every language. Both are
  built per request — `SITE_URL` must be the real domain in production.
- **Search pages:** only plain searches (transaction, one type, a place, page 1) are indexed;
  anything narrower is `noindex, follow` (`lib/search/indexing.ts`).
- **Emails and Telegram** link to the recipient's language (`AppOptions.WebUrl(path, language)`).
- **Share card:** pages without their own image use `public/images/og-default.jpg` (1200×630).
- **The site itself:** the home page carries schema.org `Organization` + `WebSite` JSON-LD
  (`lib/seo/siteJsonLd.ts` — name, logo, contact@imova.md; add each social profile to
  `SOCIAL_PROFILES` once it exists, it becomes `sameAs`). `/llms.txt` (`lib/seo/llmsTxt.ts`) is a
  short English summary of the site and its public pages for AI assistants. AI crawlers aren't
  blocked in robots.txt, on purpose.

### Search engines

Tracked as Jira **KAN-33**. Once `https://imova.md` is live (`SITE_URL` and
`App:WebBaseUrl` = `https://imova.md`):

1. Check `https://imova.md/robots.txt` ends with `Sitemap: https://imova.md/sitemap.xml` (localhost
   there means `SITE_URL` isn't set) and that `/sitemap.xml` opens.
2. **Google Search Console** — add a *Domain* property `imova.md`, verify with its DNS TXT record:
   the zone is in Azure, so add the `google-site-verification=…` value to `apex_txt_extra` in
   `infra/shared/terraform.tfvars` and apply `shared` (keep the record afterwards — removing it
   unverifies the property). Then *Sitemaps* → submit `sitemap.xml`.
3. **Bing Webmaster Tools** — *Import from Google Search Console*.
4. **Yandex Webmaster** — add `https://imova.md`, verify, add the sitemap.
5. A week later: Search Console → *Pages* shows listings being indexed (about 3 × the active
   listings — one per language).

## Terms of use and Privacy policy

`/terms` and `/privacy` (KAN-10). The text lives in `src/frontend/imova-web/src/content/legal/`,
one file per document and language (`terms.ro.ts`, `privacy.en.ts`, …), as data: sections of
paragraphs, lists and tables, with three inline marks — `[label](/path)`, `**bold**` and `{{…}}`
for a placeholder still to fill in (`lib/legal/document.ts`; while any `{{…}}` is left the page
shows a "preliminary version" notice — none are left now). The operator is named only as "IMOVA
(imova.md), Republic of Moldova" with contact@imova.md, until a company exists: then add its name,
IDNO and address to the "operator" section of the Terms and the "controller" section of the policy
(all three languages) and bump the version. The policy promises database backups kept ≤7 days and
server logs ≤90 days — configure production to match. The Romanian text prevails; Vitest
(`content/legal/legal.test.ts`) checks that all three languages have the same sections and blocks
and that every link points at a real page.

Registration (and a Google sign-in that creates the account) must send the current version
(`acceptedTermsVersion`), stored as `TermsVersion` + `TermsAcceptedAt` on the account; anything
else is a 400 `legal.termsNotAccepted`. **When the text changes in substance, bump both
`LEGAL_VERSION` (`src/lib/legal/version.ts`) and `LegalTerms.CurrentVersion` (Application)** — a
test fails if they differ. Asking existing users to accept a new version isn't built yet.

Every HTML email links to the policy at the bottom: `EmailLayout.Page` takes a required
`privacyUrl` (`AppOptions.PrivacyUrl(language)`), so a new email can't forget it.

**Keep the texts true.** Any change that adds personal data, a new outside service, a cookie or
storage key, a new kind of email or message, a changed retention period, new access to user data,
new user rules or paid features must update the Terms/Privacy (all three languages) in the same
branch — the full trigger list is in CLAUDE.md ("Terms, Privacy and cookies must stay true").

The retention periods in the privacy policy are real: when you change one (`DataRetentionCleanup`,
the visitor marks, sessions, …) change the policy's table too.

## Monitoring (errors, logs, uptime)

The API, the Worker and the web server send their requests, outgoing calls, database timings,
logs and unhandled errors to **Azure Application Insights** through OpenTelemetry. Nothing is sent
unless `APPLICATIONINSIGHTS_CONNECTION_STRING` is set, so local runs, compose and CI are unaffected.

- **Backend:** `Imova.Infrastructure/Monitoring/Telemetry.cs` (`builder.AddImovaTelemetry(...)` in
  both `Program.cs` files). Cloud roles `imova-api` and `imova-worker`. Requests to `/health*` aren't
  recorded.
- **Web:** `src/instrumentation.ts` → `lib/monitoring/telemetry.ts` (`@azure/monitor-opentelemetry`,
  Node runtime only). Cloud role `imova-web`. `onRequestError` records every server-side render,
  route or action error as an exception. **No browser SDK**, on purpose: it would set cookies
  (`ai_user`, `ai_session`) and need a consent banner (see the privacy policy's cookie table). A
  crashed page shows `app/[locale]/error.tsx` (translated, with the error digest that matches the
  logged entry); a crashed root layout shows `app/global-error.tsx`.
- **Volume and noise:** EF Core's per-query Information logs aren't exported (every query is already
  a database span); log lines are never sampled with their trace (`EnableTraceBasedLogsSampler =
  false` — an event or an error must always arrive); the exception middleware's own "fail" line is
  off (`SuppressDiagnosticsCallback`), so only real 500s are errors (logged once by the handler in
  `Program.cs`) and a mistyped password is a Warning event, not an alert. Statsbeat and Live Metrics
  are off.
- **Release tag:** every image takes `--build-arg APP_VERSION=<git sha>` (`App:Version` in .NET,
  `APP_VERSION` in the web image); it shows as the role's version. Without it the version is `dev`.
- **What never leaves:** query values (only parameter names are kept: reset/confirm/delete links,
  SAS signatures, searched addresses) and the Telegram bot token from the Bot API path
  (`TelemetryRedaction` in .NET, `lib/monitoring/redact.ts` in the web app — both tested). Application
  Insights drops the client IP on ingestion by default; never turn `DisableIpMasking` on. Logs
  carry user ids only, never emails (keep it that way). If you add a new outgoing service that
  puts a secret in its URL path, add it to the redaction.
- **Health:** API `/health` (process alive — the container probe) and `/health/ready` (also reaches
  the database, 503 otherwise — the uptime test). The web app has no health route: its uptime test is
  the home page, and Container Apps' default TCP probe is enough (a route would only add Next.js
  spans for every probe).
- **Business events** (`Application/Common/Logging/AppEvents`): one structured log line per
  important action, all with an `Event` property — find them with
  `traces | where isnotempty(customDimensions.Event)`.
  - Commands marked `ILoggedCommand` (sign-up and sign-in, password changes, account deletion,
    admin grants, the whole listing lifecycle and moderation, reports, messaging bans, agencies and
    their members, CSV imports) are logged by `CommandLoggingBehavior`: "ApproveListing succeeded"
    (Information), or "Login refused: auth.invalidCredentials" (Warning; validation refusals are
    Information). Put the marker on new commands someone may later ask about; not on frequent ones
    (read receipts, views).
  - Also: `AccountCreated` (email or Google), `RateLimited` (which limit, which route),
    `MessageFlagged` (the content-filter rule, never the text).
  - **Ids only, by construction:** the behavior copies only Guid-valued properties of the command
    and its result. Every log line in a signed-in API request also carries the caller as
    `CallerId` (`CallerLogScope`) — that's how an approval says which admin did it.
  - Useful queries: sign-ups per day (`Event == "AccountCreated"`), failed sign-ins per hour
    (`Event == "Login"` and refused), who moderated a listing (`Event in ("ApproveListing",
    "RejectListing", "SuspendListing")` by `Id`).

**Production setup (with the infrastructure, KAN-13 — Terraform):**
1. One Log Analytics workspace + one workspace-based Application Insights resource in the same EU
   region; **retention 30 days** (the privacy policy promises at most 90). Daily cap ~0.5 GB so a
   loop can't run up the bill (the first 5 GB/month are free).
2. The connection string as a secret on the three Container Apps
   (`APPLICATIONINSIGHTS_CONNECTION_STRING`). Container Apps' own console logs go to the same
   workspace — same 30 days.
3. **Uptime:** a free outside monitor (Better Stack), not Azure's availability tests (those cost
   $0.000645 per run: ~$17/month for one URL every 5 minutes from 3 locations). Two monitors: the
   home page and the API's `/health/ready` (expect 200). Setup: `infra/README.md`, "Uptime".
4. **Alerts** by email: any exception or error log (e.g. a failed Worker job) in imova-web,
   imova-api or imova-worker in the last 15 minutes, at most one email per hour (one log alert
   rule, ~$0.50/month — `error_alert_enabled` in Terraform).

**Anonymous traffic + the dashboard.** Every full page load by a person (not in-site clicks — Next
strips the headers that tell them from prefetches before middleware; not bots, prefetches or
redirects) becomes a `PageView` custom event from the middleware (`lib/monitoring/pageViews.ts` →
`pageViewEvents.ts`): page kind (`/property/[slug]`), device class, language, referring domain
(`direct` / `internal` / `google.com`…) and `utm_*` tags — no IP, user agent, cookie or id, so it
covers visitors who refuse cookies too. Web log sampling is off (`enableTraceBasedSamplingForLogs:
false`), or rate-limited request sampling would drop them. The Azure workbook
**"IMOVA — trafic și activitate"** (`infra/modules/environment/workbook.tf`) shows them with the
API's business events, errors and response times; 30 days back (workspace retention). To check
the events locally: the Azure exporter only talks HTTPS, so point
`APPLICATIONINSIGHTS_CONNECTION_STRING`'s `IngestionEndpoint` at an HTTPS capture server on
localhost (self-signed, `NODE_TLS_REJECT_UNAUTHORIZED=0`) — plain `http://` is refused silently.

## Product analytics (PostHog) and the cookie banner

Browser-side analytics are PostHog's **EU cloud**, and only where the web app has `POSTHOG_KEY`
(the project's public key — runtime, `lib/api/publicConfig.ts`). Without it (local, CI) there is
no PostHog and **no cookie banner**. To try it locally: `POSTHOG_KEY=phc_… docker compose up -d
frontend` (a throwaway PostHog project; a fake key also works for the banner — requests then 401).

- **Consent** (`lib/consent/consent.ts`, `components/consent/ConsentBanner.tsx`): our cookie
  `imova_consent` = `1:analytics` (accepted) or `1:` (refused), one year; categories are a list so
  marketing (GA4 / Google Ads, later) can join. Bump `CONSENT_VERSION` to ask everyone again. The
  footer's "Setări cookie-uri" reopens the banner. It's a modal `<dialog>` (centred on a computer,
  a bottom sheet on a phone) with "Refuz" and "Accept" identical — never an "Accept" + "Settings"
  pair without a refuse button on the first screen (GDPR / Law 195/2024; EDPB, CNIL fines).
  Escape doesn't close it; focus starts on the title.
- **PostHog** (`components/analytics/AnalyticsProvider.tsx`) is only loaded after "Accept" — before
  an answer and after "Refuz" nothing is sent at all, and `track()` drops events instead of queueing
  them (EDPB Guidelines 2/2023: consent covers cookieless tracking too, so no cookieless mode).
  "Refuz" later opts out and removes PostHog's cookie, storage and opt-out marker. After "Accept":
  PostHog's cookie + localStorage, `identify(accountId)` (never email/name), `reset()` on sign-out,
  session replay with all inputs masked and never on `replayAllowed()`'s pages (messages, account,
  admin, sign-in, one-time links). `before_send` redacts tokens/emails/user ids in URLs
  (`lib/analytics/privacy.ts`). Elements with `ph-no-capture` (the revealed phone, the inbox and
  conversation) are never autocaptured or recorded.
- **Requests** go to our own `/ingest/*` (next.config rewrites to `eu.i.posthog.com` /
  `eu-assets.i.posthog.com`; excluded from the middleware matcher).
- **Events**: `track()` from `lib/analytics/events.ts` (ids and categories only): `listing_viewed`,
  `phone_revealed`, `messaging_app_opened`, `message_started`, `favorite_added/removed`,
  `saved_search_created`, `listing_created`, `search_performed` (`SearchTracker`), plus PostHog's
  pageviews, page leaves and browser exceptions.
- **Account deletion** deletes the PostHog person and their events (`PostHogAnalyticsErasure`, API
  settings `PostHog:ProjectId` + `PostHog:PersonalApiKey`; without them a no-op).
- **PostHog project settings** to set by hand: EU cloud; *Discard client IP data* on; data retention ≤12
  months and recordings 30 days (what the privacy policy promises). Terraform: `posthog = {
  project_key, project_id }` in `envs/<env>/main.tf` + the `posthog-personal-api-key` secret.

## Telegram bot

Alerts can also go to Telegram. The bot runs in the **Worker** (`TelegramUpdatePoller`,
long polling — no webhook, no public endpoint); the API only builds the "Conectează Telegram"
link and never sees the token.

- **One bot per environment.** Telegram lets only one process poll a bot (a second gets 409), so
  local work uses its own dev bot, never the production one. Create bots with @BotFather (`/newbot`).
- **Locally:** put the dev bot in `.env` — `TELEGRAM_BOT_TOKEN` (`1234567890:` + 35 characters,
  plain ASCII, no quotes or spaces) and `TELEGRAM_BOT_USERNAME` (without the @). Compose passes the
  username to the backend and both to the worker. Without a username the account page shows no
  Telegram block; without a token the worker doesn't start the bot. Outside Docker:
  `dotnet user-secrets set "Telegram:BotToken" "<token>" --project src/backend/Imova.Worker`.
- **Production:** the live bot's token goes in Key Vault, only for the Worker.
- **Connecting:** /account → Notificări → "Conectează Telegram" gives a `t.me/<bot>?start=<code>`
  link (one-time code, 15 minutes, stored as a SHA-256 hash). Pressing Start connects that
  Telegram account (one chat per account, one account per chat); `/stop` or "Deconectează"
  disconnects; a chat that blocks the bot is dropped. Commands: `/cautari` (saved searches), `/stop`.
- On start the worker sets the bot's command menu and descriptions (ro default, en, ru).
- **Saved-search alerts:** each search has `AlertChannels` (Email, Telegram or both; set on
  /saved-searches). A new search gets Telegram too when the account has it connected. The alert job
  (`SavedSearchAlerts`, every 60 s) sends one Telegram message per listing (photo, price, place,
  "Vezi anunțul" + "Oprește alerta", max 5, then "and N more"); a Telegram-only search whose chat is
  gone falls back to email. Photos on a URL Telegram can't reach (local Azurite) are uploaded instead.
- To see an alert locally without publishing anything, move a saved search's watermark back:
  `update "SavedSearches" set "AlertFrequency"=2, "LastAlertedUpTo"=now()-interval '90 days' where "Id"='…';`
  — within a minute its existing matches arrive as new.
- Telegram won't link to `localhost` (a button to it rejects the message, a text link is dropped), so
  locally the "Vezi anunțul" / saved-search links are simply left out; on the real domain they're there.
- The HttpClient for the Bot API logs nothing (the token is in every request path) — keep it that way.
- A 404 from every Bot API call means the token is wrong.

## Photo sizes

Every listing photo is shown from JPEG copies made from the upload, never from the original:
`{guid}_400.jpg` (thumbnails), `_800.jpg` (cards, alert emails) and `_1600.jpg` (listing page,
viewer, `og:image`), next to the original in the same container (`PhotoSizes` in
Application/Features/Media/Sizes). They're made with ImageMagick (Magick.NET, `MagickPhotoResizer`)
when an upload is confirmed — upright (EXIF orientation), sRGB, metadata (GPS!) stripped, never
enlarged; HEIC/HEIF uploads become visible in every browser this way. A file ImageMagick can't
read is refused (`upload.notAnImage`); a storage hiccup only leaves the sizes to the Worker's
`PhotoSizeBackfill`, and until then the DTO's three URLs are the original. To remake every photo's
sizes (new sizes, other quality), bump `PhotoSizes.CurrentVersion`. Server-written blobs are
served with `Cache-Control: public, max-age=31536000, immutable` (their names never get new
content). The Docker images publish for `linux-x64` only, which keeps the other platforms' native
ImageMagick builds (~240 MB) out of them.

## Deploying (Azure)

Everything is in [`infra/README.md`](../infra/README.md): Terraform for the `dev` and `prod`
environments (Container Apps, PostgreSQL Flexible Server, Blob Storage, Key Vault, Application
Insights) plus one shared registry and the imova.md DNS zone, the monthly costs, first-time setup
and `infra/scripts/deploy.sh` (build the images once, release the same tag to dev, then prod).

**One image per app for every environment:** nothing environment-specific is baked in at build
time. The web app reads `API_URL`, `PUBLIC_API_URL` (the API's address as the *browser* reaches
it: uploads, typeaheads, the messaging hub) and `SITE_URL` when it starts; the root layout hands
`PUBLIC_API_URL` to the browser as a JSON `<script id="imova-public-config">`
(`src/lib/api/publicConfig.ts`). Compose sets `PUBLIC_API_URL=http://localhost:8080`; a plain
`npm run dev` falls back to `NEXT_PUBLIC_API_URL`, then `http://localhost:8080`.
