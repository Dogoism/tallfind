import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import * as appNs from '../assets/app.js';

const app = appNs.default || appNs;
const {
    storeView, storeCardHTML, cardMeasure, cardRows, verificationLabel,
    groupByClassification, SECTIONS, passesFilters, shopLink, AF,
    INSEAM_MISSING, NOT_VERIFIED, BIG_TALL,
} = app;

// One card template serves the interactive directory and the static directory pages.

const section = (over = {}) => ({
    classification: 'Tall Section', categories: ['tops', 'bottoms'],
    inseamMin: null, inseamMax: null, inseams: [],
    waist: null, tops: null, bottoms: null, womensSizes: null,
    namedLengths: [], note: null, collectionUrl: null,
    verification: { status: 'unverified', sourceUrl: null, lastVerified: null },
    ...over,
});
const view = (over = {}, rec = {}) => storeView({
    name: 'Test & Co', domain: 'testco.com', directory: 'men',
    url: 'https://testco.com/', affiliateUrl: null, men: section(over), ...rec,
}, 'men');
const dom = (html) => new DOMParser().parseFromString(html, 'text/html').body.firstElementChild;
const card = (over, rec, opts) => dom(storeCardHTML(view(over, rec), opts));
const text = (el, sel) => (el.querySelector(sel) || { textContent: null }).textContent;

describe('store card: content', () => {
    it('shows the name, escaped, at the heading level asked for', () => {
        const el = card({}, {}, { titleTag: 'h3' });
        expect(el.querySelector('h3.link-title').textContent).toBe('Test & Co');
        expect(storeCardHTML(view())).toContain('Test &amp; Co');
        expect(card().querySelector('h2.link-title')).toBeTruthy();
    });

    it('shows the note when there is one and nothing when there is not', () => {
        expect(text(card({ note: 'Bottoms only' }), '.card-note')).toBe('Bottoms only');
        expect(card().querySelector('.card-note')).toBeNull();
    });

    it('lists what the store sells', () => {
        const sells = (categories) => cardRows(view({ categories })).find(r => r.label === 'Sells').value;
        expect(sells(['tops', 'bottoms'])).toBe('Tops, Bottoms');
        expect(sells(['tops'])).toBe('Tops');
        expect(sells(['bottoms'])).toBe('Bottoms');
    });

    it('shows each sizing value once', () => {
        const el = card({ inseamMax: 38, waist: '30–40″', tops: 'Tall M–3XL' });
        expect([...el.querySelectorAll('.sizing dt')].map(dt => dt.textContent)).toEqual(['Waist', 'Tops', 'Sells']);
        expect(text(el, '.card-measure-value')).toBe('Up to 38″');
    });
});

describe('store card: link to the store page', () => {
    it('links the name to /stores/<slug>/ in both the static and interactive card', () => {
        [card(), card({}, {}, { isFaved: false })].forEach(el => {
            const a = el.querySelector('.link-title a');
            expect(a.getAttribute('href')).toBe('/stores/test-and-co/');
            expect(a.textContent).toBe('Test & Co');
            expect(a.hasAttribute('target')).toBe(false);
        });
    });

    it('uses the store\'s own slug field when it has one', () => {
        expect(card({}, { slug: 'test-co-uk' }).querySelector('.link-title a').getAttribute('href')).toBe('/stores/test-co-uk/');
    });

    it('keeps the Shop button pointing at the store, not the page', () => {
        expect(card().querySelector('.shop-btn').getAttribute('href')).toBe('https://testco.com/');
    });
});

describe('store card: classification badges', () => {
    it.each([
        ['Tall-Only', '★ Tall-Only', 'badge-tall-only'],
        ['Tall Section', 'Tall Section', null],
        ['Big & Tall', 'Big & Tall', 'badge-big-tall'],
        ['Runs Long', 'Runs Long', null],
        ['Made to Measure', 'Made to Measure', null],
    ])('%s', (classification, label, cls) => {
        const badge = card({ classification }).querySelector('.badge-class');
        expect(badge.textContent).toBe(label);
        ['badge-tall-only', 'badge-big-tall'].forEach(c => expect(badge.classList.contains(c)).toBe(c === cls));
    });

    it('never stars a Big & Tall store', () => {
        expect(text(card({ classification: BIG_TALL }), '.badge-class')).not.toContain('★');
    });
});

describe('store card: region badge', () => {
    it.each(['US', 'UK', 'EU', 'CA', 'AU', 'Global'])('shows %s from the region field', region => {
        expect(text(card({ region }), '.badge-region')).toBe('Region: ' + region);
    });

    it('shows no badge for Unknown, a missing field or an unlisted value', () => {
        expect(card({ region: 'Unknown' }).querySelector('.badge-region')).toBeNull();
        expect(card().querySelector('.badge-region')).toBeNull();
        expect(card({ region: 'Mars' }).querySelector('.badge-region')).toBeNull();
    });

    it('no longer infers a region from the web address or the note', () => {
        expect(card({}, { domain: 'example.co.uk' }).querySelector('.badge-region')).toBeNull();
        expect(card({ note: 'UK-based; tops only' }).querySelector('.badge-region')).toBeNull();
        expect(app.regionFor).toBeUndefined();
    });
});

describe('store card: empty states', () => {
    it('says the inseam is not verified when a store sells bottoms and none is on file', () => {
        const el = card();
        expect(INSEAM_MISSING).toBe('Inseam not verified yet');
        expect(text(el, '.card-measure-empty')).toBe('Inseam not verified yet');
        expect(el.querySelector('.card-measure-value')).toBeNull();
    });

    it('shows the inseam when one is on file', () => {
        expect(cardMeasure(view({ inseamMax: 40 }))).toEqual({ label: 'Inseam', value: 'Up to 40″' });
        expect(cardMeasure(view({ inseamMin: 34, inseamMax: 40 }))).toEqual({ label: 'Inseam', value: '34–40″' });
        expect(cardMeasure(view({ inseams: [34, 36] }))).toEqual({ label: 'Inseam', value: '34, 36″' });
    });

    it('falls back to named lengths before saying nothing is on file', () => {
        expect(cardMeasure(view({ namedLengths: ['Long', 'X-Long'] }))).toEqual({ label: 'Lengths', value: 'Long, X-Long' });
        const el = card({ namedLengths: ['Long'] });
        expect(el.querySelector('.card-measure-empty')).toBeNull();
        expect([...el.querySelectorAll('.sizing dt')].map(dt => dt.textContent)).not.toContain('Lengths');
    });

    it('shows no inseam line for a store that sells no bottoms', () => {
        expect(cardMeasure(view({ categories: ['tops'] }))).toBeNull();
        expect(card({ categories: ['tops'] }).querySelector('.card-measure')).toBeNull();
    });

    it('never shows a date for an unverified store', () => {
        expect(NOT_VERIFIED).toBe('Not verified yet');
        expect(text(card(), '.card-verified')).toBe('Not verified yet');
        const partial = [
            { status: 'unverified', sourceUrl: null, lastVerified: '2026-12-01' },
            { status: 'verified', sourceUrl: null, lastVerified: '2026-12-01' },
            { status: 'verified', sourceUrl: 'https://testco.com/sizes', lastVerified: null },
            { status: 'verified', sourceUrl: 'https://testco.com/sizes', lastVerified: 'last week' },
        ];
        partial.forEach(verification => {
            const label = verificationLabel(view({ verification }));
            expect(label, JSON.stringify(verification)).toBe('Not verified yet');
            expect(label).not.toMatch(/\d/);
        });
    });

    it('says needs review, without a date, for an entry marked needs review', () => {
        [
            { status: 'needs review', sourceUrl: 'https://testco.com/sizes', lastVerified: '2026-12-01' },
            { status: 'needs review', sourceUrl: null, lastVerified: null },
        ].forEach(verification => {
            expect(text(card({ verification }), '.card-verified')).toBe('Needs review');
        });
    });

    it('shows the month on file for a verified store', () => {
        const verification = { status: 'verified', sourceUrl: 'https://testco.com/sizes', lastVerified: '2026-12-14' };
        expect(text(card({ verification }), '.card-verified')).toBe('Last verified December 2026');
    });
});

describe('store card: links', () => {
    it('sends Shop to the collection when one is on file, else the store', () => {
        expect(card({ collectionUrl: 'https://testco.com/tall' }).querySelector('.shop-btn').getAttribute('href')).toBe('https://testco.com/tall');
        expect(card().querySelector('.shop-btn').getAttribute('href')).toBe('https://testco.com/');
    });

    it('keeps the outbound rel logic in the interactive card', () => {
        const s = view({ collectionUrl: 'https://testco.com/tall' });
        const plain = dom(storeCardHTML(s, { link: shopLink(s, null), isFaved: false })).querySelector('.shop-btn');
        expect(plain.getAttribute('rel')).toBe('noopener noreferrer');
        expect(plain.getAttribute('target')).toBe('_blank');
        expect(plain.dataset.storeName).toBe('Test & Co');
        const af = { affiliateUrl: () => 'https://testco.com/tall?tag=x', slugFor: () => 'test-co', networkFor: () => 'amazon' };
        const paid = dom(storeCardHTML(s, { link: shopLink(s, af), isFaved: false })).querySelector('.shop-btn');
        expect(paid.getAttribute('rel')).toBe('noopener noreferrer sponsored');
        expect(paid.dataset.affiliateNetwork).toBe('amazon');
    });

    it('drops an unsafe link instead of rendering it', () => {
        expect(card({}, { url: 'javascript:alert(1)' }).querySelector('.shop-btn')).toBeNull();
    });

    it('offers a way to report an issue, naming the store', () => {
        const staticLink = card().querySelector('.card-report');
        expect(staticLink.getAttribute('href')).toBe('/?modal=feedback');
        expect(staticLink.textContent).toBe('Report an issue with Test & Co');
        expect(staticLink.dataset.action).toBeUndefined();
        const live = card({}, {}, { isFaved: false }).querySelector('.card-report');
        expect(live.dataset.action).toBe('open-feedback');
        expect(live.dataset.reportStore).toBe('Test & Co');
    });

    it('has a Save button only in the interactive directory', () => {
        expect(card().querySelector('.fav-btn')).toBeNull();
        expect(card({}, {}, { isFaved: true }).querySelector('.fav-btn').getAttribute('aria-pressed')).toBe('true');
        expect(card({}, {}, { isFaved: false }).querySelector('.fav-btn').getAttribute('aria-pressed')).toBe('false');
    });
});

describe('directory sections', () => {
    const list = ['Made to Measure', 'Big & Tall', 'Tall-Only', 'Runs Long', 'Tall Section', 'Big & Tall']
        .map((classification, i) => view({ classification }, { name: 'Store ' + i }));

    it('files every store under its own classification, in a fixed order', () => {
        const groups = groupByClassification(list);
        expect(groups.map(g => g.title)).toEqual([
            'Tall-only brands', 'Stores with a tall section', 'Big & Tall stores', 'Stores that run long', 'Made to measure',
        ]);
        groups.forEach(g => g.stores.forEach(s => expect(s.classification).toBe(g.classification)));
        expect(groups.reduce((n, g) => n + g.stores.length, 0)).toBe(list.length);
    });

    it('does not put Big & Tall under any other heading', () => {
        groupByClassification(list).forEach(g => {
            if (g.classification !== BIG_TALL) expect(g.stores.some(s => s.bigTall)).toBe(false);
        });
        expect(SECTIONS.map(s => s.title).join(' ')).not.toMatch(/mainstream/i);
    });

    it('leaves out a heading with no stores', () => {
        expect(groupByClassification(list.filter(s => !s.bigTall)).map(g => g.classification)).not.toContain(BIG_TALL);
        expect(groupByClassification([])).toEqual([]);
    });
});

describe('filters', () => {
    const reset = () => Object.keys(AF).forEach(k => { AF[k] = false; });
    const stores = ['Tall-Only', 'Tall Section', 'Big & Tall', 'Runs Long', 'Made to Measure'].map(classification => view({ classification }));
    const shown = () => stores.filter(s => passesFilters(s, '', [])).map(s => s.classification);

    it('has a Tall Section filter alongside the others', () => {
        reset();
        AF.tallSection = true;
        expect(shown()).toEqual(['Tall Section']);
        AF.bigTall = true;
        expect(shown()).toEqual(['Tall Section', 'Big & Tall']);
        reset();
        expect(shown().length).toBe(5);
    });

    it('has a labelled group and a pressable button for every filter', () => {
        const page = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');
        Object.keys(AF).forEach(k => {
            const button = page.getElementById('f-' + k);
            expect(button, k).toBeTruthy();
            expect(button.tagName).toBe('BUTTON');
            const group = button.closest('[role="group"]');
            expect(group.getAttribute('aria-labelledby') || group.getAttribute('aria-label'), k).toBeTruthy();
        });
        expect(page.querySelectorAll('#inseamRow button[data-ins]').length).toBe(6);
        expect(page.querySelector('label[for="sortSelect"]').textContent).toBe('Sort');
        expect(page.getElementById('storeCount').getAttribute('role')).toBe('status');
    });
});

// The static pages are built by tools/build_directories.py, which mirrors the template.
describe.each(['men', 'women'])('%s static directory uses the same card', dir => {
    const stores = JSON.parse(readFileSync('data/stores.json', 'utf8')).filter(s => s[dir] && s[dir].status !== 'suspended');
    const page = new DOMParser().parseFromString(readFileSync(dir + '/index.html', 'utf8'), 'text/html');
    const built = [...page.querySelectorAll('.grid > li > .card-wrap')];
    const read = (el) => ({
        name: text(el, '.link-title'),
        page: el.querySelector('.link-title a') ? el.querySelector('.link-title a').getAttribute('href') : null,
        badges: [...el.querySelectorAll('.badge')].map(b => b.className + '|' + b.textContent),
        measure: el.querySelector('.card-measure') ? el.querySelector('.card-measure').className + '|' + text(el, '.card-measure') : null,
        note: text(el, '.card-note'),
        rows: [...el.querySelectorAll('.sizing-row')].map(r => r.textContent),
        verified: text(el, '.card-verified'),
        shop: new URL(el.querySelector('.shop-btn').getAttribute('href')).toString(),
        shopText: text(el, '.shop-btn'),
        links: [...el.querySelectorAll('.card-links a')].map(a => a.textContent.trim() + '|' + new URL(a.getAttribute('href')).toString()),
        linksLabel: el.querySelector('.card-links') ? el.querySelector('.card-links').getAttribute('aria-label') : null,
        report: el.querySelector('.card-report').getAttribute('href') + '|' + text(el, '.card-report'),
        order: [...el.querySelector('.store-card').children].map(c => c.className),
    });

    it('has one card per store', () => {
        expect(built.length).toBe(stores.length);
    });

    it('matches the template field for field', () => {
        stores.forEach((rec, i) => {
            const expected = read(dom(storeCardHTML(storeView(rec, dir))));
            expect(read(built[i]), rec.name).toEqual(expected);
        });
    });
});
