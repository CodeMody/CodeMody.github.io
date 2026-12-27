# CodeMody.github.io

Personal site for [CodeMody](https://github.com/CodeMody) — built straight from the GitHub repos.
Handwritten HTML, CSS and JS: no frameworks, no build step, no dependencies.

**Keynote edition.** The page is staged like an Apple product film: full-viewport
panels alternating black and white, oversized display type, blue pill buttons,
and white cutaway panels in between.

Live at <https://codemody.github.io> — pushing to `main` redeploys via GitHub Pages.

## Run it

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server
```

Security headers: GitHub Pages sends no custom response headers — a
long-standing limitation — so the page enforces what it can on its own: a
`<meta http-equiv="Content-Security-Policy">` in the `<head>`, written for
this page as it is: same-origin scripts and styles plus Google Fonts, the
GitHub API call via `connect-src`, and `'unsafe-inline'` only for scripts —
the inline head script needs it (a nonce would work in a meta policy too, but
on a static site the nonce is public in the same document, so it buys nothing
over `'unsafe-inline'`), and every style now lives in `styles.css`, so styles
need no exception at all. `_headers` holds the full target set — CSP, `nosniff`,
`Referrer-Policy`, `X-Frame-Options` — and takes effect as-is the day the
site lands on a `_headers`-aware host or a CDN with header rules (browsers
also ignore `frame-ancestors` and `report-uri` inside a meta CSP, so framing
stays unrestricted on plain Pages). `.nojekyll` skips the Jekyll build so the
site serves the repo as-is — `_headers` ships untouched.

Static SEO plumbing ships alongside: `robots.txt`, `sitemap.xml`, a
design-matched `404.html` (same frosted nav, same hero chevron — no cousin
template), a small `favicon.png` cut from the avatar, Person JSON-LD in the
head, a canonical link, `og:locale`, and a 1200×630 `og-image.png` — with
`og:image:width`/`height`/`alt` — behind `og:image` and `twitter:image`
(`summary_large_image`).

## The page

- Full-viewport **keynote panels**, one statement per screen — strictly
  alternating black and white (the white cutaways are About, the lineup and
  Contributions, in Apple's `#f5f5f7` grey)
- **Frosted hairline nav** (blurred, 12px links) with scroll-spy — below
  720px it folds into two rows (links under the logo and CTA) instead of
  hiding the links away, and at <=340px the wrapped rows center instead of
  leaving a lone link pinned left; every link keeps its >=24px tap target
  at every width (the padding was hoisted out of the mobile media query);
  **Projects** points at the lineup grid (the actual repo index, tracked by
  the scroll-spy), and the featured DigiBall panel sits above it unanchored
- **Hero** — *Play. Build. Ship.* staged out one line at a time, gradient
  accent word, spotlight glow, and a **stats strip** that counts up
  (2×2 grid on narrow screens, single column only below ~340px); the
  avatar ships as WebP with a 2× (176 px) PNG fallback (and for JSON-LD)
- **DigiBall** as the featured product: chip, gradient tagline
  *"A ball that plays along."* and a grid of **spec tiles**
  (core, sampling, BLE frames…)
- **The lineup**: every public repo as a rounded card with live star counts
  and hover lift — the **whole card is the link** to GitHub (the circular ↗
  is the visual cue, and the focus ring rings the whole card, not just the
  title); the language+arrow footer row is pinned to the card bottom so
  every card in a row ends at the same height, and description code chips
  stay on one line instead of splitting mid-token; **pill filters** hide
  empty tabs and balance 2/2 below ~480px; a repo the grid doesn't have yet
  gets its card **minted automatically** from the API (the repo's topics
  pick the tab)
- **Stack**: language bars filled with real language-detector byte counts —
  a snapshot as of the last push, not a live feed — with an Apple-style
  footnote marker; below ~480px each bar becomes two rows (label and
  percent over a full-width track) and even a 0.1% fill keeps a minimum
  width, so no row reads as missing data. The bar widths (`--w` in
  `styles.css`, the no-JS fallback) and the `.pc` labels in `index.html`
  are handwritten in two places — update both on every re-bake
- **Contributions**: every merged PR you authored outside your own repos —
  rendered live from the GitHub API (newest merge first, capped at 8), with
  the same cache + abort + baked fallback as the projects sync; rows are a
  grid with a fixed first track, so the titles align down the list
- Screen-reader niceties: `aria-pressed` filter pills, a polite live region
  that announces the live stats **once** — not per animation frame, and a
  polite live region that announces how many cards now show after each
  filter change
- Scroll-triggered **reveals** with staggered delays — minted cards get the
  identical treatment, the stagger delay only on the IntersectionObserver
  path; `prefers-reduced-motion` stops all motion without hiding content,
  and the page still works with JavaScript disabled (the filter row is
  hidden instead). The head watchdog strips `.js` if `script.js` never
  wires — and its 2s verdict defers to window load (+ a grace period),
  because a pending head stylesheet blocks the end-of-body script: a slow
  font load used to trip it on a perfectly healthy page
- Dark by design — no theme toggle, no localStorage (the live-data cache uses sessionStorage)


## Dev tooling — headless browser verification

The hover/reveal/scroll-spy fixes, live-sync edge cases, narrow-viewport
regressions and polish invariants are verified in a headless Chromium by a
small dev-only harness in **`.verify/`** (never deployed — with `.nojekyll`,
hidden dirs are served, so the gitignore ignores every hidden directory
(`.*/`), which is what keeps `.verify/` and any future hidden dir out of the
site).

```bash
cd .verify
npm install                          # playwright driver (dev-only)
npx playwright install chromium      # downloads browser to ~/.cache/ms-playwright
node verify.mjs                      # 65 checks + screenshots in .verify/out/
                                      # (desktop, reduced-motion, 390/320/280px,
                                      #  stubbed pagination + minted-template fixtures,
                                      #  footer alignment, one-line code chips,
                                      #  minted-vs-baked parity, 24px tap targets)
```

The browser itself lives in the standard Playwright cache
(`~/.cache/ms-playwright`) — that's where Playwright looks for it automatically,
and the same command works on any machine with a network connection. `.verify/`
keeps `node_modules/` and the screenshot output untracked.

## Live GitHub data

When online, the hero **stats strip** (projects, stars, languages, shipping
since), the **star counts on the cards**, the **cards themselves** and the
**contributions list** read straight off the GitHub profile — nothing here
is handwritten after the first push:

- star counts, project totals and the stats strip **tick to reality** on
  every visit
- the sync follows GitHub's `Link` pagination (up to 10 pages per request),
  so repos and PRs past the first page are still included — and a card is
  only removed after the complete result set arrives
- the contributions list **re-renders itself** with every merged PR you
  authored outside your own repos (newest merge first, capped at 8, chosen
  from the full paginated result set) — no paste, no edit to `index.html`
  needed when a PR merges. Note: the contributions fetch hits the search
  API, which has its own **10 req/min** unauthenticated limit (distinct
  from the 60 req/hr core limit the repos fetch sits under) — the
  contributions fetch is the one most likely to 403, and the baked fallback
  handles it
- the last good API payload is cached in `sessionStorage`, so a
  rate-limited (the unauthenticated API allows 60 requests/hour per IP) or
  offline reload still shows this session's live numbers
- offline from the start, or rate-limited with no cache? The numbers baked
  into `index.html` stand — open `index.html` from disk with no network and
  the page still works

Rules of the sync, all in `script.js`:

- **Forks are not projects** — neither counted nor carded
- This site's own repo (`CodeMody.github.io`) is **counted but not carded**
- **A public repo with no card gets one minted** — the lineup builds the
  card from the API row (title, link, description, language dot, star
  count) — markup and dot palette identical to a baked card — and drops it
  under the filter tab named by the repo's topics
  (`games` / `tools` / `embedded` / `systems`); no matching topic falls
  back to **tools**. Baked cards win: a repo that already has a handwritten
  card keeps it
- **Cards follow their repo** — delete or private it and the card leaves
  the lineup on the next successful sync (the stats exclude it too);
  rename it and the old card goes while a fresh minted one appears under
  the new name. Only when the API actually answered — offline with no
  cache, the baked grid stands
- DigiBall is private, so the project count, star total, first-ship year and
  its two languages are fed in by hand via the `DIGIBALL` constant; once it
  goes public, the API row takes over for the stats automatically — the
  featured panel stays, and DigiBall still does not get a lineup card
- The contributions list reads the search API
  (`/search/issues?q=author:CodeMody+type:pr+is:merged` — the documented
  way to list a user's PRs; the `/users/{username}/pulls` endpoint 404s)
  and keeps only PRs **outside your own repos** — a merged PR in one of
  your own repos is skipped, and if the payload comes back empty the baked
  entry stands

### Adding a repo?

Push it public and the page follows — no edit needed. On the next visit
the sync mints a card for it: title, link, description, language dot and
live star count, straight from the API. Tag it on GitHub with one of the
topics `games`, `tools`, `embedded` or `systems` so it lands under the
right filter; with no matching topic it falls back to **Plugins & Tools**.
(Forks stay out, and `CodeMody.github.io` stays counted but not carded.)
The baked cards in `index.html` are the no-JS baseline and always win for
a repo they already name — re-bake one by hand only if you want a
handwritten description or a different tab for a repo that already has a
card.
