// Month the store data last changed. Update with data/stores.json.
const DATA_UPDATED = 'January 2027';

// data/stores.json holds one record per retailer. A retailer listed in both
// directories keeps separate sizing, note and classification under "men" and "women".
let stores = [];
let menStores = [];
let womenStores = [];
// data/featured.json: editorial picks shown on the homepage. Never paid.
let featured = [];

function resolveDataUrl(fileName) {
    try {
        return new URL('data/' + fileName, window.location.origin + '/').toString();
    } catch (e) {
        return '/data/' + fileName;
    }
}

// Optional store fields. An entry that leaves one out is read as Unknown, empty or null.
// Keep these lists in step with tools/validate_data.py.
const DETAILED_CATEGORIES = {
    jeans: 'Jeans', trousers: 'Trousers', dresses: 'Dresses', tops: 'Tops', 'jackets-coats': 'Jackets and coats',
    activewear: 'Activewear', swimwear: 'Swimwear', loungewear: 'Loungewear', shoes: 'Shoes',
    'suits-workwear': 'Suits and workwear', shorts: 'Shorts', skirts: 'Skirts', knitwear: 'Knitwear', underwear: 'Underwear'
};
// The storefront a link leads to, not where the brand comes from. Unknown is stored as ''.
const REGIONS = ['US', 'UK', 'EU', 'CA', 'AU', 'NO', 'Global'];
// A region badge shows its code, except where the code reads as a word.
const REGION_BADGE = { NO: 'Norway' };
// What each store type means. The same words as DEFINITIONS in tools/build_store_pages.py.
const CLASS_DEFS = {
    'Tall-Only': 'The whole catalog is made for tall people.',
    'Tall Section': 'A store for all sizes that has a tall line or sells longer lengths.',
    'Big & Tall': 'Ranges designed for larger and taller bodies, not exclusively tall.',
    'Runs Long': 'No official tall line, but sells clothes that run long.',
    'Made to Measure': 'Clothing made to your measurements.'
};
// What a tall shopper is looking for in each category, in the shopper's words. It describes the aim of the
// category, not what any one store sells or has in stock.
const FIT_PROBLEMS = {
    jeans: 'Longer inseams that reach the ankle',
    trousers: 'Full length hems, no high water',
    tops: 'Longer bodies that stay tucked',
    dresses: 'Waists and hems in the right place',
    'jackets-coats': 'Sleeves that reach the wrist',
    activewear: 'Leggings and joggers with real length',
    swimwear: 'Longer torsos that fit',
    loungewear: 'Sweats and sleepwear cut long',
    shoes: 'Larger sizes in one place',
    'suits-workwear': 'Jackets and trousers proportioned for height',
    shorts: 'Rises cut for longer frames',
    skirts: 'Hems that land where they should',
    knitwear: 'Sweaters long in the body and sleeve',
    underwear: 'Basics cut with extra length'
};
// A homepage category link is offered only when this many active entries in that directory have the category on file.
const TILE_MIN = 5;
// The published guides, as listed in tools/build_guides.py. The homepage links only to these.
const GUIDES = [
    { slug: 'how-to-measure-your-inseam', title: 'How to Measure Your Inseam at Home', summary: 'Two ways to find your number, with a diagram and a conversion chart.' },
    { slug: 'tall-vs-long-vs-big-and-tall', title: 'Tall vs Long vs Big & Tall: What’s the Difference?', summary: 'What each size label can mean, with retailer examples, and what to check.' },
    { slug: 'jeans-36-inch-inseam-and-longer', title: 'Where to Find Jeans With a 36 Inch Inseam and Longer', summary: 'The lengths we confirmed on named jeans, for men up to 40 inches and women up to 39.' }
];
const PRICE_BANDS = { budget: 'Budget', mid: 'Mid-range', premium: 'Premium', luxury: 'Luxury' };

// The address of a store's page: /stores/<slug>/. Mirrors page_slug() in tools/validate_data.py.
// Lower case; accents removed; "&" becomes "and"; apostrophes and full stops are dropped;
// every other run of characters that are not a-z or 0-9 becomes one hyphen.
function storeSlug(name) {
    return String(name || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
        .replace(/&/g, ' and ').replace(/['’‘.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Flatten one retailer's record into the view a single directory shows.
function storeView(rec, dir) {
    const d = rec[dir];
    const categories = d.categories || [];
    return {
        name: rec.name,
        slug: rec.slug || storeSlug(rec.name),
        domain: rec.domain,
        dir,
        inBoth: !!(rec.men && rec.women),
        // A suspended entry stays in the data but is left out of the directories, search and counts.
        suspended: d.status === 'suspended',
        url: d.url || rec.url,
        collectionUrl: d.collectionUrl || null,
        affiliateUrl: rec.affiliateUrl || null,
        classification: d.classification,
        tallSpecific: d.classification === 'Tall-Only',
        bigTall: d.classification === BIG_TALL,
        region: REGIONS.includes(d.region) ? d.region : '',
        categoriesDetailed: (d.categoriesDetailed || []).filter(c => DETAILED_CATEGORIES.hasOwnProperty(c)),
        priceBand: PRICE_BANDS.hasOwnProperty(d.priceBand) ? d.priceBand : '',
        shipsTo: (d.shipsTo || []).filter(r => REGIONS.includes(r)),
        returnsNote: d.returnsNote || null,
        heightRange: d.heightRange || null,
        dressSizeRange: d.dressSizeRange || null,
        shoeSizeRange: d.shoeSizeRange || null,
        secondaryLinks: (d.secondaryLinks || []).filter(l => l && l.label && l.url),
        hasTops: categories.includes('tops'),
        hasBottoms: categories.includes('bottoms'),
        inseamMin: d.inseamMin ?? null,
        inseamMax: d.inseamMax ?? null,
        inseams: d.inseams || [],
        waist: d.waist || null,
        tops: d.tops || null,
        bottoms: d.bottoms || null,
        womensSizes: d.womensSizes || null,
        namedLengths: d.namedLengths || [],
        note: d.note || null,
        verification: d.verification || { status: 'unverified', sourceUrl: null, lastVerified: null }
    };
}

// True when a retailer has an entry in this directory and it is not suspended.
function isListed(rec, dir) {
    return !!rec[dir] && rec[dir].status !== 'suspended';
}

function buildDirectories(records) {
    // Suspended entries are dropped here, so every list, search and count is of stores people can use.
    menStores = records.filter(r => isListed(r, 'men')).map(r => storeView(r, 'men'));
    womenStores = records.filter(r => isListed(r, 'women')).map(r => storeView(r, 'women'));
    stores = records.filter(r => isListed(r, 'men') || isListed(r, 'women'));
}

async function loadData() {
    const res = await fetch(resolveDataUrl('stores.json'));
    if (!res.ok) {
        throw new Error('Failed to load directory data.');
    }
    buildDirectories(await res.json());
}

// The homepage works without the picks, so a failed load only leaves that section out.
async function loadFeatured() {
    try {
        const res = await fetch(resolveDataUrl('featured.json'));
        featured = res.ok ? await res.json() : [];
    } catch (e) { featured = []; }
    if (!Array.isArray(featured)) featured = [];
}

// Pre-sort (A-Z, once)
const _cmp = (a, b) => a.name.localeCompare(b.name);
function sortStoreArrays() {
    menStores.sort(_cmp);
    womenStores.sort(_cmp);
}

// Ranges designed for larger and taller bodies, not exclusively tall. Never the same as Tall-Only.
const BIG_TALL = 'Big & Tall';

// ── STATE ────────────────────────────────────────────────────────────────────
let tab = 'home';
let minInseam = 0;
let listSort = 'tall';
const AF = { favorites: false, tallSpecific: false, tallSection: false, bigTall: false, runsLong: false, madeToMeasure: false, hideBigTall: false, hasTops: false, hasBottoms: false };
// Classification filters widen each other (Tall-Only or Runs Long); every other filter narrows.
const CLASS_FILTERS = { tallSpecific: 'Tall-Only', tallSection: 'Tall Section', bigTall: BIG_TALL, runsLong: 'Runs Long', madeToMeasure: 'Made to Measure' };
const FILTER_LABELS = { favorites: 'Saved', tallSpecific: 'Tall-Only', tallSection: 'Tall Section', bigTall: 'Big & Tall', runsLong: 'Runs Long', madeToMeasure: 'Made to Measure', hideBigTall: 'Hide Big & Tall', hasTops: 'Tops', hasBottoms: 'Bottoms' };
// "Big & Tall" and "Hide Big & Tall" contradict each other, so only one can be on.
const BIG_TALL_OPPOSITE = { bigTall: 'hideBigTall', hideBigTall: 'bigTall' };

// Filters that read the optional fields: one value each, '' for off.
// A store with nothing on file for a field never passes that field's filter, because we do not know.
const XF = { category: '', priceBand: '', shipsTo: '' };
const XF_PARAM = { category: 'cat', priceBand: 'price', shipsTo: 'ship' };
const XF_LABEL = { category: 'Category', priceBand: 'Price', shipsTo: 'Ships to' };
function xfValueLabel(key, value) {
    return key === 'category' ? DETAILED_CATEGORIES[value] : key === 'priceBand' ? PRICE_BANDS[value] : (REGION_BADGE[value] || value);
}
function xfValid(key, value) {
    return key === 'category' ? DETAILED_CATEGORIES.hasOwnProperty(value)
        : key === 'priceBand' ? PRICE_BANDS.hasOwnProperty(value)
        : REGIONS.includes(value) && value !== 'Global';
}
// The values a store has on file for one of these filters.
function xfValues(s, key) {
    return key === 'category' ? (s.categoriesDetailed || []) : key === 'priceBand' ? (s.priceBand ? [s.priceBand] : []) : (s.shipsTo || []);
}
function passesXF(s, key, value) {
    if (!value) return true;
    const have = xfValues(s, key);
    // A store that ships worldwide ships to every region.
    return have.includes(value) || (key === 'shipsTo' && have.includes('Global'));
}
// Share of a directory's stores with data for a filter, 0 to 1.
function filterCoverage(list, key) {
    return list.length ? list.filter(s => xfValues(s, key).length).length / list.length : 0;
}
// A filter's control is shown only when at least this share of the directory has data for it.
// Below that, using it would hide most stores for lack of data, not because they do not match.
const FILTER_COVERAGE_MIN = 0.5;
function xfOptions(list, key) {
    const order = key === 'category' ? Object.keys(DETAILED_CATEGORIES) : key === 'priceBand' ? Object.keys(PRICE_BANDS) : REGIONS.filter(r => r !== 'Global');
    return order.filter(v => list.some(s => passesXF(s, key, v)));
}
// With an inseam filter on, also show stores that name their lengths (Long, X-Long) instead of giving inches.
let includeNamed = false;
// Set by a link from the homepage search: show exactly this retailer, by name.
let onlyStore = '';
let _historyReady = false;
let _skipUrlSync = false;

const _BROWSER = typeof module === 'undefined' || !module.exports;

// Keep in sync with data-ins buttons in index.html
const INSEAM_TIERS = [0, 34, 36, 38, 40, 42];

var trackEvent = (typeof window !== 'undefined' && window.trackEvent) || function () {};

function readURLState() {
    const p = new URLSearchParams(location.search);
    const tabRaw = p.get('tab') || (location.hash || '').replace('#', '') || 'home';
    const sortRaw = p.get('sort');
    const sort = ['tall', 'az', 'inseam'].includes(sortRaw) ? sortRaw : 'tall';
    const ins = Math.max(0, parseInt(p.get('ins') || '0', 10) || 0);
    const ft = (p.get('ft') || '').split(',').map(s => s.trim()).filter(k => AF.hasOwnProperty(k));
    const xf = {};
    Object.keys(XF).forEach(k => { const v = p.get(XF_PARAM[k]) || ''; xf[k] = xfValid(k, v) ? v : ''; });
    return {
        xf,
        tab: normalizeTab(tabRaw),
        q: p.get('q') || '',
        sort,
        ins: INSEAM_TIERS.includes(ins) ? ins : 0,
        ft,
        named: p.get('named') === '1',
        store: p.get('store') || '',
        modal: p.get('modal'),
        report: p.get('report') || ''
    };
}

function buildQueryString() {
    const q = document.getElementById('searchInput').value.trim();
    if (tab === 'home') return q ? '?q=' + encodeURIComponent(q) : '';
    const p = new URLSearchParams();
    p.set('tab', tab);
    if (q) p.set('q', q);
    p.set('sort', listSort);
    p.set('ins', String(minInseam));
    const ftParts = ['tallSpecific', 'tallSection', 'bigTall', 'runsLong', 'madeToMeasure', 'hideBigTall', 'hasTops', 'hasBottoms', 'favorites'].filter(k => AF[k]);
    if (ftParts.length) p.set('ft', ftParts.join(','));
    Object.keys(XF).forEach(k => { if (XF[k]) p.set(XF_PARAM[k], XF[k]); });
    if (includeNamed && minInseam > 0) p.set('named', '1');
    if (onlyStore) p.set('store', onlyStore);
    return '?' + p.toString();
}

// Typing in the search box rewrites the current history entry.
function replaceFilterURL() {
    if (!_historyReady || _skipUrlSync) return;
    history.replaceState({ tab }, '', location.pathname + buildQueryString());
}

// A filter, sort or submitted search adds a history entry, so Back undoes one change at a time.
function pushFilterURL() {
    if (!_historyReady || _skipUrlSync) return;
    const next = location.pathname + buildQueryString();
    if (next === location.pathname + location.search) return;
    history.pushState({ tab }, '', next);
}

function pushTabURL() {
    if (!_historyReady || _skipUrlSync) return;
    history.pushState({ tab }, '', location.pathname + buildQueryString());
}

function applyURLStateToUI(st) {
    document.getElementById('searchInput').value = st.q;
    listSort = st.sort;
    minInseam = st.ins;
    includeNamed = st.named && st.ins > 0;
    onlyStore = st.store;
    Object.keys(AF).forEach(k => { AF[k] = st.ft.includes(k); });
    Object.keys(XF).forEach(k => { XF[k] = (st.xf || {})[k] || ''; });
    // A link asking to both show only and hide Big & Tall: showing wins.
    if (AF.bigTall) AF.hideBigTall = false;
    const sel = document.getElementById('sortSelect');
    if (sel) {
        syncSortSelectOptions();
        sel.value = listSort;
    }
}

function syncSortSelectOptions() {
    const sel = document.getElementById('sortSelect');
    if (sel) sel.value = listSort;
}

function normalizeTab(v) {
    return v === 'men' || v === 'women' || v === 'home' ? v : 'home';
}

// ── FAVORITES ────────────────────────────────────────────────────────────────
function getFavs() {
    try {
        const saved = JSON.parse(localStorage.getItem('tallfind_favs') || '[]');
        return Array.isArray(saved) ? saved : [];
    } catch { return []; }
}
function setFavs(arr) { localStorage.setItem('tallfind_favs', JSON.stringify(arr)); }
function toggleFav(button) {
    const name = button.dataset.favName;
    const favs = getFavs();
    const idx = favs.indexOf(name);
    if (idx > -1) favs.splice(idx, 1); else favs.push(name);
    const card = button.closest('.card-wrap');
    card.querySelector('[role="alert"]')?.remove();
    try {
        setFavs(favs);
    } catch {
        const error = document.createElement('p');
        error.setAttribute('role', 'alert');
        card.appendChild(error);
        error.textContent = 'Could not update favorites. Check your browser’s site storage settings and try again.';
        return;
    }
    if (idx === -1) showFavNotice();
    if (!AF.favorites) {
        button.setAttribute('aria-pressed', String(idx === -1));
        return;
    }
    // Removing a saved store replaces the grid. Keep the user's position.
    const grid = document.getElementById('storeGrid');
    const position = [...grid.querySelectorAll('.fav-btn')].indexOf(button);
    render();
    const remaining = grid.querySelectorAll('.fav-btn');
    (remaining[position] || remaining[position - 1] || document.getElementById('f-favorites')).focus();
}

// The first time someone saves a store, say once where the list is kept.
function showFavNotice() {
    try {
        if (localStorage.getItem('tallfind_fav_notice')) return;
        localStorage.setItem('tallfind_fav_notice', '1');
    } catch { return; }
    document.getElementById('favNotice').textContent = 'Saved on this device only. Clearing this browser’s site data removes your saved stores.';
}

// ── HELPERS ──────────────────────────────────────────────────────────────────
const escapeHtml = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
function safeUrl(url) {
    try {
        const parsed = new URL(String(url || ''));
        return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : '';
    } catch {
        return '';
    }
}

const NEW_TAB = '<span class="sr-only"> (opens in new tab)</span>';
// → marks a link that stays on TallFind, ↗ one that leaves it.
const ARROW_IN = '<span class="arrow" aria-hidden="true">→</span>';
const ARROW_OUT = '<span class="arrow" aria-hidden="true">↗</span>';

// Inseams are shown only from the numeric fields: a list of stocked lengths,
// a range, or the longest length on file.
function formatInseam(s) {
    if (s.inseams && s.inseams.length) return s.inseams.join(', ') + '″';
    if (s.inseamMax == null) return '';
    if (s.inseamMin != null && s.inseamMin !== s.inseamMax) return s.inseamMin + '–' + s.inseamMax + '″';
    return 'Up to ' + s.inseamMax + '″';
}

// Sizing rows for a card, in display order. A row appears only when the store has that value.
function sizingRows(s) {
    const rows = [];
    const add = (label, value) => { if (value) rows.push({ label, value }); };
    add('Inseam', formatInseam(s));
    add('Lengths', (s.namedLengths || []).join(', '));
    add('Waist', s.waist);
    add('Tops', s.tops);
    add('Bottoms', s.bottoms);
    add("Women's sizes", s.womensSizes);
    return rows;
}

// "Last verified December 2026", only for a store checked against a recorded source.
function lastVerifiedLabel(s) {
    const v = s.verification || {};
    const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(v.lastVerified || '');
    if (v.status !== 'verified' || !v.sourceUrl || !m) return '';
    const month = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
        'September', 'October', 'November', 'December'][parseInt(m[2], 10) - 1];
    return month ? 'Last verified ' + month + ' ' + m[1] : '';
}

// Where the Shop button goes: the tall collection when one is on file, else the store's site.
function shopUrl(s) {
    return s.collectionUrl || s.url;
}

// The headline measurement on a card: the inseam in inches when on file, else the
// named lengths. A store that sells bottoms with neither says so in plain words.
// A store that sells no bottoms has no inseam to show.
const INSEAM_MISSING = 'Inseam not verified yet';
function cardMeasure(s) {
    const inseam = formatInseam(s);
    if (inseam) return { label: 'Inseam', value: inseam };
    const named = (s.namedLengths || []).join(', ');
    if (named) return { label: 'Lengths', value: named };
    return s.hasBottoms ? { empty: INSEAM_MISSING } : null;
}

// What the store sells: the detailed list when one is on file, else tops and bottoms.
function sellsLabel(s) {
    if ((s.categoriesDetailed || []).length) return s.categoriesDetailed.map(c => DETAILED_CATEGORIES[c]).join(', ');
    return [s.hasTops ? 'Tops' : '', s.hasBottoms ? 'Bottoms' : ''].filter(Boolean).join(', ');
}

// The rows under the headline measurement: every sizing row it did not use, then what the
// store sells, then price, shipping and returns. A row with nothing on file is left out.
function cardRows(s) {
    const used = (cardMeasure(s) || {}).label;
    const rows = sizingRows(s).filter(r => r.label !== used);
    const add = (label, value) => { if (value) rows.push({ label, value }); };
    add('Height', s.heightRange);
    add('Dress sizes', s.dressSizeRange);
    add('Shoe sizes', s.shoeSizeRange);
    add('Sells', sellsLabel(s));
    add('Price', PRICE_BANDS[s.priceBand]);
    add('Ships to', (s.shipsTo || []).join(', '));
    add('Returns', s.returnsNote);
    return rows;
}

// Three states. A date only when one is on file for a verified store. Never a made-up date.
const NOT_VERIFIED = 'Not verified yet';
const NEEDS_REVIEW = 'Needs review';
function verificationLabel(s) {
    return lastVerifiedLabel(s) || ((s.verification || {}).status === 'needs review' ? NEEDS_REVIEW : NOT_VERIFIED);
}

function classBadgeHTML(s) {
    return '<li class="badge badge-class' + (s.tallSpecific ? ' badge-tall-only' : s.bigTall ? ' badge-big-tall' : '') + '">'
        + (s.tallSpecific ? '★ ' : '') + escapeHtml(s.classification) + '</li>';
}

// The one store card, used by the interactive directory and, through
// tools/build_directories.py, by the static directory pages.
//   opts.titleTag   heading level for the store name
//   opts.link       result of shopLink(); omit for a plain link with no tracking attributes
//   opts.isFaved    adds the Save button when it is a boolean
function storeCardHTML(s, opts) {
    opts = opts || {};
    const tag = opts.titleTag || 'h2';
    const link = opts.link || null;
    const href = safeUrl(link ? link.url : shopUrl(s));
    const safeName = escapeHtml(s.name);
    const interactive = typeof opts.isFaved === 'boolean';

    // Tall-Only keeps its star so the badge reads without colour.
    const badges = classBadgeHTML(s)
        + (s.region ? '<li class="badge badge-region"><span class="sr-only">Region: </span>' + escapeHtml(REGION_BADGE[s.region] || s.region) + '</li>' : '');

    const m = cardMeasure(s);
    const measure = !m ? ''
        : m.empty ? '<p class="card-measure card-measure-empty">' + escapeHtml(m.empty) + '</p>'
        : '<p class="card-measure"><span class="card-measure-label">' + escapeHtml(m.label) + '</span> '
            + '<span class="card-measure-value">' + escapeHtml(m.value) + '</span></p>';

    const rows = cardRows(s).map(r =>
        '<div class="sizing-row"><dt>' + escapeHtml(r.label) + '</dt><dd>' + escapeHtml(r.value) + '</dd></div>').join('');

    const shop = !href ? ''
        : link
            ? '<a class="shop-btn" href="' + href + '" data-store="' + encodeURIComponent(s.name) + '" data-store-slug="' + escapeHtml(link.slug || '')
                + '" data-store-name="' + safeName + '" data-affiliate-network="' + escapeHtml(link.network) + '" target="_blank" rel="' + link.rel + '">Shop '
                + safeName + ' ' + ARROW_OUT + NEW_TAB + '</a>'
            : '<a class="shop-btn" href="' + href + '">Shop ' + safeName + '</a>';

    // Narrower collections at the same store. Plain links: never affiliate, never sponsored.
    // The stylesheet adds the ↗ to any link that opens a new tab.
    const more = (s.secondaryLinks || []).map(l => ({ label: l.label, href: safeUrl(l.url) })).filter(l => l.href);
    const links = !more.length ? ''
        : '<ul class="card-links" aria-label="More at ' + safeName + '">' + more.map(l =>
            '<li><a href="' + l.href + '"' + (interactive ? ' target="_blank" rel="noopener noreferrer"' : '') + '>'
            + escapeHtml(l.label) + (interactive ? NEW_TAB : '') + '</a></li>').join('') + '</ul>';

    const report = '<a class="card-report" href="/?modal=feedback"'
        + (interactive ? ' data-action="open-feedback" aria-haspopup="dialog" data-report-store="' + safeName + '"' : '')
        + '>Report an issue<span class="sr-only"> with ' + safeName + '</span></a>';

    return '<div class="card-wrap">'
        + '<div class="store-card">'
        + '<' + tag + ' class="link-title">'
        + (s.slug ? '<a href="/stores/' + escapeHtml(s.slug) + '/">' + safeName + '</a>' : safeName) + '</' + tag + '>'
        + '<ul class="badges">' + badges + '</ul>'
        + measure
        + (s.note ? '<p class="card-note">' + escapeHtml(s.note) + '</p>' : '')
        + (rows ? '<dl class="sizing">' + rows + '</dl>' : '')
        + '<p class="card-verified">' + escapeHtml(verificationLabel(s)) + '</p>'
        + shop
        + links
        + report
        + '</div>'
        + (interactive
            ? '<button class="fav-btn" data-fav-name="' + safeName + '" aria-label="Save ' + safeName + ' to favorites" aria-pressed="' + opts.isFaved + '">'
                + '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21L3 12C-3 5 6 -1 12 6C18 -1 27 5 21 12Z"/></svg></button>'
            : '')
        + '</div>';
}

// Directory sections, in display order. Every store sits under the heading for its own
// classification, so a Big & Tall specialist is never filed under another kind of store.
const SECTIONS = [
    { classification: 'Tall-Only', title: 'Tall-only brands' },
    { classification: 'Tall Section', title: 'Stores with a tall section' },
    { classification: BIG_TALL, title: 'Big & Tall stores' },
    { classification: 'Runs Long', title: 'Stores that run long' },
    { classification: 'Made to Measure', title: 'Made to measure' },
];
function groupByClassification(list) {
    return SECTIONS
        .map(sec => ({ title: sec.title, classification: sec.classification, stores: nameSort(list.filter(s => s.classification === sec.classification)) }))
        .filter(g => g.stores.length);
}

// Parsing a URL can add a trailing slash or re-encode it. Compare parsed forms so
// that alone never counts as an affiliate change.
function sameUrl(a, b) {
    if (a === b) return true;
    try { return new URL(a).toString() === new URL(b).toString(); } catch (e) { return false; }
}

// Everything a Shop link needs. `sponsored` is true only when the link really is an
// affiliate link: the affiliate config changed the URL, or the link goes to the
// store's own affiliateUrl. Plain outbound links carry no rel="sponsored".
function shopLink(s, af) {
    const dest = shopUrl(s);
    const url = af ? af.affiliateUrl({ name: s.name, url: dest }) : dest;
    const sponsored = !!url && (!sameUrl(url, dest) || (!!s.affiliateUrl && sameUrl(url, s.affiliateUrl)));
    return {
        url,
        sponsored,
        rel: 'noopener noreferrer' + (sponsored ? ' sponsored' : ''),
        slug: af ? af.slugFor(s) : '',
        network: af ? af.networkFor(s) : 'none',
    };
}

// The men's and women's counts add up to more than the total when a store is in
// both directories. Say so only while that is true of the data.
function homeCountNote(total, men, women) {
    if (men + women <= total) return '';
    return total + ' stores in total. Some serve both men and women, so category counts add up to more.';
}

// Sizes are stored with a typographic inch mark (″) but people type a plain quote.
// Treat every double-quote style as the same character so 40" finds 40″.
function normalizeMarks(text) {
    return String(text || '').toLowerCase().replace(/[″“”„‟〃]/g, '"').replace(/[′‘’]/g, "'");
}

// "34, 36, 38\"" and "28–42\"" carry one inch mark for several numbers. Add a marked copy of each
// number so a search for 36" or 28" finds them.
function expandMeasurements(text) {
    return text.replace(/((?:\d+(?:\.\d+)?\s*[,–-]\s*)+)\d+(?:\.\d+)?"/g,
        (m, earlier) => m + ' ' + earlier.replace(/(\d+(?:\.\d+)?)/g, '$1"'));
}

function matchesSearch(s, q) {
    q = normalizeMarks(q).trim();
    if (!q) return true;
    const fields = [
        s.name, s.domain, s.note || '', s.classification || '',
        s.tallSpecific ? 'tall-specific tall specific dedicated tall-only'
            : s.bigTall ? 'big and tall big-and-tall big tall' : 'mainstream',
        s.hasTops ? 'tops shirts' : '',
        s.hasBottoms ? 'bottoms pants jeans' : '',
        (s.categoriesDetailed || []).map(c => DETAILED_CATEGORIES[c]).join(' ')
    ].concat(sizingRows(s).map(r => r.label + ' ' + r.value));
    const text = expandMeasurements(normalizeMarks(fields.join(' ')));
    const terms = q.split(/\s+/).filter(Boolean);
    return terms.every(term => text.includes(term));
}

// ── SWITCH TAB ───────────────────────────────────────────────────────────────
function switchTab(t, opts) {
    opts = opts || {};
    tab = normalizeTab(t);
    ['men', 'women'].forEach(id => {
        const el = document.getElementById('tab-' + id);
        el.classList.toggle('on', tab === id);
        if (tab === id) el.setAttribute('aria-current', 'page');
        else el.removeAttribute('aria-current');
    });

    clearTimeout(_searchTimer);
    const search = document.getElementById('searchInput');
    search.placeholder = tab === 'women' ? "Search women's stores" : tab === 'men' ? "Search men's stores" : 'Search stores';
    document.getElementById('searchLabel').textContent = search.placeholder;
    document.getElementById('homeFooter').hidden = tab !== 'home';
    if (tab === 'home') {
        document.title = HOME_TITLE;
        if (!opts.preserveSearch) search.value = '';
        document.getElementById('homepageSection').style.display = '';
        document.getElementById('mainContent').style.display = 'none';
        renderHome();
        syncSortSelectOptions();
        if (_historyReady && !opts.skipHistory) {
            pushTabURL();
        }
        if (!opts.preserveSearch) window.scrollTo(0, 0);
        return;
    }

    document.getElementById('homepageSection').style.display = 'none';
    document.getElementById('mainContent').style.display = '';
    syncSortSelectOptions();

    document.getElementById('dirTitle').textContent = tab === 'men' ? "Men's Tall" : "Women's Tall";
    document.title = document.getElementById('dirTitle').textContent + ' Clothing | TallFind';
    document.getElementById('dirMeta').textContent = tab === 'men'
        ? menStores.length + ' stores to try if you\'re a man 6\'2" or taller. Filter by inseam, store type, and more.'
        : womenStores.length + ' stores to try if you\'re a woman 5\'9" or taller. Filter by inseam, store type, and more.';
    // Offer a classification filter only when this directory has a store of that kind.
    const list = tab === 'men' ? menStores : womenStores;
    Object.keys(CLASS_FILTERS).forEach(k => {
        document.getElementById('f-' + k).hidden = !list.some(s => s.classification === CLASS_FILTERS[k]);
    });
    document.getElementById('f-hideBigTall').hidden = !list.some(s => s.bigTall);
    // Category, price and shipping filters appear by themselves once enough stores have the data.
    Object.keys(XF).forEach(k => {
        const row = document.getElementById('xrow-' + k);
        const sel = document.getElementById('x-' + k);
        if (!row || !sel) return;
        row.hidden = filterCoverage(list, k) < FILTER_COVERAGE_MIN;
        sel.innerHTML = '<option value="">Any</option>' + xfOptions(list, k).map(v =>
            '<option value="' + escapeHtml(v) + '">' + escapeHtml(xfValueLabel(k, v)) + '</option>').join('');
    });
    document.getElementById('favNotice').textContent = '';

    clearFilters(true, !!opts.preserveSearch);

    if (opts.filter) AF[opts.filter] = true;
    if (opts.category && xfValid('category', opts.category)) XF.category = opts.category;
    if (opts.inseam) minInseam = opts.inseam;
    if (opts.store) onlyStore = opts.store;

    if (_historyReady && !opts.skipHistory) {
        pushTabURL();
    }
    render();
    if (!opts.preserveSearch) window.scrollTo(0, 0);
}

// A retailer in both directories is one record, so it is counted once.
function countStores() {
    return stores.length;
}

// ── HOMEPAGE DATA ────────────────────────────────────────────────────────────
// Every number on the homepage, in its metadata and in its structured data comes from here.
// The lists behind it hold active entries only: buildDirectories() drops suspended ones.
function homeStats() {
    return { stores: countStores(), men: menStores.length, women: womenStores.length };
}

// The homepage description, also written into index.html by tools/build_home.py.
function homeDescription(stats) {
    return 'Discover ' + stats.stores + ' stores for tall men and women, from specialist brands to dedicated tall ranges, '
        + 'Big & Tall, longer lengths and made to measure.';
}

// Category tiles: one per detailed category, with a link for each directory that has at least
// TILE_MIN active entries with that category on file. A category with no link is left out.
function categoryTiles() {
    const count = (list, c) => list.filter(s => (s.categoriesDetailed || []).includes(c)).length;
    return Object.keys(DETAILED_CATEGORIES).map(c => {
        const men = count(menStores, c), women = count(womenStores, c);
        return { key: c, label: DETAILED_CATEGORIES[c], problem: FIT_PROBLEMS[c], men: men >= TILE_MIN ? men : 0, women: women >= TILE_MIN ? women : 0 };
    }).filter(t => t.men || t.women);
}

// Store types, in the order the directory lists them, with how many active entries each directory has.
function storeTypes() {
    const count = (list, name) => list.filter(s => s.classification === name).length;
    return Object.keys(CLASS_FILTERS).map(k => {
        const name = CLASS_FILTERS[k];
        return { key: k, name: name, def: CLASS_DEFS[name], men: count(menStores, name), women: count(womenStores, name) };
    }).filter(t => t.men || t.women);
}

// Editorial picks from data/featured.json. A pick is shown only while its store has an active
// entry; its label and details come from the store data, never from the pick's own text.
function featuredPicks(list) {
    return (Array.isArray(list) ? list : []).map(f => {
        const name = f && f.name;
        const section = String((f && f.section) || '');
        const wanted = [/\bMen/.test(section) ? 'men' : '', /Women/.test(section) ? 'women' : ''].filter(Boolean);
        const views = menStores.concat(womenStores).filter(v => v.name === name && (!wanted.length || wanted.includes(v.dir)));
        if (!views.length || !views[0].slug) return null;
        return { name: name, slug: views[0].slug, label: views.map(v => DIR_LABEL[v.dir]).join(' and ').replace(' and W', ' and w') + ' pick', views: views };
    }).filter(Boolean);
}

// ── HOME SEARCH ──────────────────────────────────────────────────────────────
// Search both directories at once. A retailer listed in both appears once, with both labels.
function searchAllStores(q) {
    q = String(q || '').toLowerCase().trim();
    if (!q) return [];
    return stores.map(rec => {
        const views = ['men', 'women'].filter(d => isListed(rec, d)).map(d => storeView(rec, d));
        const hits = views.filter(v => matchesSearch(v, q));
        return hits.length ? { name: rec.name, url: rec.url, dirs: views.map(v => v.dir), views, hits } : null;
    }).filter(Boolean).sort(_cmp);
}

const DIR_LABEL = { men: 'Men’s', women: 'Women’s' };
// TallFind is not tied to any store it lists. The same sentence is in assets/shared.js.
// The founder's note, in the owner's words. Shown once, under the discovery sections.
const FOUNDER_NOTE = 'I am Usman, 6\'5", and I built TallFind because finding clothes that fit my height took too much searching. '
    + 'TallFind lists stores for tall men and women, classifies them honestly, and keeps browsing open. No sponsored listings.';
const FOOTER_LEGAL = 'TallFind is an independent directory. Store and brand names are trademarks of their owners and are used only to identify them.';
const HOME_TITLE = 'TallFind | Reviewed Tall Clothing Directory';

function renderSearchResults(q) {
    const results = searchAllStores(q);
    document.title = 'Search: ' + q + ' | TallFind';
    let html = '<div class="wrap search-results"><div class="dir-hero"><h1 class="dir-title" tabindex="-1">Search results</h1>'
        + '<p class="dir-meta" role="status">' + results.length + ' store' + (results.length !== 1 ? 's' : '')
        + ' in the Men’s and Women’s directories for “' + escapeHtml(q) + '”.</p></div>';
    if (!results.length) {
        html += '<div class="no-results"><p>No store matches “' + escapeHtml(q) + '”. Check the spelling, or search for a brand name or a size such as 38.</p>'
            + '<p><a class="pill pill-sm" href="/?tab=men" data-action="tab" data-tab="men">Browse Men’s ' + ARROW_IN + '</a> '
            + '<a class="pill pill-sm" href="/?tab=women" data-action="tab" data-tab="women">Browse Women’s ' + ARROW_IN + '</a></p></div>';
    } else {
        html += '<div class="grid">' + results.map(r => {
            const safeName = escapeHtml(r.name);
            const links = r.dirs.map(d => '<li><a class="dir-link" href="/?tab=' + d + '&store=' + encodeURIComponent(r.name) + '" data-action="tab" data-tab="' + d + '" data-store="' + safeName + '">'
                + '<span class="sr-only">' + safeName + ' in </span>' + DIR_LABEL[d] + ' ' + ARROW_IN + '</a></li>').join('');
            // Show the note from the directory that matched. When both match and
            // their notes differ, show each one under its directory's name.
            const noted = r.hits.filter(x => x.note);
            const sameNote = noted.every(x => x.note === noted[0].note);
            const notes = (sameNote ? noted.slice(0, 1) : noted).map(x =>
                '<p class="card-note">' + (r.views.length > 1 && !(sameNote && noted.length === r.views.length) ? DIR_LABEL[x.dir] + ': ' : '') + escapeHtml(x.note) + '</p>').join('');
            return '<div class="card-wrap"><div class="store-card">'
                + '<h2 class="link-title">' + safeName + '</h2>'
                + '<ul class="badges">' + r.views.map(x => '<li class="badge badge-class">' + DIR_LABEL[x.dir] + ': ' + (x.tallSpecific ? '★ ' : '') + escapeHtml(x.classification) + '</li>').join('') + '</ul>'
                + notes
                + '<p class="dir-links-label">See sizes in</p><ul class="dir-links">' + links + '</ul>'
                + '</div></div>';
        }).join('') + '</div>';
    }
    document.getElementById('homepageContent').innerHTML = html + '</div>';
}

function renderHome() {
    const q = document.getElementById('searchInput').value.trim();
    document.getElementById('homeFooter').hidden = !!q;
    if (q) renderSearchResults(q);
    else {
        document.title = HOME_TITLE;
        renderHomepage();
    }
}

// ── HOMEPAGE RENDER ──────────────────────────────────────────────────────────
function dirLinks(base, attrs, men, women, what) {
    const link = (dir, n) => n ? '<li><a href="/?tab=' + dir + base + '" data-action="tab" data-tab="' + dir + '"' + attrs + '>'
        + DIR_LABEL[dir] + ' <span class="hp-count">' + n + (n === 1 ? ' store' : ' stores') + '</span>'
        + '<span class="sr-only"> for ' + escapeHtml(what) + '</span></a></li>' : '';
    return '<ul class="hp-dir-links">' + link('men', men) + link('women', women) + '</ul>';
}

function renderHomepage() {
    const stats = homeStats();
    const tiles = categoryTiles();
    const types = storeTypes();
    const picks = featuredPicks(featured);

    const tilesHTML = tiles.map(t => '<li class="hp-tile">'
        + '<h3>' + escapeHtml(t.label) + '</h3>'
        + '<p>' + escapeHtml(t.problem) + '</p>'
        + dirLinks('&cat=' + t.key, ' data-cat="' + t.key + '"', t.men, t.women, t.label.toLowerCase())
        + '</li>').join('');

    const typesHTML = types.map(t => '<li class="hp-type">'
        + '<h3>' + (t.key === 'tallSpecific' ? '<span aria-hidden="true">★ </span>' : '') + escapeHtml(t.name) + '</h3>'
        + '<p>' + escapeHtml(t.def) + '</p>'
        + dirLinks('&ft=' + t.key, ' data-filter="' + t.key + '"', t.men, t.women, t.name)
        + '</li>').join('');

    const picksHTML = picks.map(p => {
        const facts = p.views.map(v => {
            const m = cardMeasure(v);
            return '<li>' + (p.views.length > 1 ? DIR_LABEL[v.dir] + ': ' : '') + escapeHtml(v.classification)
                + (m && m.value ? ', ' + m.label.toLowerCase() + ' ' + escapeHtml(m.value.replace(/^Up to/, 'up to')) : '') + '</li>';
        }).join('');
        return '<li class="hp-pick">'
            + '<p class="hp-pick-label">' + p.label + '</p>'
            + '<h3><a href="/stores/' + escapeHtml(p.slug) + '/">' + escapeHtml(p.name) + '</a></h3>'
            + '<ul class="hp-pick-facts">' + facts + '</ul>'
            + '</li>';
    }).join('');

    document.getElementById('homepageContent').innerHTML =
    // ── HERO ──
    '<section class="hp-hero" aria-labelledby="hpTitle">'
    + '<div class="hp-hero-text">'
    +   '<h1 id="hpTitle" tabindex="-1">Find clothes that fit your height.</h1>'
    +   '<p class="hp-lede">Discover <span id="hpStoreCount">' + stats.stores + '</span> stores for tall men and women, from specialist brands to dedicated tall ranges, '
    +     'Big &amp; Tall, longer lengths and made to measure.</p>'
    +   '<div class="hp-actions">'
    +     '<a class="hp-cta" href="/?tab=men" data-action="tab" data-tab="men">Shop tall men</a>'
    +     '<a class="hp-cta" href="/?tab=women" data-action="tab" data-tab="women">Shop tall women</a>'
    +     '<a class="hp-cta-link" href="/how-we-review/">How we classify stores</a>'
    +   '</div>'
    + '</div>'
    + '<picture class="hp-hero-pic">'
    +   '<source type="image/webp" srcset="assets/hero-mobile.webp">'
    +   '<img class="hp-hero-img" src="assets/hero-mobile.jpg" width="1122" height="1402" alt="Three tall figures standing outdoors: denim and tee, black vest and trousers, cream sweater and chocolate pants" loading="eager" fetchpriority="high">'
    + '</picture>'
    + '</section>'

    // ── TRUST STRIP ── only what the data and the site's rules support.
    + '<section class="hp-trust" aria-label="About this directory">'
    + '<ul>'
    +   '<li><strong>' + stats.stores + '</strong> stores listed</li>'
    +   '<li><strong>' + stats.men + '</strong> men’s listings</li>'
    +   '<li><strong>' + stats.women + '</strong> women’s listings</li>'
    +   '<li><strong>No sponsored listings</strong> Stores cannot pay to be listed or ranked</li>'
    +   '<li><strong>Open browsing</strong> No account needed</li>'
    + '</ul>'
    + '<p class="hp-trust-note">Store data updated ' + DATA_UPDATED + '. Each listing shows whether its sizes have been verified.</p>'
    + '</section>'

    // ── FIT PROBLEMS ──
    + (tiles.length ? '<section class="hp-section" aria-labelledby="hpFit">'
    + '<div class="hp-section-head"><h2 id="hpFit">Browse by category</h2>'
    + '<p>Pick what never fits. Each link opens the directory filtered to stores with that category on file.</p></div>'
    + '<ul class="hp-tiles">' + tilesHTML + '</ul>'
    + '</section>' : '')

    // ── STORE TYPES ──
    + '<section class="hp-section hp-section-sunken" aria-labelledby="hpTypes">'
    + '<div class="hp-section-head"><h2 id="hpTypes">Explore store types</h2>'
    + '<p>Every listing is labeled with one of these, so you know what kind of tall sizing to expect.</p></div>'
    + '<ul class="hp-types">' + typesHTML + '</ul>'
    + '</section>'

    // ── SELECTED STORES ──
    + (picks.length ? '<section class="hp-section" aria-labelledby="hpPicks">'
    + '<div class="hp-section-head"><h2 id="hpPicks">Selected stores</h2>'
    + '<p>Editorial picks. No store pays to appear here.</p></div>'
    + '<ul class="hp-picks">' + picksHTML + '</ul>'
    + '</section>' : '')

    // ── GUIDES ── only pages that exist.
    + '<section class="hp-section" aria-labelledby="hpGuides">'
    + '<div class="hp-section-head"><h2 id="hpGuides">Guides</h2></div>'
    + '<ul class="hp-guides">' + GUIDES.map(g => '<li><a href="/guides/' + g.slug + '/"><h3>' + escapeHtml(g.title) + '</h3><p>' + escapeHtml(g.summary) + '</p></a></li>').join('') + '</ul>'
    + '<p class="hp-guides-more"><a class="hp-cta-link" href="/guides/">All guides</a> <a class="hp-cta-link" href="/how-we-review/">How we review stores</a> <a class="hp-cta-link" href="/resources/">Tall resources</a></p>'
    + '</section>'
    + '<section class="hp-section hp-founder" aria-labelledby="hpWhy">'
    + '<div class="hp-founder-note"><h2 id="hpWhy">Why TallFind exists</h2>'
    + '<p>' + escapeHtml(FOUNDER_NOTE) + '</p></div>'
    + '</section>';

    document.getElementById('homeFooter').innerHTML =
        '<div class="hp-footer-inner">'
    +     '<div class="hp-footer-grid">'
    +       '<div class="hp-footer-brand">'
    +         '<div class="hp-footer-logo">Tall<em>Find</em></div>'
    +         '<p>Tall clothing stores<br>for men and women.</p>'
    +       '</div>'
    +       '<div class="hp-footer-col">'
    +         '<h2>Directory</h2>'
    +         '<ul>'
    +           '<li><a href="/?tab=men" data-action="tab" data-tab="men">Men’s Tall</a></li>'
    +           '<li><a href="/?tab=women" data-action="tab" data-tab="women">Women’s Tall</a></li>'
    +           '<li><a href="/?tab=men&ft=tallSpecific" data-action="tab" data-tab="men" data-filter="tallSpecific">Tall-Only Brands</a></li>'
    +           '<li><a href="/?tab=men&ins=38" data-action="tab" data-tab="men" data-inseam="38">38”+ Inseam</a></li>'
    +         '</ul>'
    +       '</div>'
    +       '<div class="hp-footer-col">'
    +         '<h2>Trust</h2>'
    +         '<ul>'
    +           '<li><a href="/about/">About</a></li>'
    +           '<li><a href="/how-we-review/">How We Review</a></li>'
    +           '<li><a href="/guides/">Guides</a></li>'
    +           '<li><a href="/resources/">Tall Resources</a></li>'
    +           '<li><a href="/partnerships/">Partnerships</a></li>'
    +           '<li><a href="/privacy/">Privacy</a></li>'
    +           '<li><a href="/terms/">Terms</a></li>'
    +         '</ul>'
    +       '</div>'
    +       '<div class="hp-footer-col">'
    +         '<h2>Contribute</h2>'
    +         '<ul>'
    +           '<li><a href="/?modal=submit" data-action="open-modal" aria-haspopup="dialog">Submit a Store</a></li>'
    +           '<li><a href="/?modal=feedback" data-action="open-feedback" aria-haspopup="dialog">Send Feedback</a></li>'
    +         '</ul>'
    +       '</div>'
    +     '</div>'
    +     '<div class="hp-footer-bottom">'
    +       '<span>© ' + new Date().getFullYear() + ' TallFind · No active affiliate links as of December 2026. Brands can’t pay to be listed. <a href="/how-we-review/#disclosure">Affiliate disclosure</a>.</span>'
    +       '<span class="hp-footer-legal">' + FOOTER_LEGAL + '</span>'
    +     '</div>'
    +   '</div>';
}

// ── MODALS ───────────────────────────────────────────────────────────────────
function openOverlay(id, trigger) {
    const dialog = document.getElementById(id);
    // Give the browser a return target even on direct links and pointer activation.
    const opener = trigger || document.querySelector('header [aria-controls="' + id + '"]');
    opener.focus({ preventScroll: true });
    dialog.showModal();
    document.body.style.overflow = 'hidden';
}

if (_BROWSER) document.querySelectorAll('.modal-overlay').forEach(dialog => {
    dialog.addEventListener('click', e => {
        if (e.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
        if (!document.querySelector('.modal-overlay[open]')) document.body.style.overflow = '';
    });
});

// Keep correction guidance beside the field after the browser's validation bubble fades.
function bindFormSubmit(formId, successId) {
    const form = document.getElementById(formId);
    const btn = form.querySelector('.form-submit');
    const defaultLabel = btn.textContent;
    const submitError = form.querySelector('[role="alert"]');
    const success = document.getElementById(successId);
    form.querySelectorAll('[required], [type="email"]').forEach(field => {
        const error = document.createElement('small');
        error.id = field.id + 'Error';
        error.hidden = true;
        field.after(error);
        field.setAttribute('aria-describedby', error.id);
        field.addEventListener('invalid', () => {
            field.setAttribute('aria-invalid', 'true');
            if (field.type === 'url') error.textContent = 'Enter a full URL, such as https://example.com.';
            else if (field.type === 'email') error.textContent = 'Enter an email like name@example.com or leave this field blank.';
            else error.textContent = 'This field is required.';
            error.hidden = false;
        });
        field.addEventListener('input', () => {
            if (!field.validity.valid) return;
            field.removeAttribute('aria-invalid');
            error.textContent = '';
            error.hidden = true;
        });
    });

    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        if (btn.hasAttribute('aria-disabled')) return;
        submitError.textContent = '';
        btn.textContent = 'Sending...';
        btn.setAttribute('aria-disabled', 'true');
        try {
            const res = await fetch(form.action, {
                method: 'POST', body: new FormData(form),
                headers: { Accept: 'application/json' }
            });
            if (!res.ok) throw new Error();
            form.hidden = true;
            success.style.display = 'block';
            success.focus();
        } catch {
            btn.textContent = defaultLabel;
            btn.removeAttribute('aria-disabled');
            submitError.textContent = 'We could not send this form. Your entries are still here. Please try again.';
            submitError.focus();
        }
    });
}
if (_BROWSER) bindFormSubmit('submitForm', 'formSuccess');
if (_BROWSER) bindFormSubmit('feedbackForm', 'feedbackSuccess');

// ── EVENT DELEGATION ─────────────────────────────────────────────────────────
if (_BROWSER) document.addEventListener('click', function (e) {
    var favBtn = e.target.closest ? e.target.closest('.fav-btn[data-fav-name]') : null;
    if (favBtn) {
        e.preventDefault();
        e.stopPropagation();
        toggleFav(favBtn);
        return;
    }

    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;

    if (el.matches('a') && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) return;
    var action = el.dataset.action;
    switch (action) {
        case 'home':
            e.preventDefault();
            switchTab('home');
            focusHeading();
            break;
        case 'tab':
            e.preventDefault();
            var opts = {};
            if (el.dataset.filter) opts.filter = el.dataset.filter;
            if (el.dataset.cat) opts.category = el.dataset.cat;
            if (el.dataset.inseam) opts.inseam = parseInt(el.dataset.inseam, 10);
            if (el.dataset.store) opts.store = el.dataset.store;
            switchTab(el.dataset.tab, opts);
            focusHeading();
            break;
        case 'filter':
            toggleFilter(el.dataset.filter);
            break;
        case 'inseam':
            setInseam(parseInt(el.dataset.ins, 10));
            break;
        case 'remove-filter':
            removeFilter(el.dataset.chip);
            break;
        case 'toggle-named':
            includeNamed = !includeNamed;
            render();
            pushFilterURL();
            document.querySelector('#namedLine button').focus();
            break;
        case 'clear':
            clearFilters();
            document.getElementById('f-all').focus();
            break;
        case 'open-modal':
            e.preventDefault();
            openOverlay('modalOverlay', el);
            break;
        case 'open-feedback': {
            e.preventDefault();
            openOverlay('feedbackOverlay', el);
            // "Report an issue" on a card starts the message with the store's name.
            const box = document.getElementById('feedbackMessage');
            if (el.dataset.reportStore && box && !box.value.trim()) box.value = 'About ' + el.dataset.reportStore + ': ';
            break;
        }
        case 'close-modal':
        case 'close-feedback':
            el.closest('dialog').close();
            break;
        case 'reload':
            location.reload();
            break;
    }
});

// ── FILTERS ──────────────────────────────────────────────────────────────────
function toggleFilter(key) {
    if (key === 'all') { clearFilters(); return; }
    AF[key] = !AF[key];
    if (AF[key] && BIG_TALL_OPPOSITE[key]) AF[BIG_TALL_OPPOSITE[key]] = false;
    trackEvent('filter_used', { filter_key: key, tab });
    render();
    pushFilterURL();
}

function setInseam(v) {
    minInseam = v;
    if (!v) includeNamed = false;
    trackEvent('filter_used', { filter_key: 'inseam', min_inseam: v, tab });
    render();
    pushFilterURL();
}

function clearFilters(silent, keepSearch) {
    Object.keys(AF).forEach(k => { AF[k] = false; });
    Object.keys(XF).forEach(k => { XF[k] = ''; });
    minInseam = 0;
    includeNamed = false;
    onlyStore = '';
    if (!keepSearch) document.getElementById('searchInput').value = '';
    if (!silent) {
        render();
        pushFilterURL();
    }
}

// The filters that are on, as chips: [{ id, label }].
function activeFilters() {
    const chips = Object.keys(AF).filter(k => AF[k]).map(k => ({ id: k, label: FILTER_LABELS[k] }));
    Object.keys(XF).filter(k => XF[k]).forEach(k => chips.push({ id: k, label: XF_LABEL[k] + ': ' + xfValueLabel(k, XF[k]) }));
    if (minInseam > 0) chips.push({ id: 'inseam', label: 'Max inseam at least ' + minInseam + '″' });
    const q = document.getElementById('searchInput').value.trim();
    if (q) chips.push({ id: 'search', label: 'Search: ' + q });
    if (onlyStore) chips.push({ id: 'store', label: 'Store: ' + onlyStore });
    return chips;
}

function removeFilter(id) {
    if (id === 'inseam') { minInseam = 0; includeNamed = false; }
    else if (id === 'search') document.getElementById('searchInput').value = '';
    else if (id === 'store') onlyStore = '';
    else if (AF.hasOwnProperty(id)) AF[id] = false;
    else if (XF.hasOwnProperty(id)) XF[id] = '';
    render();
    pushFilterURL();
    // The chip is gone; move focus to the next one, or back to the filters.
    (document.querySelector('#chipList button') || document.getElementById('f-all')).focus();
}

// Does a store pass the current filters? `skip` leaves one filter out, to test what loosening it would do.
function passesFilters(s, q, favs, skip) {
    if (skip !== 'store' && onlyStore && s.name !== onlyStore) return false;
    if (skip !== 'favorites' && AF.favorites && !favs.includes(s.name)) return false;
    const classes = Object.keys(CLASS_FILTERS).filter(k => AF[k] && k !== skip).map(k => CLASS_FILTERS[k]);
    if (classes.length && !classes.includes(s.classification)) return false;
    if (skip !== 'hideBigTall' && AF.hideBigTall && s.bigTall) return false;
    if (skip !== 'hasTops' && AF.hasTops && !s.hasTops) return false;
    if (skip !== 'hasBottoms' && AF.hasBottoms && !s.hasBottoms) return false;
    if (Object.keys(XF).some(k => k !== skip && !passesXF(s, k, XF[k]))) return false;
    if (skip !== 'search' && !matchesSearch(s, q)) return false;
    return true;
}

// Inch filters read the numeric longest inseam only. A store with no inseam on file never passes.
function passesInseam(s) {
    return minInseam === 0 || (s.inseamMax != null && s.inseamMax >= minInseam);
}

// Stores that name their lengths (Long, X-Long) and give no inches: left out of inch filters, counted separately.
function isNamedOnly(s) {
    return s.inseamMax == null && s.namedLengths.length > 0;
}

function syncFilterControls() {
    function setPressed(button, on) {
        button.classList.toggle('on', on);
        button.setAttribute('aria-pressed', String(on));
    }
    const any = Object.values(AF).some(Boolean);
    setPressed(document.getElementById('f-all'), !any);
    Object.keys(AF).forEach(k => setPressed(document.getElementById('f-' + k), AF[k]));
    document.querySelectorAll('[data-ins]').forEach(b => setPressed(b, +b.dataset.ins === minInseam));
    Object.keys(XF).forEach(k => { const sel = document.getElementById('x-' + k); if (sel) sel.value = XF[k]; });
    const chips = activeFilters();
    document.getElementById('activeFilters').style.display = chips.length ? '' : 'none';
    document.getElementById('chipList').innerHTML = chips.map(c =>
        '<li><button class="chip" data-action="remove-filter" data-chip="' + c.id + '" aria-label="Remove filter: ' + escapeHtml(c.label) + '">'
        + escapeHtml(c.label) + ' <span aria-hidden="true">✕</span></button></li>').join('');
}

function focusHeading() {
    const heading = document.querySelector('#' + (tab === 'home' ? 'homepageContent' : 'mainContent') + ' h1');
    if (heading) heading.focus();
}

let _searchTimer;
// Typing and then pressing Enter is one search: report each query once per view.
let _lastTrackedSearch = '';
function trackSearch(value) {
    const q = String(value || '').trim();
    const key = q ? tab + '|' + q.toLowerCase() : '';
    if (key && key !== _lastTrackedSearch) trackEvent('search', { query_length: q.length, tab });
    _lastTrackedSearch = key;
}
if (_BROWSER) {
    // The home search changes views, so wait for an explicit submission.
    document.getElementById('storeSearch').addEventListener('submit', e => {
        e.preventDefault();
        clearTimeout(_searchTimer);
        trackSearch(e.target.querySelector('input').value);
        if (tab === 'home') renderHome();
        else render();
        pushFilterURL();
        focusHeading();
    });
    document.getElementById('searchInput').addEventListener('input', e => {
        if (tab === 'home') return;
        clearTimeout(_searchTimer);
        _searchTimer = setTimeout(() => {
            trackSearch(e.target.value);
            render();
            replaceFilterURL();
        }, 150);
    });
    // Avoid adding a hash navigation to the SPA's filter history.
    document.querySelector('.skip-link').addEventListener('click', e => {
        e.preventDefault();
        const content = document.getElementById('content');
        content.focus();
        content.scrollIntoView();
    });
}

function nameSort(arr) {
    return arr.slice().sort((a, b) => a.name.localeCompare(b.name));
}

function sortFlatInseamMen(list) {
    const out = list.slice();
    out.sort((a, b) => {
        const ai = a.inseamMax == null ? -1 : a.inseamMax;
        const bi = b.inseamMax == null ? -1 : b.inseamMax;
        const d = bi - ai;
        if (d !== 0) return d;
        return a.name.localeCompare(b.name);
    });
    return out;
}

// Empty state: name the filters whose removal would bring stores back.
function emptyStateText(data, q, favs) {
    if (AF.favorites && !favs.length) return 'You have not saved any stores yet. Use the heart on a store to save it, or clear the Saved filter.';
    const fixes = [];
    activeFilters().forEach(c => {
        let n;
        // Count what the grid would show: inch matches, plus named-length stores when they are switched on.
        if (c.id === 'inseam') n = data.filter(s => passesFilters(s, q, favs)).length;
        else n = data.filter(s => passesFilters(s, q, favs, c.id) && (passesInseam(s) || (includeNamed && isNamedOnly(s)))).length;
        if (n > 0) fixes.push('“' + c.label + '” (' + n + ' store' + (n !== 1 ? 's' : '') + ')');
    });
    if (!fixes.length) return 'No stores match these filters together. Clear all to start again.';
    return 'No stores match these filters together. Removing one of these would show stores: ' + fixes.join(', ') + '. Remove it from the active filters above, or clear all.';
}

// ── RENDER ───────────────────────────────────────────────────────────────────
function render() {
    syncFilterControls();
    const q = document.getElementById('searchInput').value.toLowerCase().trim();
    const isMen = tab === 'men';
    const data = isMen ? menStores : womenStores;
    const favs = getFavs();

    const base = data.filter(s => passesFilters(s, q, favs));
    let list = base.filter(passesInseam);

    // Stores that list lengths by name can't be compared in inches. Count them, and add them on request.
    const named = minInseam > 0 ? base.filter(isNamedOnly) : [];
    const namedLine = document.getElementById('namedLine');
    namedLine.style.display = named.length ? '' : 'none';
    if (named.length) {
        const n = named.length;
        namedLine.innerHTML = includeNamed
            ? 'Including ' + n + ' store' + (n !== 1 ? 's' : '') + ' that list' + (n === 1 ? 's' : '') + ' lengths by name, not inches. <button class="text-link" data-action="toggle-named">Hide them</button>'
            : n + ' store' + (n !== 1 ? 's' : '') + ' list' + (n === 1 ? 's' : '') + ' lengths by name, not inches. <button class="text-link" data-action="toggle-named">Show them</button>';
        if (includeNamed) list = list.concat(named);
    }

    document.getElementById('storeCount').textContent = list.length + ' store' + (list.length !== 1 ? 's' : '');
    document.getElementById('storeGrid').style.display = list.length ? '' : 'none';
    document.getElementById('noResults').style.display = list.length ? 'none' : '';
    if (!list.length) {
        document.getElementById('storeGrid').replaceChildren();
        document.getElementById('noResultsText').textContent = emptyStateText(data, q, favs);
        return;
    }

    const af = (window.Tallfind && window.Tallfind.affiliates) || null;
    const card = (s, titleTag) => storeCardHTML(s, { titleTag, link: shopLink(s, af), isFaved: favs.includes(s.name) });

    let html = '';
    if (listSort === 'inseam') {
        html = sortFlatInseamMen(list).map(s => card(s, 'h2')).join('');
    } else if (listSort === 'az') {
        html = nameSort(list).map(s => card(s, 'h2')).join('');
    } else {
        // Grouped by store type. With one type on screen the heading would only repeat the filter.
        const groups = groupByClassification(list);
        const headed = groups.length > 1;
        groups.forEach(g => {
            if (headed) {
                html += '<div class="section-break"><h2 class="section-title">' + escapeHtml(g.title) + '</h2>'
                    + '<span class="section-count">' + g.stores.length + ' store' + (g.stores.length !== 1 ? 's' : '') + '</span></div>';
            }
            html += g.stores.map(s => card(s, headed ? 'h3' : 'h2')).join('');
        });
    }

    document.getElementById('storeGrid').innerHTML = html;
}

// ── INIT ─────────────────────────────────────────────────────────────────────
async function initApp() {
    try {
        await Promise.all([
            loadData(),
            loadFeatured(),
            (window.Tallfind && window.Tallfind.affiliates && window.Tallfind.affiliates.ready) || Promise.resolve()
        ]);
        sortStoreArrays();
        const _metaText = homeDescription(homeStats());
        document.getElementById('metaDesc').setAttribute('content', _metaText);
        document.getElementById('ogDesc').setAttribute('content', _metaText);
        const st = readURLState();
        _skipUrlSync = true;
        switchTab(st.tab, { skipHistory: true, preserveSearch: true });
        applyURLStateToUI(st);
        if (st.tab !== 'home') render();
        else renderHome();
        _skipUrlSync = false;
        const path = location.pathname + buildQueryString();
        if (location.hash === '#searchInput') document.getElementById('searchInput').focus();
        history.replaceState({ tab }, '', path);
        _historyReady = true;
        if (st.modal === 'submit') { openOverlay('modalOverlay'); }
        else if (st.modal === 'feedback') {
            openOverlay('feedbackOverlay');
            // A store page's "Report an issue" link names the store: /?modal=feedback&report=<name>.
            const box = document.getElementById('feedbackMessage');
            if (st.report && box && !box.value.trim()) box.value = 'About ' + st.report.slice(0, 80) + ': ';
        }
        window.addEventListener('popstate', function () {
            _skipUrlSync = true;
            const next = readURLState();
            switchTab(next.tab, { skipHistory: true, preserveSearch: true });
            applyURLStateToUI(next);
            if (next.tab !== 'home') render();
            else renderHome();
            _skipUrlSync = false;
            focusHeading();
        });
        document.querySelectorAll('select[data-xfilter]').forEach(sel => {
            sel.addEventListener('change', function () {
                const key = this.dataset.xfilter;
                XF[key] = xfValid(key, this.value) ? this.value : '';
                trackEvent('filter_used', { filter_key: key, tab });
                render();
                pushFilterURL();
            });
        });
        const sortSel = document.getElementById('sortSelect');
        if (sortSel) {
            sortSel.addEventListener('change', function () {
                listSort = this.value;
                trackEvent('sort_changed', { sort: listSort, tab });
                render();
                pushFilterURL();
            });
        }
    } catch (error) {
        document.getElementById('homepageSection').style.display = '';
        document.getElementById('mainContent').style.display = 'none';
        document.getElementById('homepageContent').innerHTML = '<div class="wrap" style="padding-top:24px;padding-bottom:24px;"><div role="alert"><h1>We could not load the directory data.</h1></div><p style="margin-top:8px;"><button class="pill pill-sm" data-action="reload">Try again</button></p></div>';
    }
}

if (_BROWSER) {
    document.body.dataset.page = document.body.dataset.page || 'home';
    initApp();
} else if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        escapeHtml,
        safeUrl,
        normalizeTab,
        nameSort,
        sortFlatInseamMen,
        matchesSearch,
        lastVerifiedLabel,
        shopUrl,
        shopLink,
        homeCountNote,
        homeStats,
        renderHomepage,
        setFeatured: function(list) { featured = list; },
        homeDescription,
        categoryTiles,
        storeTypes,
        featuredPicks,
        CLASS_DEFS,
        FIT_PROBLEMS,
        TILE_MIN,
        GUIDES,
        FOOTER_LEGAL,
        FOUNDER_NOTE,
        formatInseam,
        sizingRows,
        storeView,
        readURLState,
        searchAllStores,
        buildDirectories,
        passesFilters,
        isNamedOnly,
        BIG_TALL,
        storeSlug,
        DETAILED_CATEGORIES,
        REGIONS,
        REGION_BADGE,
        xfValueLabel,
        isListed,
        countStores,
        PRICE_BANDS,
        XF,
        passesXF,
        filterCoverage,
        xfOptions,
        FILTER_COVERAGE_MIN,
        sellsLabel,
        NEEDS_REVIEW,
        cardMeasure,
        cardRows,
        verificationLabel,
        storeCardHTML,
        groupByClassification,
        SECTIONS,
        INSEAM_MISSING,
        NOT_VERIFIED,
        CLASS_FILTERS,
        FILTER_LABELS,
        expandMeasurements,
        AF,
    };
}
