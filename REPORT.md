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
| Contrast checking | Yes | Ratios computed in Chromium from the rendered colours, hero text sampled from a screenshot, plus axe-core through `tools/audit_accessibility.py`. |
| Image tool | Not needed | The favicon is a hand-authored SVG. |

## 2. Summary by phase

### Phase 0: inventory
Done. See "Phase 0: inventory" below. Only this report changed.

### Phase 1: store data
- The two data files became one, `data/stores.json`, with one record per retailer. The 16 retailers listed for both men and women keep separate sizing, note, categories and classification for each directory. The untouched originals are in `data-backup/`.
- Counts are unchanged: 58 men's listings, 55 women's listings, 97 retailers.
- The four known problems are fixed: Baseballism is "Runs Long"; Fresh Clean Threads no longer shows an inseam; the Adidas note no longer says "as of Sept 2024"; inseams now come only from number fields (`inseamMin`, `inseamMax`, `inseams`) or from `namedLengths`, in one display format.
- Classifications: four stores were reclassified from what their own notes say (Baseballism, J.Hilburn, Hollister, eShakti). Eight unclear ones were kept and flagged.
- Verification: 23 listings were checked against the retailer's own site in this run. 5 are `verified` and show "Last verified December 2026". 16 are `needs review`. 2 could not be reached (**Not verified: no access**: Navas, Doubs Clothing). The other 90 listings stay `unverified` and show no date.
- Where a retailer's page plainly stated a different value, the value was corrected and the page and quote recorded (for example 2Tall and American Tall waist 28–42″, Adidas tall sizes and inseam, Alloy inseams 35 and 37, YEMZI inseams 34–40, Marcella NYC is not tall-only). Every one is listed in `DATA-AUDIT.md`.
- Saved favorites: still keyed by store name under `tallfind_favs`. Tested in Chromium: with "2Tall" and "Gap" saved in the old format, both show as saved after the change (Gap in both directories).
- The validator (`tools/validate_data.py`), its tests, the unit tests, the CI workflow and the accessibility audit were updated for the new file. The validator now rejects a tops-only store with an inseam, and a "last verified" date without a source URL.

### Phase 2: cards and homepage
- Cards now read top to bottom: name and heart, badges (classification, then Tops/Bottoms), labelled sizing rows, the editor's note on its own line, "Last verified" when real, and a full-width `Shop [Brand] ↗` button pinned to the bottom. The card itself is no longer a link.
- Homepage: headline, photo, serif type and layout kept. "Browse the Directory" became two equal buttons, `Shop Men's →` and `Shop Women's →`. The hero is shorter: at 1280×800 the category cards start 625px down. Each category card has shortcuts (Tall-Only Brands, 36″+, 38″+, 40″+) that appear only when at least one store matches. Brand names in the moving banner are 22px grey against 35px dark card headings.
- Tested in Chromium at 1280: 19 rows of cards, none with uneven heights or misaligned Shop buttons. Each shortcut opened the directory with the filter selected and the count matching the data (men: 10, 29, 13, 6; women: 21, 11, 6, 1 at the time of the test; women's Tall-Only is now 20 after Marcella NYC was reclassified).
- One addition beyond the brief: sizing rows include "Bottoms" for letter-size ranges (for example "S–4XL"), because the old "waist" column mixed those with waist inches.

### Phase 3: search and filters
- The homepage search box says "Search stores", searches both directories and stays on a results view. Each result shows which directories list the store; a retailer in both appears once with both labels. Directory pages keep their own search.
- Filters: every existing filter and URL parameter name is kept (`tab`, `q`, `sort`, `ins`, `ft`, `modal`). New `ft` values `runsLong` and `madeToMeasure`, and new `named=1` and `store=` parameters, were added. `store=` shows exactly one retailer by name and is used by the links in homepage search results. The inseam group is labelled "Max inseam at least", reads the numeric longest inseam, and now works in the Women's directory too. Stores that give lengths by name are left out of inch filters and counted in a line with a "Show them" button.
- Active filters appear as removable chips with "Clear all". Each filter or sort change adds a history step, so Back and Forward move one change at a time. "A–Z (flat)" is now "A–Z". The empty state names which filters to remove and how many stores each would bring back.
- The first time a store is saved, a line says "Saved on this device only. Clearing this browser's site data removes your saved stores." It is shown once.
- Tested in Chromium: "gap" returns Gap once with Men's and Women's labels; men's 38″+ shows 13 stores, none tops-only and none without an inseam; a URL with `ft` and `ins` opens with those filters selected; two filters then Back removes only the second; zero results shows the empty state.
- Filter and search analytics events are **Implemented, not observed in analytics**.

### Phase 4: accessibility, consistency, responsive
- Contrast measured for 31 text and background pairs: all pass (table below). No colour needed changing. The hero overlay was left as it is: the lowest hero text ratio measured is 9.35:1.
- Below 768px, filter pills, chips, Shop buttons, hearts, navigation links, form fields and footer links are at least 44×44 CSS px (measured at 320 and 390).
- With reduced motion on, the brand banner does not move: it shows as a still, wrapped list and its pause button is hidden. Tested with Chromium's reduced-motion emulation. With motion allowed it still moves and the pause button still works. **This reverses pull request #38**, as chosen by the owner for this run.
- `→` marks links that stay on the site and `↗` marks links that leave it, including text links on the About, Privacy and Resources pages.
- Accept and Reject in the cookie banner now have identical styling. Classification is always written out, and Tall-Only keeps its star.
- The ruler emoji favicon is replaced by `favicon.svg`, a serif "T" in the wordmark's dark colour, on all six pages. The logo on the homepage is now a link.
- The header at 320px was wrapping to four rows after the larger tap targets; it now fits in two.
- `docs/accessibility.md` is updated to match.

## 3. Not completed

- **Verification of 90 listings.** Only the four named stores and the tall-only brands were checked. The rest are `unverified`, show no date, and are covered in `DATA-AUDIT.md`.
- **Navas and Doubs Clothing: Not verified: no access.** Navas's store is offline and Doubs shows a password page.
- **16 listings are `needs review`.** The retailer's site did not support something on file. Where the right value was not plainly stated, the old value was kept rather than guessed. The list, with reasons, is at the end of `DATA-AUDIT.md`. The most important: HaveItTall's 42″ inseam and 32–40″ waist were not found on its site but are still shown.
- **"No sizing text in the note line."** Size ranges no longer appear in the note line. Fifteen men's editor's notes still mention a measurement in passing (for example "Tall tops are 2″ longer in body and sleeve"). The brief also says to keep qualitative notes exactly, so they were left.
- **Direct tall-collection links.** Only two were added (Adidas, Marcella NYC), because only those pages were opened in this run. All other Shop buttons go to the store's main site.
- **Affiliate links.** None exist and none were added.
- **Preview deployment: No preview URL.**
- **Firefox and Safari: Not tested in a browser.** All browser tests used Chromium 159. No physical phone or screen reader was used.
- **Accessibility audit review items.** The automated audit reports no violations in 46 scans, but flags `color-contrast` for manual review on several pages (it cannot judge text over the hero photo and some overlapping layers). The measurements below cover those cases; a human look is still worthwhile.
- **Form checkbox.** The "tall-specific" checkbox in the Submit form is 16×16px; its label, which is the tap target, is 44px tall.
- **Phases 5 and 6.** Not in this run's scope.

## 4. Test results

Checks run at the end of the run: `npm test` 51 passed; `pytest tools/` 42 passed; `python3 tools/validate_data.py` passed; `git diff --check` clean; `tools/audit_accessibility.py` on Chromium, 46 scans with no violations.

### Responsive checks

Chromium 159. Each cell was checked by script for horizontal scroll, clipped or off-screen text, overlapping controls, uneven cards in a row and a header wrapping past two rows. Screenshots of the homepage, Men's, Filters, cookie banner and Submit form at 320, 768 and 1920 were also looked at.

| Page | 320 | 390 | 768 | 1280 | 1920 |
|---|---|---|---|---|---|
| Homepage | Tested, passed | Tested, passed | Tested, passed | Tested, passed | Tested, passed |
| Men's | Tested, passed | Tested, passed | Tested, passed | Tested, passed | Tested, passed |
| Women's | Tested, passed | Tested, passed | Tested, passed | Tested, passed | Tested, passed |
| Resources | Tested, passed | Tested, passed | Tested, passed | Tested, passed | Tested, passed |
| Submit a Store form | Tested, passed | Tested, passed | Tested, passed | Tested, passed | Tested, passed |
| Feedback form | Tested, passed | Tested, passed | Tested, passed | Tested, passed | Tested, passed |
| Cookie banner | Tested, passed | Tested, passed | Tested, passed | Tested, passed | Tested, passed |
| Search | Tested, passed | Tested, passed | Tested, passed | Tested, passed | Tested, passed |
| Filters | Tested, passed | Tested, passed | Tested, passed | Tested, passed | Tested, passed |
| Favorites | Tested, passed | Tested, passed | Tested, passed | Tested, passed | Tested, passed |

### Contrast

Measured in Chromium at 1280px from rendered colours. Large text (24px and up) needs 3:1; other text needs 4.5:1.

| Text | Text colour | Background | Size | Ratio | Needed | Result |
|---|---|---|---|---|---|---|
| Body text (card sizing value) | #1F2937 | #FFFFFF | 14px | 14.68:1 | 4.5:1 | Pass |
| Muted text (card note) | #505C70 | #FFFFFF | 14px | 6.76:1 | 4.5:1 | Pass |
| Muted text (sizing label) | #505C70 | #FFFFFF | 14px | 6.76:1 | 4.5:1 | Pass |
| Muted text ("Last verified") | #505C70 | #FFFFFF | 12px | 6.76:1 | 4.5:1 | Pass |
| Muted text (page intro) | #505C70 | #F7F8FA | 15px | 6.36:1 | 4.5:1 | Pass |
| Badge: Tall-Only | #1F2937 | #DCEEEE | 12px | 12.24:1 | 4.5:1 | Pass |
| Badge: classification | #1F2937 | #FFFFFF | 12px | 14.68:1 | 4.5:1 | Pass |
| Badge: category | #1F2937 | #EEF2F5 | 12px | 13.04:1 | 4.5:1 | Pass |
| Button text: Shop | #FFFFFF | #1F2937 | 14px | 14.68:1 | 4.5:1 | Pass |
| Filter pill | #1F2937 | #EEF2F5 | 12px | 13.04:1 | 4.5:1 | Pass |
| Filter pill, selected | #1F2937 | #DCEEEE | 12px | 12.24:1 | 4.5:1 | Pass |
| Active filter chip | #1F2937 | #DCEEEE | 13px | 12.24:1 | 4.5:1 | Pass |
| Link: Clear all | #505C70 | #F7F8FA | 12px | 6.36:1 | 4.5:1 | Pass |
| Section heading (teal serif, large) | #2F6F6F | #F7F8FA | 22px | 5.45:1 | 3:1 | Pass |
| Header nav link | #1F2937 | #F7F8FA | 13px | 13.81:1 | 4.5:1 | Pass |
| Hero button text | #1F2937 | #FFFFFF | 14px | 14.68:1 | 4.5:1 | Pass |
| Category card heading (large) | #1F2937 | #FFFFFF | 35.2px | 14.68:1 | 3:1 | Pass |
| Category card summary | #505C70 | #FFFFFF | 15px | 6.76:1 | 4.5:1 | Pass |
| Shortcut link | #1F2937 | #EEF2F5 | 13px | 13.04:1 | 4.5:1 | Pass |
| Link: Browse all stores | #1F2937 | #FFFFFF | 14px | 14.68:1 | 4.5:1 | Pass |
| Marquee brand name (large) | #505C70 | #F7F8FA | 22px | 6.36:1 | 4.5:1 | Pass |
| Section label | #2F6F6F | #F7F8FA | 12px | 5.45:1 | 4.5:1 | Pass |
| Footer link | #FFFFFF at 65% | #1F2937 | 14px | 7.06:1 | 4.5:1 | Pass |
| Footer text | #FFFFFF at 65% | #1F2937 | 14px | 7.06:1 | 4.5:1 | Pass |
| Link in body text | #1F2937 | #F7F8FA | 16px | 13.81:1 | 4.5:1 | Pass |
| Cookie banner text | #505C70 | #FFFFFF | 13px | 6.76:1 | 4.5:1 | Pass |
| Cookie banner: Accept | #1F2937 | #EEF2F5 | 12px | 13.04:1 | 4.5:1 | Pass |
| Cookie banner: Reject | #1F2937 | #EEF2F5 | 12px | 13.04:1 | 4.5:1 | Pass |
| Hero headline (white, large) | #FFFFFF | photo + dark overlay, lightest pixel behind the text | n/a | 9.35:1 | 3:1 | Pass |
| Hero sentence (white) | #FFFFFF | photo + dark overlay, lightest pixel behind the text | n/a | 11.47:1 | 4.5:1 | Pass |
| Hero "Store data updated" line (white) | #FFFFFF | photo + dark overlay, lightest pixel behind the text | n/a | 13.10:1 | 4.5:1 | Pass |

The hero's small "Tall Clothing Directory" label was not sampled separately: **Hero text: needs manual check** for that one label. It sits in the same overlay as the headline.

## 5. Screenshots

Before (from `main`) and after, in `docs/screenshots/`:

| | Before | After |
|---|---|---|
| Homepage, 390 | `before-home-390.jpg` | `after-home-390.jpg` |
| Homepage, 1280 | `before-home-1280.jpg` | `after-home-1280.jpg` |
| Men's, 390 | `before-mens-390.jpg` | `after-mens-390.jpg` |
| Men's, 1280 | `before-mens-1280.jpg` | `after-mens-1280.jpg` |

## 6. Local preview

From the repository root:

```bash
python3 -m http.server 8765
```

Then open `http://localhost:8765/`. There is no build step.

## 7. Deploy checklist

The site publishes from `main` (root folder), judged from how the live site updated after earlier merges. The Pages settings themselves were not visible in this run. Nothing in this run was pushed to `main`.

**To publish**
1. Read `DATA-AUDIT.md`, especially the manual review list, and fix or accept the flagged values.
2. Open the pull request from `improve/tallfind-2026` into `main` and wait for both checks ("Validate data and formatting", "Run tests") to pass.
3. Merge the pull request. GitHub Pages republishes within a few minutes.

**Check on the live site**
1. Homepage shows "97 stores", two hero buttons and the category shortcuts.
2. Men's shows 58 stores and Women's shows 55.
3. Stores you saved before the change still show as saved.
4. Search "gap" from the homepage: Gap appears once with both labels.
5. `/?tab=men&ins=38` opens with 38″+ selected.
6. The browser tab shows the "T" icon (a hard refresh may be needed).
7. On a device with reduced motion on, the brand banner is still. On your desktop Chrome it will probably be still again, as it was before pull request #38.

**To roll back**
Revert the merge commit on `main` (the "Revert" button on the merged pull request does this) and merge the revert. The old data files come back with it, and they are also kept in `data-backup/`. Saved favorites are not affected either way.

## Phase 0: inventory

### File map

| Area | Files |
|---|---|
| Homepage | `index.html` (shell, header, both form dialogs); `assets/app.js` `renderHomepage()` builds the hero, category cards, brand marquee and footer |
| Men's and Women's directories | Same page. `index.html` holds the toolbar and grid containers (`#mainContent`); `assets/app.js` `switchTab()` and `render()` fill them |
| Resources | `resources/index.html` (static page; header and footer injected by `assets/shared.js`) |
| Other static pages | `about/`, `how-we-review/`, `privacy/`, `terms/` (each `index.html`), `tall-directory.html` (redirect to `/`) |
| Store data (at the start of the run) | `data/men.json` (58 records), `data/women.json` (55 records). `data/featured.json` exists but nothing on the site reads it |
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

None. `data/affiliates.json` is `{}`. `assets/affiliate.js` can append tracking parameters per store, keyed by a slug derived from the store name, but no store has an entry. Outbound store links carry `rel="noopener noreferrer"`. `sponsored` is added only when a link really is an affiliate link: the affiliate config changed its URL, or it goes to a store's own `affiliateUrl`. With no config entries and no `affiliateUrl` values, no link is marked `sponsored` today. (Updated January 2027. Before that, every outbound store link carried `sponsored` whether or not it was an affiliate link.)

### Where the prompt does not match the repository

1. **Shared retailers disagree on more than sizing.** Of the 16 retailers in both directories, 13 differ in something other than sizing:
   - Editorial note differs in 13 (for example American Eagle: no note for men, "Tall sizing for bottoms only" for women).
   - Product categories differ in 3: American Eagle and Levi's (men's has tops, women's does not), Marine Layer (men's has bottoms, women's does not).
   - Official URL differs in 1: Abercrombie & Fitch (`/shop/us` for men, the site root for women).
   - Classification would differ in 1: Hollister. The men's record lists tall sizes; the women's note says "No specific Tall sizing - clothes run longer overall", which is the Runs Long definition.

   The prompt says to stop and ask before merging records that disagree. **Stopped here for a decision. Owner's answer: one record per retailer, with separate details for each directory.**
2. **Reduced motion and the brand marquee.** Phase 4 says the marquee must not move when reduced motion is on. Pull request #38, merged into `main` during this session at the owner's request, made it move in that case. The two instructions conflict. **Stopped for a decision. Owner's answer: follow the prompt.** The banner now stays still when reduced motion is on.
3. **Branch name.** This session was set up to work on `dogoism/eager-feynman-oflen1`. The prompt names `improve/tallfind-2026`, so that branch is used.
4. **Women's directory has no inseam filter.** The inseam filter row and the `ins` URL parameter apply to the Men's tab only, because women's records have no numeric inseam. Phase 2b asks for 36"+, 38"+ and 40"+ shortcuts in both category cards. After Phase 1 gives women's records numeric inseams where the existing text states them, the same `ins` parameter can apply to the Women's tab. No parameter is renamed.
5. **The repository has development tooling.** `package.json` lists `vitest` and `jsdom` for tests only; the site itself has no build step. A data change must keep `tools/validate_data.py`, the tests and the CI `jq` check passing. No dependency is added.
6. **Homepage search.** The homepage box says "Search men's stores" and, on submit, opens the Men's directory with the query. It never searches both.
7. **Logo.** A `<button>` on `index.html`, already a link on the five static pages.
8. **Cards.** The "Visit [Brand]" link is stretched over the whole card with CSS, so the whole card acts as a link today.
9. **`data/featured.json`** has editorial picks with blurbs and size claims. It is unused and is left untouched.
10. Confirmed as described: static site, query-parameter views, client-side rendering, counts of 58, 55 and 97, the four known data issues in Phase 1a, the five inseam formats, and the ruler emoji favicon.
