# Tallfind improvement run: report

Branch: `improve/tallfind-2026`, started from `main` at `10683e6`.
Run scope: phases 0, 1, 2, 3, 4.

## 1. Tool availability

| Tool | Available | Notes |
|---|---|---|
| Web access | Yes | Page fetches work. Individual retailer sites may still block automated requests; those stores are reported as "Not verified: no access". |
| Browser and screenshots | Yes | Playwright with Chromium 159. |
| Run the site locally | Yes | `python3 -m http.server 8765` from the repository root. |
| Push the branch | Yes | Pushed to `origin/improve/tallfind-2026`. |
| Preview deployment | No | "No preview URL". Local preview instructions are in section 6. |
| Analytics account | No | Any event work is "Implemented, not observed in analytics". |
| Contrast checking | Yes | Ratios computed with a script from CSS colour values, plus axe-core through `tools/audit_accessibility.py`. |
| Image tool | Not needed | The favicon is a hand-authored SVG. |

## Phase 0: inventory

### File map

| Area | Files |
|---|---|
| Homepage | `index.html` (shell, header, both form dialogs); `assets/app.js` `renderHomepage()` builds the hero, category cards, brand marquee and footer |
| Men's and Women's directories | Same page. `index.html` holds the toolbar and grid containers (`#mainContent`); `assets/app.js` `switchTab()` and `render()` fill them |
| Resources | `resources/index.html` (static page; header and footer injected by `assets/shared.js`) |
| Other static pages | `about/`, `how-we-review/`, `privacy/`, `terms/` (each `index.html`), `tall-directory.html` (redirect to `/`) |
| Store data | `data/men.json` (58 records), `data/women.json` (55 records). `data/featured.json` exists but nothing on the site reads it |
| Filter and sort logic | `assets/app.js`: `AF` state, `toggleFilter()`, `setInseam()`, `clearFilters()`, `render()`, `nameSort()`, `sortFlatInseamMen()` |
| URL state | `assets/app.js`: `readURLState()`, `buildQueryString()`, `replaceFilterURL()`, `pushTabURL()`, `popstate` handler in `initApp()` |
| Search | `assets/app.js`: `matchesSearch()`, the `#storeSearch` submit handler and the `#searchInput` input handler |
| Favorites | `assets/app.js`: `getFavs()`, `setFavs()`, `toggleFav()` |
| Forms | `index.html` (`#submitForm`, `#feedbackForm`, both posting to Formspree); `assets/app.js` `bindFormSubmit()`, `openOverlay()` |
| Analytics and consent | `assets/bootstrap.js` (consent defaults, `trackEvent`), `assets/shared.js` (consent banner, outbound click tracking), Google tag in each page head |
| Affiliate handling | `assets/affiliate.js`, `data/affiliates.json` |
| SEO tags | Head of each HTML file (title, description, canonical, Open Graph, Twitter, JSON-LD on `index.html`); `initApp()` rewrites the description with the live store count |
| Sitemap and robots | `sitemap.xml`, `robots.txt` |
| Styles | `assets/styles.css` |
| Checks | `tests/*.test.js` (vitest, 39 tests), `tools/validate_data.py`, `tools/test_validate_data.py`, `tools/audit_accessibility.py`, `.github/workflows/validate.yml` |

### Store data structure today

Two flat JSON lists, one per directory. A retailer that sells to both appears once in each file, matched by `domain`. Men's records carry `inseam` (number or null), `inseamD` (display text) and `waist`. Women's records carry `bottomSizes` instead.

Real men's record:

```json
{
  "name": "2Tall",
  "domain": "2tall.com",
  "tallSpecific": true,
  "hasTops": true,
  "hasBottoms": true,
  "topSizes": "Tall, Xtra Tall - M–3XL",
  "inseam": 40,
  "inseamD": "40\"",
  "waist": "28\"–40\"",
  "notes": null,
  "url": "https://www.2tall.com"
}
```

Real women's record:

```json
{
  "name": "Abercrombie & Fitch",
  "domain": "abercrombie.com",
  "tallSpecific": false,
  "hasTops": true,
  "hasBottoms": true,
  "topSizes": "Tall - M–2XL",
  "bottomSizes": "Long/Extra Long - Waist 23\"–37\"",
  "notes": "Tall 'tops' are mostly dresses",
  "url": "https://www.abercrombie.com"
}
```

Counts: Men's 58, Women's 55, 97 unique retailers by domain. 16 retailers are in both files.

Classification today is a single boolean, `tallSpecific`. `true` shows "★ Tall-Only"; `false` shows "Tall Section" for every other store.

### Favorites

Stored in the browser's `localStorage` under the key `tallfind_favs`, as a JSON array of store names, for example `["2Tall","Gap"]`. The store **name** is the identifying key. One list serves both directories, so saving "Gap" on the Men's page also marks it saved on the Women's page. Nothing is sent to a server.

### GitHub Pages configuration

Not stated in the repository. There is no Pages workflow; `.github/workflows/validate.yml` only validates. `CNAME` (`tallfind.com`) and `.nojekyll` sit at the repository root, which is the layout for "deploy from a branch, root folder". The Pages settings endpoint is not reachable from this run.

Observed, not configured evidence: the live `assets/styles.css` showed a `Last-Modified` time within one minute of a merge to `main` earlier in this session. Treat `main` (root folder) as the publishing branch. This run does not push to it.

### Existing affiliate links

None. `data/affiliates.json` is `{}`. `assets/affiliate.js` can append tracking parameters per store, keyed by a slug derived from the store name, but no store has an entry. Every outbound store link currently carries `rel="noopener noreferrer sponsored"`, whether or not it is an affiliate link.

### Where the prompt does not match the repository

1. **Shared retailers disagree on more than sizing.** Of the 16 retailers in both directories, 13 differ in something other than sizing:
   - Editorial note differs in 13 (for example American Eagle: no note for men, "Tall sizing for bottoms only" for women).
   - Product categories differ in 3: American Eagle and Levi's (men's has tops, women's does not), Marine Layer (men's has bottoms, women's does not).
   - Official URL differs in 1: Abercrombie & Fitch (`/shop/us` for men, the site root for women).
   - Classification would differ in 1: Hollister. The men's record lists tall sizes; the women's note says "No specific Tall sizing - clothes run longer overall", which is the Runs Long definition.

   The prompt says to stop and ask before merging records that disagree. **Stopped here for a decision; see the question in the run log.**
2. **Reduced motion and the brand marquee.** Phase 4 says the marquee must not move when reduced motion is on. Pull request #38, merged into `main` during this session at the owner's request, made it move in that case. The two instructions conflict. **Stopped for a decision.**
3. **Branch name.** This session was set up to work on `dogoism/eager-feynman-oflen1`. The prompt names `improve/tallfind-2026`, so that branch is used.
4. **Women's directory has no inseam filter.** The inseam filter row and the `ins` URL parameter apply to the Men's tab only, because women's records have no numeric inseam. Phase 2b asks for 36"+, 38"+ and 40"+ shortcuts in both category cards. After Phase 1 gives women's records numeric inseams where the existing text states them, the same `ins` parameter can apply to the Women's tab. No parameter is renamed.
5. **The repository has development tooling.** `package.json` lists `vitest` and `jsdom` for tests only; the site itself has no build step. A data change must keep `tools/validate_data.py`, the tests and the CI `jq` check passing. No dependency is added.
6. **Homepage search.** The homepage box says "Search men's stores" and, on submit, opens the Men's directory with the query. It never searches both.
7. **Logo.** A `<button>` on `index.html`, already a link on the five static pages.
8. **Cards.** The "Visit [Brand]" link is stretched over the whole card with CSS, so the whole card acts as a link today.
9. **`data/featured.json`** has editorial picks with blurbs and size claims. It is unused and is left untouched.
10. Confirmed as described: static site, query-parameter views, client-side rendering, counts of 58, 55 and 97, the four known data issues in Phase 1a, the five inseam formats, and the ruler emoji favicon.
