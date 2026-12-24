let menStores = [];
let womenStores = [];

function resolveDataUrl(fileName) {
    try {
        return new URL('data/' + fileName, window.location.origin + '/').toString();
    } catch (e) {
        return '/data/' + fileName;
    }
}

async function loadData() {
    const [menRes, womenRes] = await Promise.all([
        fetch(resolveDataUrl('men.json')),
        fetch(resolveDataUrl('women.json'))
    ]);
    if (!menRes.ok || !womenRes.ok) {
        throw new Error('Failed to load directory data.');
    }
    [menStores, womenStores] = await Promise.all([
        menRes.json(),
        womenRes.json()
    ]);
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
    if (tab === 'men') p.set('ins', String(minInseam));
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
    minInseam = tab === 'men' ? st.ins : 0;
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
const _skip = v => !v || /^(N\/A|Not listed|Not specified|Varies|Shorts only|None)/i.test(v);
const escapeHtml = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
function safeUrl(url) {
    try {
        const parsed = new URL(String(url || ''));
        return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : '';
    } catch {
        return '';
    }
}

const arrowSvg = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';

function generateDesc(s, isMen) {
    if (s.notes) return s.notes;

    if (s.tallSpecific) {
        if (isMen) {
            if (s.hasTops && s.hasBottoms) {
                if (s.inseam >= 40) return 'Purpose-built for tall men with inseams up to ' + s.inseamD + '. Full range of tops and bottoms in proper tall proportions.';
                if (s.inseam >= 38) return 'Dedicated tall brand with tops and bottoms. Inseams reach ' + s.inseamD + ', which puts it well above average.';
                return 'Tall-specific brand with both tops and bottoms designed around taller frames.';
            }
            if (s.hasTops) return 'Dedicated tall brand focused on tops in genuine tall cuts.';
            if (s.hasBottoms) return 'Tall-specific brand with bottoms' + (s.inseam ? ' reaching ' + s.inseamD + ' inseam' : ' in extended lengths') + '.';
        } else {
            if (s.hasTops && s.hasBottoms) return 'Dedicated tall brand with tops and bottoms cut for taller proportions.';
            if (s.hasTops) return 'Tall-specific brand focused on tops for taller frames.';
            if (s.hasBottoms) return 'Dedicated tall brand specializing in bottoms with extended lengths.';
        }
        return 'Dedicated tall brand.';
    }

    // Mainstream
    const has = s.hasTops && s.hasBottoms ? 'tops and bottoms' : s.hasTops ? 'tops' : 'bottoms';
    if (isMen) {
        if (s.inseam >= 38) return 'Solid mainstream option with tall ' + has + '. Inseams go up to ' + s.inseamD + '.';
        if (s.inseam >= 36) return 'Carries tall ' + has + ' with inseams to ' + s.inseamD + '. Reliable for the basics.';
        if (s.inseam) return 'Has a tall section for ' + has + '. Inseam tops out at ' + s.inseamD + '.';
        if (!s.hasTops && s.hasBottoms) return 'Tall sizing for bottoms only. Worth checking for specific pieces.';
        if (s.hasTops && !s.hasBottoms) return 'Carries tall tops but no tall bottoms. Good for layering pieces.';
        return 'Mainstream retailer with a dedicated tall section for ' + has + '.';
    } else {
        if (!_skip(s.bottomSizes) && !_skip(s.topSizes)) return 'Mainstream retailer with tall options for ' + has + '. Decent range in both categories.';
        if (s.hasTops && !s.hasBottoms) return 'Carries tall tops but limited bottom options.';
        if (!s.hasTops && s.hasBottoms) return 'Tall sizing focused on bottoms and extended lengths.';
        return 'Mainstream retailer with a tall section for ' + has + '.';
    }
}

function matchesSearch(s, q, isMen) {
    if (!q) return true;
    const fields = [
        s.name, s.domain, s.notes || '', s.topSizes || '',
        s.tallSpecific ? 'tall-specific tall specific dedicated tall-only' : 'mainstream',
        s.hasTops ? 'tops shirts' : '',
        s.hasBottoms ? 'bottoms pants jeans' : ''
    ];
    if (isMen) {
        fields.push(s.inseamD || '', s.waist || '');
    } else {
        fields.push(s.bottomSizes || '');
    }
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
    document.getElementById('inseamRow').style.display = tab === 'men' ? '' : 'none';
    syncSortSelectOptions();

    document.getElementById('dirTitle').textContent = tab === 'men' ? "Men's Tall" : "Women's Tall";
    document.title = document.getElementById('dirTitle').textContent + ' Clothing | Tallfind';
    document.getElementById('dirMeta').textContent = tab === 'men'
        ? menStores.length + ' hand-checked stores with genuine tall sizing for men 6\'2" and above. Filter by inseam, store type, and more.'
        : womenStores.length + ' hand-checked stores with tall sizing for women 5\'9" and above. Filter by store type, sizing, and more.';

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

// ── HOMEPAGE RENDER ──────────────────────────────────────────────────────────
function renderHomepage() {
    const total = menStores.length + womenStores.length;
    const maxIns = menStores.reduce(function(m, s) { return s.inseam && s.inseam > m ? s.inseam : m; }, 0);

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
        var url = af ? af.affiliateUrl(s) : s.url;
        var href = safeUrl(url);
        var safeName = escapeHtml(s.name);
        if (href) {
            return '<a class="hp-brand" href="' + href + '" target="_blank" rel="noopener noreferrer sponsored"'
                + ' data-store-name="' + safeName + '"'
                + ' data-store-slug="' + escapeHtml(af ? af.slugFor(s) : '') + '"'
                + ' data-affiliate-network="' + escapeHtml(af ? af.networkFor(s) : 'none') + '"'
                + '>' + safeName + '</a>';
        }
        return '<span class="hp-brand">' + safeName + '</span>';
    }).join('');

    var _months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    var _now = new Date();
    var updatedStr = 'Updated ' + _months[_now.getMonth()] + ' ' + _now.getFullYear();

    document.getElementById('homepageContent').innerHTML =
    // ── HERO ──
    '<section class="hp-hero-section">'
    + '<div class="hp-hero">'
    +   '<picture class="hp-hero-pic">'
    +     '<source media="(max-width: 640px)" type="image/webp" srcset="assets/hero-mobile.webp">'
    +     '<source media="(max-width: 640px)" type="image/jpeg" srcset="assets/hero-mobile.jpg">'
    +     '<source type="image/webp" srcset="assets/hero.webp">'
    +     '<img class="hp-hero-img" src="assets/hero.jpg" alt="Three tall figures in curated fits — denim and tee, black vest and trousers, cream sweater and chocolate pants" loading="eager" fetchpriority="high">'
    +   '</picture>'
    +   '<div class="hp-hero-overlay"></div>'
    +   '<div class="hp-hero-content">'
    +     '<div class="hp-pill">Curated Tall Clothing Directory</div>'
    +     '<h1 tabindex="-1">Find brands that actually fit.</h1>'
    +     '<p>A hand-reviewed directory of ' + total + ' tall-friendly stores for men and women. Every store verified, every size range confirmed.</p>'
    +     '<button class="hp-cta" data-action="tab" data-tab="men">Browse the Directory ' + arrowSvg + '</button>'
    +   '</div>'
    +   '<div class="hp-hero-meta"><span>' + total + ' Stores Reviewed</span><span>' + updatedStr + '</span></div>'
    + '</div>'
    + '</section>'

    // ── BROWSE CARDS ──
    + '<div class="hp-section-label">Browse by Category</div>'
    + '<section class="hp-browse-grid">'
    +   '<a class="hp-browse-card hp-browse-card-sage" href="/?tab=men" data-action="tab" data-tab="men">'
    +     '<div>'
    +       '<h2>Men’s Tall</h2>'
    +       '<p>' + menStores.length + ' vetted stores with inseams up to ' + maxIns + '"</p>'
    +     '</div>'
    +     '<span class="hp-browse-cta">Browse directory ' + arrowSvg + '</span>'
    +   '</a>'
    +   '<a class="hp-browse-card hp-browse-card-sand" href="/?tab=women" data-action="tab" data-tab="women">'
    +     '<div>'
    +       '<h2>Women’s Tall</h2>'
    +       '<p>' + womenStores.length + ' vetted stores with extended length options</p>'
    +     '</div>'
    +     '<span class="hp-browse-cta">Browse directory ' + arrowSvg + '</span>'
    +   '</a>'
    + '</section>'

    + '<nav class="hp-brands" aria-label="Featured brands">' + brandsHTML + '</nav>';

    document.getElementById('homeFooter').innerHTML =
        '<div class="hp-footer-inner">'
    +     '<div class="hp-footer-grid">'
    +       '<div class="hp-footer-brand">'
    +         '<div class="hp-footer-logo">Tall<em>find</em></div>'
    +         '<p>Curated tall fashion<br>for men and women.</p>'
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
    +         '<h2>Resources</h2>'
    +         '<ul>'
    +           '<li><a href="/?modal=submit" data-action="open-modal" aria-haspopup="dialog">Submit a Store</a></li>'
    +           '<li><a href="/?modal=feedback" data-action="open-feedback" aria-haspopup="dialog">Send Feedback</a></li>'
    +         '</ul>'
    +       '</div>'
    +     '</div>'
    +     '<div class="hp-footer-bottom">'
    +       '<span>© ' + _now.getFullYear() + ' Tallfind · Some outbound links may be affiliate links. <a href="/how-we-review/#disclosure">How this works</a>.</span>'
    +       '<span>Data sourced from community research by <a href="https://www.reddit.com/u/wildthingking" target="_blank" rel="noopener">u/wildthingking</a></span>'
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
    const active = any || (tab === 'men' && minInseam > 0)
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
        const ai = a.inseam == null ? -1 : a.inseam;
        const bi = b.inseam == null ? -1 : b.inseam;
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
        if (isMen && minInseam > 0 && (s.inseam === null || s.inseam < minInseam)) return false;
        if (!matchesSearch(s, q, isMen)) return false;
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
    const renderCard = (s, idx) => {
        const hasUrl = !!s.url;
        const finalUrl = af ? af.affiliateUrl(s) : s.url;
        const safeHref = safeUrl(finalUrl);
        const dataStore = encodeURIComponent(s.name);
        const storeSlug = af ? af.slugFor(s) : '';
        const network = af ? af.networkFor(s) : 'none';
        const catLabel = s.tallSpecific ? 'Tall-Only' : 'Tall Section';
        const genderLabel = isMen ? "Men's" : "Women's";

        const desc = generateDesc(s, isMen);

        const stats = [];
        if (s.tallSpecific) stats.push({ text: '★ Tall-Only', highlight: true });
        else stats.push({ text: 'Tall Section', highlight: false });

        if (s.hasTops && s.hasBottoms) stats.push({ text: 'Tops & Bottoms', highlight: false });
        else if (s.hasTops) stats.push({ text: 'Tops', highlight: false });
        else if (s.hasBottoms) stats.push({ text: 'Bottoms', highlight: false });

        if (isMen && !_skip(s.inseamD)) {
            const ins = /^\d/.test(s.inseamD) ? s.inseamD + ' inseam' : s.inseamD;
            stats.push({ text: ins, highlight: s.inseam >= 38 });
        }
        if (!isMen && !_skip(s.bottomSizes) && s.bottomSizes.length < 30) {
            stats.push({ text: s.bottomSizes, highlight: false });
        }

        const featColors = ['featured-sage', 'featured-sand', 'featured-clay'];
        const featClass = s.tallSpecific && idx < 3 ? ' ' + featColors[idx % 3] : '';
        const isFaved = favs.includes(s.name);
        const safeName = escapeHtml(s.name);
        const safeDesc = escapeHtml(desc);
        const safeCatLabel = escapeHtml(catLabel);
        const safeGenderLabel = escapeHtml(genderLabel);

        return '<div class="card-wrap">'
            + (hasUrl && safeHref ? '<a class="link-card' + featClass + '" href="' + safeHref + '" data-store="' + dataStore + '" data-store-slug="' + escapeHtml(storeSlug || '') + '" data-store-name="' + safeName + '" data-affiliate-network="' + escapeHtml(network) + '" target="_blank" rel="noopener noreferrer sponsored">' : '<div class="link-card' + featClass + '">')
            + '<div>'
            + '<div class="link-category">' + safeGenderLabel + ' · ' + safeCatLabel + '</div>'
            + '<' + titleTag + ' class="link-title">' + safeName + '</' + titleTag + '>'
            + (desc ? '<div class="link-description">' + safeDesc + '</div>' : '')
            + '</div>'
            + (hasUrl && safeHref ? '<div class="link-action"><span>Visit Store</span>' + arrowSvg + '</div>' : '')
            + '<div class="stats-row">' + stats.map(st => '<span class="stat' + (st.highlight ? ' stat-highlight' : '') + '">' + escapeHtml(st.text) + '</span>').join('') + '</div>'
            + (hasUrl && safeHref ? '</a>' : '</div>')
            + '<button class="fav-btn" data-fav-name="' + safeName + '" aria-label="Save ' + safeName + ' to favorites" aria-pressed="' + isFaved + '">'
            + '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21L3 12C-3 5 6 -1 12 6C18 -1 27 5 21 12Z"/></svg></button>'
            + '</div>';
    };

    if (useFlat && flatList) {
        flatList.forEach((s, i) => { html += renderCard(s, i); });
    } else {
        const t = nameSort(tallOnly);
        const m = nameSort(mainstream);
        if (t.length && m.length) {
            html += '<div class="section-break"><h2 class="section-title">Tall-Only Brands</h2><div class="section-line"></div></div>';
        }
        t.forEach((s, i) => { html += renderCard(s, i); });
        if (t.length && m.length) {
            html += '<div class="section-break"><h2 class="section-title">Mainstream With Tall Sizing</h2><div class="section-line"></div></div>';
        }
        m.forEach((s, i) => { html += renderCard(s, i); });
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
        const _total = menStores.length + womenStores.length;
        const _metaText = 'A hand-reviewed directory of ' + _total + ' tall-friendly clothing stores for men and women. Every store verified, every size range confirmed.';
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
        _skip,
        normalizeTab,
        nameSort,
        sortFlatInseamMen,
        matchesSearch,
        generateDesc,
        readURLState,
    };
}
