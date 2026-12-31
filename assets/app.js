// Month the store data last changed. Update with data/stores.json.
const DATA_UPDATED = 'December 2026';

// data/stores.json holds one record per retailer. A retailer listed in both
// directories keeps separate sizing, note and classification under "men" and "women".
let stores = [];
let menStores = [];
let womenStores = [];

function resolveDataUrl(fileName) {
    try {
        return new URL('data/' + fileName, window.location.origin + '/').toString();
    } catch (e) {
        return '/data/' + fileName;
    }
}

// Flatten one retailer's record into the view a single directory shows.
function storeView(rec, dir) {
    const d = rec[dir];
    const categories = d.categories || [];
    return {
        name: rec.name,
        domain: rec.domain,
        dir,
        inBoth: !!(rec.men && rec.women),
        url: d.url || rec.url,
        collectionUrl: d.collectionUrl || null,
        affiliateUrl: rec.affiliateUrl || null,
        classification: d.classification,
        tallSpecific: d.classification === 'Tall-Only',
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

function buildDirectories(records) {
    stores = records;
    menStores = records.filter(r => r.men).map(r => storeView(r, 'men'));
    womenStores = records.filter(r => r.women).map(r => storeView(r, 'women'));
}

async function loadData() {
    const res = await fetch(resolveDataUrl('stores.json'));
    if (!res.ok) {
        throw new Error('Failed to load directory data.');
    }
    buildDirectories(await res.json());
}

// Pre-sort (A-Z, once)
const _cmp = (a, b) => a.name.localeCompare(b.name);
function sortStoreArrays() {
    menStores.sort(_cmp);
    womenStores.sort(_cmp);
}

// ── STATE ────────────────────────────────────────────────────────────────────
let tab = 'home';
let minInseam = 0;
let listSort = 'tall';
const AF = { favorites: false, tallSpecific: false, hasTops: false, hasBottoms: false };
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
    return {
        tab: normalizeTab(tabRaw),
        q: p.get('q') || '',
        sort,
        ins: INSEAM_TIERS.includes(ins) ? ins : 0,
        ft,
        modal: p.get('modal')
    };
}

function buildQueryString() {
    if (tab === 'home') return '';
    const p = new URLSearchParams();
    p.set('tab', tab);
    const q = document.getElementById('searchInput').value.trim();
    if (q) p.set('q', q);
    p.set('sort', listSort);
    p.set('ins', String(minInseam));
    const ftParts = [];
    if (AF.tallSpecific) ftParts.push('tallSpecific');
    if (AF.hasTops) ftParts.push('hasTops');
    if (AF.hasBottoms) ftParts.push('hasBottoms');
    if (AF.favorites) ftParts.push('favorites');
    if (ftParts.length) p.set('ft', ftParts.join(','));
    return '?' + p.toString();
}

function replaceFilterURL() {
    if (!_historyReady || _skipUrlSync || tab === 'home') return;
    const qs = buildQueryString();
    history.replaceState({ tab }, '', location.pathname + qs);
}

function pushTabURL() {
    if (!_historyReady || _skipUrlSync) return;
    if (tab === 'home') {
        history.pushState({ tab: 'home' }, '', location.pathname);
        return;
    }
    history.pushState({ tab }, '', location.pathname + buildQueryString());
}

function applyURLStateToUI(st) {
    document.getElementById('searchInput').value = st.q;
    listSort = st.sort;
    minInseam = st.ins;
    Object.keys(AF).forEach(k => { AF[k] = st.ft.includes(k); });
    const sel = document.getElementById('sortSelect');
    if (sel) {
        syncSortSelectOptions();
        sel.value = listSort;
    }
}

function syncSortSelectOptions() {
    const sel = document.getElementById('sortSelect');
    if (!sel) return;
    const optInseam = sel.querySelector('option[value="inseam"]');
    if (optInseam) {
        optInseam.disabled = tab === 'women';
        if (tab === 'women' && listSort === 'inseam') {
            listSort = 'tall';
            sel.value = 'tall';
        }
    }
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
// → marks a link that stays on Tallfind, ↗ one that leaves it.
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

function matchesSearch(s, q) {
    if (!q) return true;
    const fields = [
        s.name, s.domain, s.note || '', s.classification || '',
        s.tallSpecific ? 'tall-specific tall specific dedicated tall-only' : 'mainstream',
        s.hasTops ? 'tops shirts' : '',
        s.hasBottoms ? 'bottoms pants jeans' : ''
    ].concat(sizingRows(s).map(r => r.value));
    const text = fields.join(' ').toLowerCase();
    const terms = q.split(/\s+/).filter(Boolean);
    return terms.every(term => text.includes(term));
}

// ── SWITCH TAB ───────────────────────────────────────────────────────────────
function switchTab(t, opts) {
    opts = opts || {};
    tab = normalizeTab(t);
    ['home', 'men', 'women'].forEach(id => {
        const el = document.getElementById('tab-' + id);
        el.classList.toggle('on', tab === id);
        if (tab === id) el.setAttribute('aria-current', 'page');
        else el.removeAttribute('aria-current');
    });

    clearTimeout(_searchTimer);
    const search = document.getElementById('searchInput');
    search.placeholder = tab === 'women' ? "Search women's stores" : "Search men's stores";
    document.getElementById('searchLabel').textContent = search.placeholder;
    document.getElementById('homeFooter').hidden = tab !== 'home';
    if (tab === 'home') {
        document.title = 'Tallfind | Reviewed Tall Clothing Directory';
        search.value = '';
        document.getElementById('homepageSection').style.display = '';
        document.getElementById('mainContent').style.display = 'none';
        renderHomepage();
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
    document.title = document.getElementById('dirTitle').textContent + ' Clothing | Tallfind';
    document.getElementById('dirMeta').textContent = tab === 'men'
        ? menStores.length + ' stores to try if you\'re a man 6\'2" or taller. Filter by inseam, store type, and more.'
        : womenStores.length + ' stores to try if you\'re a woman 5\'9" or taller. Filter by store type, sizing, and more.';

    clearFilters(true, !!opts.preserveSearch);

    if (opts.filter) AF[opts.filter] = true;
    if (opts.inseam) minInseam = opts.inseam;

    if (_historyReady && !opts.skipHistory) {
        pushTabURL();
    }
    render();
    replaceFilterURL();
    if (!opts.preserveSearch) window.scrollTo(0, 0);
}

// A retailer in both directories is one record, so it is counted once.
function countStores() {
    return stores.length;
}

// One homepage category card with shortcuts into that directory. A shortcut is
// offered only when it would return at least one store.
function browseCard(dir, title, summary) {
    const list = dir === 'men' ? menStores : womenStores;
    const base = '/?tab=' + dir;
    const shortcuts = [];
    if (list.some(s => s.tallSpecific)) {
        shortcuts.push('<li><a href="' + base + '&ft=tallSpecific" data-action="tab" data-tab="' + dir + '" data-filter="tallSpecific">Tall-Only Brands</a></li>');
    }
    [36, 38, 40].forEach(function(n) {
        if (list.some(s => s.inseamMax != null && s.inseamMax >= n)) {
            shortcuts.push('<li><a href="' + base + '&ins=' + n + '" data-action="tab" data-tab="' + dir + '" data-inseam="' + n + '"'
                + ' aria-label="' + n + ' inch inseam or longer">' + n + '″+</a></li>');
        }
    });
    return '<div class="hp-browse-card">'
        + '<h3>' + title + '</h3>'
        + '<p>' + summary + '</p>'
        + (shortcuts.length ? '<ul class="hp-shortcuts" aria-label="' + title + ' shortcuts">' + shortcuts.join('') + '</ul>' : '')
        + '<a class="hp-browse-cta" href="' + base + '" data-action="tab" data-tab="' + dir + '">Browse all ' + list.length + ' stores ' + ARROW_IN + '</a>'
        + '</div>';
}

// ── HOMEPAGE RENDER ──────────────────────────────────────────────────────────
function renderHomepage() {
    const total = countStores();
    const maxIns = menStores.reduce(function(m, s) { return s.inseamMax && s.inseamMax > m ? s.inseamMax : m; }, 0);

    var af = (window.Tallfind && window.Tallfind.affiliates) || null;

    var brands = [], seen = {};
    menStores.concat(womenStores).forEach(function(s) {
        if (!seen[s.name] && s.tallSpecific) { brands.push(s); seen[s.name] = true; }
    });
    menStores.concat(womenStores).forEach(function(s) {
        if (!seen[s.name]) { brands.push(s); seen[s.name] = true; }
    });
    brands = brands.slice(0, 16);
    var brandsHTML = brands.map(function(s) {
        var url = af ? af.affiliateUrl({ name: s.name, url: shopUrl(s) }) : shopUrl(s);
        var href = safeUrl(url);
        var safeName = escapeHtml(s.name);
        if (href) {
            return '<a class="hp-brand" href="' + href + '" target="_blank" rel="noopener noreferrer sponsored"'
                + ' data-store-name="' + safeName + '"'
                + ' data-store-slug="' + escapeHtml(af ? af.slugFor(s) : '') + '"'
                + ' data-affiliate-network="' + escapeHtml(af ? af.networkFor(s) : 'none') + '"'
                + '>' + safeName + NEW_TAB + '</a>';
        }
        return '<span class="hp-brand">' + safeName + '</span>';
    }).join('');

    document.getElementById('homepageContent').innerHTML =
    // ── HERO ──
    '<section class="hp-hero-section">'
    + '<div class="hp-hero">'
    +   '<picture class="hp-hero-pic">'
    +     '<source media="(max-width: 640px)" type="image/webp" srcset="assets/hero-mobile.webp">'
    +     '<source media="(max-width: 640px)" type="image/jpeg" srcset="assets/hero-mobile.jpg">'
    +     '<source type="image/webp" srcset="assets/hero.webp">'
    +     '<img class="hp-hero-img" src="assets/hero.jpg" alt="Three tall figures standing outdoors: denim and tee, black vest and trousers, cream sweater and chocolate pants" loading="eager" fetchpriority="high">'
    +   '</picture>'
    +   '<div class="hp-hero-overlay"></div>'
    +   '<div class="hp-hero-content">'
    +     '<div class="hp-pill">Tall Clothing Directory</div>'
    +     '<h1 tabindex="-1">Find brands that actually fit.</h1>'
    +     '<p>' + total + ' stores for tall men and women, with the inseams and sizes we have on file for each.</p>'
    +     '<div class="hp-cta-row">'
    +       '<a class="hp-cta" href="/?tab=men" data-action="tab" data-tab="men">Shop Men’s ' + ARROW_IN + '</a>'
    +       '<a class="hp-cta" href="/?tab=women" data-action="tab" data-tab="women">Shop Women’s ' + ARROW_IN + '</a>'
    +     '</div>'
    +     '<p class="hp-hero-meta">Store data updated ' + DATA_UPDATED + '</p>'
    +   '</div>'
    + '</div>'
    + '</section>'

    // ── BROWSE CARDS ──
    + '<h2 class="hp-section-label">Browse by category</h2>'
    + '<section class="hp-browse-grid">'
    +   browseCard('men', 'Men’s Tall', menStores.length + ' stores with inseams up to ' + maxIns + '″')
    +   browseCard('women', 'Women’s Tall', womenStores.length + ' stores with tall or longer sizing')
    + '</section>'

    // ── BRAND MARQUEE ──
    // The second copy only fills the loop, so it is hidden from keyboards and screen readers.
    + '<div class="hp-marquee" id="brandMarquee">'
    +   '<div class="hp-marquee-track">'
    +     '<nav class="hp-marquee-set" aria-label="Tall-only brands">' + brandsHTML + '</nav>'
    +     '<div class="hp-marquee-set" aria-hidden="true" inert>' + brandsHTML + '</div>'
    +   '</div>'
    + '</div>'
    + '<p class="hp-marquee-controls"><button class="pill pill-sm" type="button" data-action="toggle-marquee" aria-pressed="false">Pause moving brands</button></p>';

    // Tabbing through the brands scrolls each one into view; put the strip back when focus leaves.
    var marquee = document.getElementById('brandMarquee');
    marquee.addEventListener('focusin', function(e) {
        if (e.target.matches(':focus-visible')) e.target.scrollIntoView({ block: 'nearest', inline: 'center' });
    });
    marquee.addEventListener('focusout', function(e) {
        if (!marquee.contains(e.relatedTarget)) marquee.scrollLeft = 0;
    });

    document.getElementById('homeFooter').innerHTML =
        '<div class="hp-footer-inner">'
    +     '<div class="hp-footer-grid">'
    +       '<div class="hp-footer-brand">'
    +         '<div class="hp-footer-logo">Tall<em>find</em></div>'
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
    +           '<li><a href="resources/index.html">Tall Resources</a></li>'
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
    +       '<span>© ' + new Date().getFullYear() + ' Tallfind · Some outbound links may be affiliate links. <a href="/how-we-review/#disclosure">How this works</a>.</span>'
    +       '<span>Data sourced from community research by <a href="https://www.reddit.com/u/wildthingking" target="_blank" rel="noopener">u/wildthingking' + NEW_TAB + '</a></span>'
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
            if (el.dataset.inseam) opts.inseam = parseInt(el.dataset.inseam, 10);
            switchTab(el.dataset.tab, opts);
            focusHeading();
            break;
        case 'filter':
            toggleFilter(el.dataset.filter);
            break;
        case 'inseam':
            setInseam(parseInt(el.dataset.ins, 10));
            break;
        case 'clear':
            clearFilters();
            document.getElementById('f-all').focus();
            break;
        case 'open-modal':
            e.preventDefault();
            openOverlay('modalOverlay', el);
            break;
        case 'open-feedback':
            e.preventDefault();
            openOverlay('feedbackOverlay', el);
            break;
        case 'close-modal':
        case 'close-feedback':
            el.closest('dialog').close();
            break;
        case 'toggle-marquee': {
            const paused = document.getElementById('brandMarquee').classList.toggle('paused');
            el.setAttribute('aria-pressed', String(paused));
            el.classList.toggle('on', paused);
            break;
        }
        case 'reload':
            location.reload();
            break;
    }
});

// ── FILTERS ──────────────────────────────────────────────────────────────────
function toggleFilter(key) {
    if (key === 'all') { clearFilters(); return; }
    AF[key] = !AF[key];
    trackEvent('filter_used', { filter_key: key, tab });
    render();
    replaceFilterURL();
}

function setInseam(v) {
    minInseam = v;
    trackEvent('filter_used', { filter_key: 'inseam', min_inseam: v, tab });
    render();
    replaceFilterURL();
}

function clearFilters(silent, keepSearch) {
    Object.keys(AF).forEach(k => { AF[k] = false; });
    minInseam = 0;
    if (!keepSearch) document.getElementById('searchInput').value = '';
    if (!silent) {
        render();
        replaceFilterURL();
    }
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
    const active = any || minInseam > 0
        || document.getElementById('searchInput').value.trim() !== '';
    document.getElementById('clearBtn').style.display = active ? '' : 'none';
}

function focusHeading() {
    const heading = document.querySelector('#' + (tab === 'home' ? 'homepageContent' : 'mainContent') + ' h1');
    if (heading) heading.focus();
}

let _searchTimer;
if (_BROWSER) {
    // The home search changes views, so wait for an explicit submission.
    document.getElementById('storeSearch').addEventListener('submit', e => {
        e.preventDefault();
        clearTimeout(_searchTimer);
        if (tab === 'home') switchTab('men', { preserveSearch: true });
        else {
            render();
            replaceFilterURL();
        }
        focusHeading();
    });
    document.getElementById('searchInput').addEventListener('input', e => {
        if (tab === 'home') return;
        clearTimeout(_searchTimer);
        _searchTimer = setTimeout(() => {
            const length = e.target.value.trim().length;
            if (length) trackEvent('search', { query_length: length, tab });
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

// ── RENDER ───────────────────────────────────────────────────────────────────
function render() {
    syncFilterControls();
    const q = document.getElementById('searchInput').value.toLowerCase().trim();
    const isMen = tab === 'men';
    const data = isMen ? menStores : womenStores;
    const favs = getFavs();

    let list = data.filter(s => {
        if (AF.favorites && !favs.includes(s.name)) return false;
        if (AF.tallSpecific && !s.tallSpecific) return false;
        if (AF.hasTops && !s.hasTops) return false;
        if (AF.hasBottoms && !s.hasBottoms) return false;
        if (minInseam > 0 && (s.inseamMax === null || s.inseamMax < minInseam)) return false;
        if (!matchesSearch(s, q)) return false;
        return true;
    });

    document.getElementById('storeCount').textContent = list.length + ' store' + (list.length !== 1 ? 's' : '');
    document.getElementById('storeGrid').style.display = list.length ? '' : 'none';
    document.getElementById('noResults').style.display = list.length ? 'none' : '';
    if (!list.length) {
        document.getElementById('storeGrid').replaceChildren();
        return;
    }

    const tallOnly = list.filter(s => s.tallSpecific);
    const mainstream = list.filter(s => !s.tallSpecific);

    let useFlat = listSort === 'az' || (listSort === 'inseam' && !isMen);
    let flatList = null;
    if (listSort === 'inseam' && isMen) {
        flatList = sortFlatInseamMen(list);
        useFlat = true;
    } else if (listSort === 'az' || (listSort === 'inseam' && !isMen)) {
        flatList = nameSort(list);
        useFlat = true;
    }

    let html = '';

    const af = (window.Tallfind && window.Tallfind.affiliates) || null;
    const titleTag = !useFlat && tallOnly.length && mainstream.length ? 'h3' : 'h2';
    const renderCard = (s) => {
        const dest = shopUrl(s);
        const finalUrl = af ? af.affiliateUrl({ name: s.name, url: dest }) : dest;
        const safeHref = safeUrl(finalUrl);
        const dataStore = encodeURIComponent(s.name);
        const storeSlug = af ? af.slugFor(s) : '';
        const network = af ? af.networkFor(s) : 'none';

        // Classification first, then what the store sells. Tall-Only keeps its star
        // so the badge reads without colour.
        const badges = ['<li class="badge badge-class' + (s.tallSpecific ? ' badge-tall-only' : '') + '">'
            + (s.tallSpecific ? '★ ' : '') + escapeHtml(s.classification) + '</li>'];
        if (s.hasTops) badges.push('<li class="badge">Tops</li>');
        if (s.hasBottoms) badges.push('<li class="badge">Bottoms</li>');

        const rows = sizingRows(s).map(r =>
            '<div class="sizing-row"><dt>' + escapeHtml(r.label) + '</dt><dd>' + escapeHtml(r.value) + '</dd></div>').join('');
        const verified = lastVerifiedLabel(s);

        const isFaved = favs.includes(s.name);
        const safeName = escapeHtml(s.name);

        return '<div class="card-wrap">'
            + '<div class="store-card">'
            + '<' + titleTag + ' class="link-title">' + safeName + '</' + titleTag + '>'
            + '<ul class="badges">' + badges.join('') + '</ul>'
            + (rows ? '<dl class="sizing">' + rows + '</dl>' : '')
            + (s.note ? '<p class="card-note">' + escapeHtml(s.note) + '</p>' : '')
            + (verified ? '<p class="card-verified">' + escapeHtml(verified) + '</p>' : '')
            + (safeHref ? '<a class="shop-btn" href="' + safeHref + '" data-store="' + dataStore + '" data-store-slug="' + escapeHtml(storeSlug || '') + '" data-store-name="' + safeName + '" data-affiliate-network="' + escapeHtml(network) + '" target="_blank" rel="noopener noreferrer sponsored">Shop ' + safeName + ' ' + ARROW_OUT + NEW_TAB + '</a>' : '')
            + '</div>'
            + '<button class="fav-btn" data-fav-name="' + safeName + '" aria-label="Save ' + safeName + ' to favorites" aria-pressed="' + isFaved + '">'
            + '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21L3 12C-3 5 6 -1 12 6C18 -1 27 5 21 12Z"/></svg></button>'
            + '</div>';
    };

    if (useFlat && flatList) {
        flatList.forEach(s => { html += renderCard(s); });
    } else {
        const t = nameSort(tallOnly);
        const m = nameSort(mainstream);
        if (t.length && m.length) {
            html += '<div class="section-break"><h2 class="section-title">Tall-Only Brands</h2><div class="section-line"></div></div>';
        }
        t.forEach(s => { html += renderCard(s); });
        if (t.length && m.length) {
            html += '<div class="section-break"><h2 class="section-title">Mainstream With Tall Sizing</h2><div class="section-line"></div></div>';
        }
        m.forEach(s => { html += renderCard(s); });
    }

    document.getElementById('storeGrid').innerHTML = html;
}

// ── INIT ─────────────────────────────────────────────────────────────────────
async function initApp() {
    try {
        await Promise.all([
            loadData(),
            (window.Tallfind && window.Tallfind.affiliates && window.Tallfind.affiliates.ready) || Promise.resolve()
        ]);
        sortStoreArrays();
        const _metaText = 'A directory of ' + countStores() + ' clothing stores with tall sizing for men and women. Compare inseams, top sizes and tall-only brands.';
        document.getElementById('metaDesc').setAttribute('content', _metaText);
        document.getElementById('ogDesc').setAttribute('content', _metaText);
        const st = readURLState();
        _skipUrlSync = true;
        switchTab(st.tab, { skipHistory: true, preserveSearch: true });
        applyURLStateToUI(st);
        if (st.tab !== 'home') render();
        _skipUrlSync = false;
        const path = tab === 'home' ? location.pathname : location.pathname + buildQueryString();
        if (location.hash === '#searchInput') document.getElementById('searchInput').focus();
        history.replaceState({ tab }, '', path);
        _historyReady = true;
        if (st.modal === 'submit') { openOverlay('modalOverlay'); }
        else if (st.modal === 'feedback') { openOverlay('feedbackOverlay'); }
        window.addEventListener('popstate', function () {
            _skipUrlSync = true;
            const next = readURLState();
            switchTab(next.tab, { skipHistory: true, preserveSearch: true });
            applyURLStateToUI(next);
            if (next.tab !== 'home') render();
            _skipUrlSync = false;
            replaceFilterURL();
            focusHeading();
        });
        const sortSel = document.getElementById('sortSelect');
        if (sortSel) {
            sortSel.addEventListener('change', function () {
                listSort = this.value;
                trackEvent('sort_changed', { sort: listSort, tab });
                render();
                replaceFilterURL();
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
        formatInseam,
        sizingRows,
        storeView,
        readURLState,
    };
}
