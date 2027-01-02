import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeEach } from 'vitest';
import * as appNs from '../assets/app.js';

const app = appNs.default || appNs;
const {
    storeView, storeCardHTML, cardRows, sellsLabel, passesFilters, passesXF, filterCoverage, xfOptions,
    readURLState, AF, XF, DETAILED_CATEGORIES, REGIONS, PRICE_BANDS, FILTER_COVERAGE_MIN,
} = app;

// The optional store fields: detailed categories, region, price band, shipping, returns,
// height, dress and shoe sizes, and secondary links.

const section = (over = {}) => ({
    classification: 'Tall Section', categories: ['tops', 'bottoms'],
    inseamMin: null, inseamMax: null, inseams: [],
    waist: null, tops: null, bottoms: null, womensSizes: null,
    namedLengths: [], note: null, collectionUrl: null,
    verification: { status: 'unverified', sourceUrl: null, lastVerified: null },
    ...over,
});
const view = (over = {}, name = 'Test & Co') => storeView({
    name, domain: 'testco.com', directory: 'women', url: 'https://testco.com/', affiliateUrl: null, women: section(over),
}, 'women');
const dom = (html) => new DOMParser().parseFromString(html, 'text/html').body.firstElementChild;
const row = (s, label) => (cardRows(s).find(r => r.label === label) || {}).value;
const reset = () => {
    Object.keys(AF).forEach(k => { AF[k] = false; });
    Object.keys(XF).forEach(k => { XF[k] = ''; });
};

describe('controlled lists', () => {
    it('match the lists in the validator', () => {
        const py = readFileSync('tools/validate_data.py', 'utf8');
        const set = (name) => [...py.split(name + ' = {')[1].split('}')[0].matchAll(/"([^"]+)"/g)].map(m => m[1]).sort();
        expect(Object.keys(DETAILED_CATEGORIES).sort()).toEqual(set('DETAILED_CATEGORIES'));
        expect([...REGIONS].sort()).toEqual(set('REGION_CODES'));
        expect(Object.keys(PRICE_BANDS).sort()).toEqual(set('PRICE_BANDS'));
    });

    it('has the fourteen detailed categories', () => {
        expect(Object.keys(DETAILED_CATEGORIES)).toEqual(['jeans', 'trousers', 'dresses', 'tops', 'jackets-coats', 'activewear',
            'swimwear', 'loungewear', 'shoes', 'suits-workwear', 'shorts', 'skirts', 'knitwear', 'underwear']);
    });
});

describe('defaults for a store with none of the new fields', () => {
    const s = view();
    it('reads as unknown or empty', () => {
        expect(s.region).toBe('');
        expect(s.priceBand).toBe('');
        expect(s.shipsTo).toEqual([]);
        expect(s.categoriesDetailed).toEqual([]);
        expect(s.secondaryLinks).toEqual([]);
        expect([s.returnsNote, s.heightRange, s.dressSizeRange, s.shoeSizeRange]).toEqual([null, null, null, null]);
    });

    it('adds no rows and no links to the card', () => {
        expect(cardRows(s).map(r => r.label)).toEqual(['Sells']);
        expect(dom(storeCardHTML(s)).querySelector('.card-links')).toBeNull();
    });

    it('treats the word Unknown the same as a missing field', () => {
        const u = view({ region: 'Unknown', priceBand: 'Unknown', shipsTo: ['Unknown'] });
        expect([u.region, u.priceBand, u.shipsTo]).toEqual(['', '', []]);
        expect(cardRows(u).map(r => r.label)).toEqual(['Sells']);
    });
});

describe('card rows for the new fields', () => {
    it('shows detailed categories when present, else tops and bottoms', () => {
        expect(sellsLabel(view({ categoriesDetailed: ['jeans', 'jackets-coats', 'suits-workwear'] }))).toBe('Jeans, Jackets and coats, Suits and workwear');
        expect(sellsLabel(view())).toBe('Tops, Bottoms');
        expect(sellsLabel(view({ categories: ['tops'] }))).toBe('Tops');
        expect(sellsLabel(view({ categoriesDetailed: [] }))).toBe('Tops, Bottoms');
    });

    it('shows price, shipping, returns, height, dress and shoe sizes only when on file', () => {
        const s = view({ priceBand: 'mid', shipsTo: ['UK', 'EU'], returnsNote: 'Test returns text', heightRange: 'Test height text',
            dressSizeRange: 'Test dress text', shoeSizeRange: 'Test shoe text' });
        expect(row(s, 'Price')).toBe('Mid-range');
        expect(row(s, 'Ships to')).toBe('UK, EU');
        expect(row(s, 'Returns')).toBe('Test returns text');
        expect(row(s, 'Height')).toBe('Test height text');
        expect(row(s, 'Dress sizes')).toBe('Test dress text');
        expect(row(s, 'Shoe sizes')).toBe('Test shoe text');
    });

    it('finds a store by a detailed category in search', () => {
        expect(app.matchesSearch(view({ categoriesDetailed: ['swimwear'] }), 'swimwear')).toBe(true);
        expect(app.matchesSearch(view(), 'swimwear')).toBe(false);
    });
});

describe('secondary links', () => {
    const links = [{ label: 'Tall shirts', url: 'https://testco.com/shirts' }, { label: 'Tall <tees>', url: 'https://testco.com/tees' }];

    it('render as plain links on static pages', () => {
        const list = dom(storeCardHTML(view({ secondaryLinks: links }))).querySelector('.card-links');
        expect(list.getAttribute('aria-label')).toBe('More at Test & Co');
        const a = [...list.querySelectorAll('a')];
        expect(a.map(x => x.getAttribute('href'))).toEqual(['https://testco.com/shirts', 'https://testco.com/tees']);
        expect(a[1].textContent).toBe('Tall <tees>');
        expect(a[0].hasAttribute('rel')).toBe(false);
    });

    it('open in a new tab and are never sponsored in the interactive directory', () => {
        const s = view({ secondaryLinks: links });
        const a = dom(storeCardHTML(s, { link: app.shopLink(s, null), isFaved: false })).querySelector('.card-links a');
        expect(a.getAttribute('target')).toBe('_blank');
        expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    });

    it('drop an unsafe link', () => {
        const el = dom(storeCardHTML(view({ secondaryLinks: [{ label: 'Bad', url: 'javascript:alert(1)' }] })));
        expect(el.querySelector('.card-links')).toBeNull();
    });
});

describe('category, price and shipping filters', () => {
    beforeEach(reset);
    const stores = [
        view({ categoriesDetailed: ['jeans', 'tops'], priceBand: 'budget', shipsTo: ['UK'] }, 'A'),
        view({ categoriesDetailed: ['dresses'], priceBand: 'premium', shipsTo: ['Global'] }, 'B'),
        view({ categoriesDetailed: ['jeans'], priceBand: 'premium', shipsTo: ['US', 'CA'] }, 'C'),
        view({}, 'D'),
    ];
    const shown = () => stores.filter(s => passesFilters(s, '', [])).map(s => s.name);

    it('show everything when off', () => {
        expect(shown()).toEqual(['A', 'B', 'C', 'D']);
    });

    it('filter by detailed category when a store has one', () => {
        XF.category = 'jeans';
        expect(shown()).toEqual(['A', 'C']);
        XF.category = 'dresses';
        expect(shown()).toEqual(['B']);
    });

    it('never match a store with nothing on file', () => {
        ['category', 'priceBand', 'shipsTo'].forEach(k => {
            Object.keys(DETAILED_CATEGORIES).concat(Object.keys(PRICE_BANDS), REGIONS).forEach(v => {
                expect(passesXF(stores[3], k, v)).toBe(false);
            });
        });
    });

    it('filter by price band', () => {
        XF.priceBand = 'premium';
        expect(shown()).toEqual(['B', 'C']);
        XF.priceBand = 'luxury';
        expect(shown()).toEqual([]);
    });

    it('filter by shipping region, counting Global as every region', () => {
        XF.shipsTo = 'UK';
        expect(shown()).toEqual(['A', 'B']);
        XF.shipsTo = 'CA';
        expect(shown()).toEqual(['B', 'C']);
        XF.shipsTo = 'AU';
        expect(shown()).toEqual(['B']);
    });

    it('combine with each other and with the existing filters', () => {
        XF.category = 'jeans';
        XF.priceBand = 'premium';
        expect(shown()).toEqual(['C']);
        AF.hasTops = true;
        expect(shown()).toEqual(['C']);
        AF.tallSpecific = true;
        expect(shown()).toEqual([]);
    });

    it('can be skipped one at a time, for the empty-state hint', () => {
        XF.category = 'dresses';
        XF.priceBand = 'budget';
        expect(shown()).toEqual([]);
        expect(stores.filter(s => passesFilters(s, '', [], 'category')).map(s => s.name)).toEqual(['A']);
        expect(stores.filter(s => passesFilters(s, '', [], 'priceBand')).map(s => s.name)).toEqual(['B']);
    });

    it('keep the existing Tops and Bottoms filters working from categories', () => {
        const topsOnly = view({ categories: ['tops'] }, 'E');
        AF.hasBottoms = true;
        expect(passesFilters(topsOnly, '', [])).toBe(false);
        expect(passesFilters(stores[3], '', [])).toBe(true);
    });

    it('read their values from the URL and ignore unknown ones', () => {
        const at = (search) => { history.replaceState({}, '', '/' + search); return readURLState().xf; };
        expect(at('?tab=women&cat=jeans&price=mid&ship=UK')).toEqual({ category: 'jeans', priceBand: 'mid', shipsTo: 'UK' });
        expect(at('?tab=women&cat=hats&price=cheap&ship=Mars')).toEqual({ category: '', priceBand: '', shipsTo: '' });
        expect(at('?tab=women')).toEqual({ category: '', priceBand: '', shipsTo: '' });
        history.replaceState({}, '', '/');
    });
});

describe('filter controls stay hidden until the data is there', () => {
    const page = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');
    const data = JSON.parse(readFileSync('data/stores.json', 'utf8'));
    const dirs = { men: data.filter(s => s.men).map(s => storeView(s, 'men')), women: data.filter(s => s.women).map(s => storeView(s, 'women')) };

    it('ships each control hidden, with a label', () => {
        ['category', 'priceBand', 'shipsTo'].forEach(k => {
            expect(page.getElementById('xrow-' + k).hasAttribute('hidden'), k).toBe(true);
            expect(page.querySelector('label[for="x-' + k + '"]'), k).toBeTruthy();
            expect(page.getElementById('x-' + k).dataset.xfilter).toBe(k);
        });
    });

    it('measures coverage as the share of stores with data', () => {
        const list = [view({ priceBand: 'mid' }), view({ priceBand: 'Unknown' }), view(), view({ priceBand: 'luxury' })];
        expect(filterCoverage(list, 'priceBand')).toBe(0.5);
        expect(filterCoverage(list, 'shipsTo')).toBe(0);
        expect(filterCoverage([], 'category')).toBe(0);
        expect(FILTER_COVERAGE_MIN).toBe(0.5);
    });

    it('offers only values that some store has', () => {
        const list = [view({ categoriesDetailed: ['skirts', 'jeans'] }), view({ shipsTo: ['Global'] })];
        expect(xfOptions(list, 'category')).toEqual(['jeans', 'skirts']);
        expect(xfOptions(list, 'shipsTo')).toEqual(['US', 'UK', 'EU', 'CA', 'AU']);
        expect(xfOptions(list, 'priceBand')).toEqual([]);
    });

    it('is below the threshold for all three in today\'s data, so nothing shows', () => {
        ['men', 'women'].forEach(dir => ['category', 'priceBand', 'shipsTo'].forEach(k => {
            expect(filterCoverage(dirs[dir], k), dir + ' ' + k).toBe(0);
        }));
    });
});

describe('migrated data', () => {
    const data = JSON.parse(readFileSync('data/stores.json', 'utf8'));
    const entries = data.flatMap(s => ['men', 'women'].filter(d => s[d]).map(d => ({ name: s.name, dir: d, e: s[d] })));

    it('sets a region only on the three verified UK storefronts', () => {
        expect(entries.filter(x => 'region' in x.e).map(x => x.name + ' ' + x.dir + ' ' + x.e.region))
            .toEqual(['Dorothy Perkins women UK', 'Next women UK', 'Zalando women UK']);
    });

    it('adds exactly the five approved secondary links', () => {
        expect(entries.flatMap(x => (x.e.secondaryLinks || []).map(l => x.name + ' ' + x.dir + ' ' + l.url))).toEqual([
            'Abercrombie & Fitch men https://www.abercrombie.com/shop/us/mens-tall-tops-tops',
            'Banana Republic men https://bananarepublic.gap.com/browse/mens-tall/casual-shirts?cid=1126983',
            'Todd Shelton men https://toddshelton.com/shirts/tall-men',
            'Todd Shelton men https://toddshelton.com/t-shirts/tall-men',
            'UNTUCKit men https://www.untuckit.com/collections/tall-slim-fit',
        ]);
    });

    it('fills none of the other new fields', () => {
        ['categoriesDetailed', 'priceBand', 'shipsTo', 'returnsNote', 'heightRange', 'dressSizeRange', 'shoeSizeRange'].forEach(f => {
            expect(entries.filter(x => f in x.e).map(x => x.name), f).toEqual([]);
        });
    });
});
