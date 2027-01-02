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
    // The directories hold active entries only, so coverage is measured over those.
    const dirs = { men: data.filter(s => app.isListed(s, 'men')).map(s => storeView(s, 'men')), women: data.filter(s => app.isListed(s, 'women')).map(s => storeView(s, 'women')) };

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
        expect(xfOptions(list, 'shipsTo')).toEqual(['US', 'UK', 'EU', 'CA', 'AU', 'NO']);
        expect(app.xfValueLabel('shipsTo', 'NO')).toBe('Norway');
        expect(app.xfValueLabel('shipsTo', 'UK')).toBe('UK');
        expect(xfOptions(list, 'priceBand')).toEqual([]);
    });

    it('has coverage after Batch 4 over the 50% that shows a filter, in both directories', () => {
        const count = (dir, k) => Math.round(app.filterCoverage(dirs[dir], k) * dirs[dir].length);
        expect({ men: ['category', 'priceBand', 'shipsTo'].map(k => count('men', k)), women: ['category', 'priceBand', 'shipsTo'].map(k => count('women', k)) })
            .toEqual({ men: [50, 47, 45], women: [42, 41, 39] });
        expect(dirs.men.length).toBe(53);
        expect(dirs.women.length).toBe(46);
        ['men', 'women'].forEach(d => ['category', 'priceBand', 'shipsTo'].forEach(k => {
            expect(app.filterCoverage(dirs[d], k), d + ' ' + k).toBeGreaterThanOrEqual(app.FILTER_COVERAGE_MIN);
        }));
    });

    it('offers the men\'s directory only values some store has', () => {
        expect(xfOptions(dirs.men, 'priceBand')).toEqual(['budget', 'mid', 'premium', 'luxury']);
        expect(xfOptions(dirs.men, 'shipsTo')).toEqual(['US', 'UK', 'EU', 'CA', 'AU']);
        expect(xfOptions(dirs.men, 'category')).not.toContain('dresses');
        expect(xfOptions(dirs.men, 'category')).not.toContain('skirts');
        expect(xfOptions(dirs.women, 'priceBand')).toEqual(['budget', 'mid', 'premium']);
        expect(xfOptions(dirs.women, 'shipsTo')).toEqual(['US', 'UK', 'EU', 'CA', 'AU']);
    });
});

describe('entered data', () => {
    const data = JSON.parse(readFileSync('data/stores.json', 'utf8'));
    const entries = data.flatMap(s => ['men', 'women'].filter(d => s[d]).map(d => ({ name: s.name, dir: d, key: s.name + ' ' + d, e: s[d] })));
    const BATCH_1 = [
        'ASOS women', 'Athleta women', 'Banana Republic women', 'Gap men', 'Gap women', 'Old Navy men', 'Old Navy women',
        'Levi\'s men', 'Levi\'s women', 'Nike men', 'REI men', 'REI women', 'L.L.Bean men', 'L.L.Bean women',
        'JCPenney men', 'JCPenney women', 'Dorothy Perkins women', 'Next women', 'Zalando women',
        'Pretty Little Thing women', 'Yours Clothing women',
    ].sort();
    const BATCH_2 = [
        'Abercrombie & Fitch men', 'Abercrombie & Fitch women', 'American Eagle men', 'American Eagle women',
        'Ann Taylor women', 'Anthropologie women', 'Ariat men', 'Ariat women', 'Ashley Stewart women', 'Bonobos men',
        'Buckle women', 'Carhartt men', 'Columbia men', 'Cutter & Buck men', 'Duluth Trading Co. men', 'DXL men',
        'Eddie Bauer men', 'Express men', 'Faherty men', 'Fresh Clean Threads men', 'Good American women',
        'Hollister men', 'Johnnie-O men',
    ];
    // Retailers that blocked research. Nothing is entered for them beyond what was confirmed.
    const BATCH_3 = [
        'J. Crew women', 'Kingsize men', 'Kohl\'s men', 'Lands\' End men', 'Loft women', 'Lululemon men', 'Lululemon women',
        'Madewell women', 'Marine Layer men', 'Mizzen+Main men', 'Perry Ellis men', 'Puma men', 'Ralph Lauren men', 'Target men',
        'Todd Shelton men', 'Tommy Bahama men', 'Torrid women', 'True Classic men', 'Under Armour men', 'UNTUCKit men', 'Wrangler men',
    ];
    const BLOCKED_3 = ['Lands\' End men', 'Loft women', 'Puma men', 'Torrid women'];
    const BLOCKED = ['Ann Taylor women', 'Anthropologie women', 'Carhartt men'].concat(BLOCKED_3);
    // Batch 4: [region, priceBand, shipsTo, heightRange, dressSizeRange, shoeSizeRange, status, categoriesDetailed].
    const BATCH_4 = {
        "2Tall men": ["UK", "mid", ["UK"], "6'4\" - 7'4\"", null, "UK 12, 12.5, 13, 13.5, 14, 14.5, 15, 16", "active", ["jeans", "trousers", "tops", "jackets-coats", "activewear", "swimwear", "loungewear", "shoes", "suits-workwear", "shorts", "knitwear"]],
        "Above The Crowd women": ["Unknown", "Unknown", ["Unknown"], null, null, null, "suspended", null],
        "Adidas men": ["US", "mid", ["Unknown"], "6'0\" and taller (collection guidance). Over 6'2\" (Tall size charts)", null, null, "active", ["tops", "trousers", "jackets-coats", "activewear"]],
        "Alloy women": ["US", "mid", ["US", "CA", "UK", "EU", "AU"], null, "US 2, 4, 6, 8, 10, 12, 14, 16, 18, 20 (dresses size chart)", null, "active", ["jeans", "trousers", "dresses", "tops", "jackets-coats", "activewear", "loungewear", "shorts", "suits-workwear"]],
        "ALTA women": ["US", "mid", ["Unknown"], null, null, null, "active", ["jeans", "trousers", "dresses", "tops", "jackets-coats", "activewear", "loungewear"]],
        "Amalli Talli women": ["US", "mid", ["US"], null, null, null, "active", ["jeans", "trousers", "dresses", "tops", "jackets-coats", "loungewear", "shorts", "skirts", "knitwear", "suits-workwear"]],
        "American Tall men": ["US", "mid", ["US", "CA", "UK", "EU", "AU"], "6' - 7'1\"", null, "13, 14, 15, 16", "active", ["jeans", "trousers", "tops", "jackets-coats", "activewear", "swimwear", "loungewear", "shoes", "suits-workwear", "shorts", "knitwear", "underwear"]],
        "American Tall women": ["US", "mid", ["US", "CA", "UK", "EU", "AU"], "5'9\" - 6'6\"", null, "10, 11, 12, 13", "active", ["jeans", "trousers", "dresses", "tops", "jackets-coats", "activewear", "swimwear", "loungewear", "shoes", "suits-workwear", "shorts", "skirts", "knitwear"]],
        "Asket men": ["US", "mid", ["Unknown"], null, null, null, "active", ["tops"]],
        "Bobby Love men": ["US", "budget", ["US", "CA"], "6'4\" & over", null, null, "active", ["tops", "trousers", "activewear", "shorts"]],
        "DiMiLOC women": ["Unknown", "Unknown", ["Unknown"], null, null, null, "suspended", null],
        "Doubs Clothing men": ["Unknown", "Unknown", ["Unknown"], null, null, null, "suspended", null],
        "Dri Duck men": ["US", "premium", ["US"], null, null, null, "active", ["tops", "jackets-coats", "suits-workwear"]],
        "eShakti women": ["Unknown", "Unknown", ["Unknown"], null, null, null, "suspended", null],
        "Filson men": ["US", "premium", ["US", "CA"], null, null, null, "active", ["tops", "jackets-coats"]],
        "Girav men": ["EU", "mid", ["EU", "US", "CA", "AU"], "1.85m (6 ft) / 1.90m (6.2 ft) or taller (Long Fit), 2.00m (6.6 ft) and over (Extra Long Fit)", null, null, "active", ["jeans", "trousers", "tops", "jackets-coats", "knitwear", "underwear"]],
        "HaveItTall men": ["US", "budget", ["US"], null, null, null, "active", ["tops", "activewear"]],
        "Hollister women": ["US", "mid", ["Unknown"], null, null, null, "active", ["jeans"]],
        "Huckberry men": ["US", "Unknown", ["US", "CA", "UK", "EU", "AU"], null, null, null, "active", ["trousers", "jackets-coats", "suits-workwear"]],
        // Entered from the production audit, not Batch 4 research.
        "Banana Republic men": ["US", "premium", ["US"], null, null, null, "active", ["tops", "knitwear", "jackets-coats"]],
        "J.Hilburn men": ["US", "premium", ["US"], null, null, null, "active", ["tops", "trousers", "jackets-coats", "suits-workwear"]],
        "Just Tall men": ["UK", "budget", ["UK", "US", "CA"], "6'2\"+", null, null, "active", ["tops"]],
        "Leggzz women": ["US", "mid", ["Unknown"], null, null, null, "active", ["trousers", "tops"]],
        "Long Legs London women": ["UK", "mid", ["UK", "US", "CA", "EU", "AU"], "5’8 and above", null, null, "active", ["jeans", "trousers", "tops", "activewear", "loungewear", "skirts"]],
        "Long Tall Sally women": ["UK", "mid", ["UK", "US", "CA", "EU", "AU"], "5'8\" and over", "UK 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28 (general clothing size chart)", "UK 4E, 4EEE, 5E, 5EEE, 6E, 6EEE, 7, 7E, 7EEE, 8, 8E, 8EEE, 9, 9E, 9EEE, 10, 10E, 10EEE, 11, 12, 13", "active", ["jeans", "trousers", "dresses", "tops", "jackets-coats", "activewear", "swimwear", "loungewear", "shoes", "suits-workwear", "shorts", "skirts", "knitwear"]],
        "Marcella NYC women": ["US", "premium", ["US", "CA", "AU"], null, null, null, "active", ["jeans", "trousers", "dresses", "tops", "jackets-coats", "skirts", "knitwear"]],
        "MediumTall men": ["NO", "mid", ["Unknown"], null, null, null, "active", ["trousers", "tops", "jackets-coats", "activewear", "knitwear", "underwear"]],
        "Miss G & Me women": ["AU", "mid", ["AU", "US", "CA", "UK", "EU"], "5'9\" - 6'4\" (homepage); 5'10\" and above (FAQ)", null, null, "active", ["trousers", "tops", "jackets-coats", "activewear", "knitwear", "suits-workwear"]],
        "Navas men": ["Unknown", "Unknown", ["Unknown"], null, null, null, "suspended", null],
        "NYDJ women": ["US", "premium", ["US"], null, null, null, "active", ["jeans"]],
        "Simply Tall women": ["US", "premium", ["US", "UK"], null, null, null, "active", ["jeans", "trousers", "dresses", "tops", "jackets-coats", "activewear", "skirts", "knitwear"]],
        "TA3 women": ["US", "premium", ["US", "CA", "UK", "AU"], "5'9\" or taller (Extra Long swimwear recommendation)", null, null, "active", ["swimwear"]],
        "Tall Moi women": ["US", "Unknown", ["US"], null, null, null, "active", ["jeans", "trousers", "dresses", "tops", "skirts", "knitwear"]],
        "Tall Size women": ["US", "premium", ["US", "CA"], null, null, "US 10, 11, 11.5, 12, 12.5, 13, 13.5, 14, 15", "active", ["jeans", "trousers", "dresses", "tops", "swimwear", "loungewear", "shoes"]],
        "Tallora Denim women": ["CA", "mid", ["CA", "US", "UK", "EU", "AU"], "5'8\" and above (jeans)", null, null, "active", ["jeans", "tops"]],
        "TallSlim Tees men": ["US", "mid", ["US", "CA"], "6'2\"+ (general), 6’0″ to 7'0\" (short-sleeve size chart)", null, null, "active", ["jeans", "trousers", "tops", "jackets-coats", "activewear", "shorts", "knitwear"]],
        "Taylor Tall women": ["US", "Unknown", ["Unknown"], null, null, null, "suspended", null],
        "The Sixes women": ["US", "premium", ["US"], null, null, null, "active", ["trousers"]],
        "TTYA LAB women": ["UK", "mid", ["Unknown"], null, null, "UK 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13", "active", ["dresses", "tops", "trousers", "jackets-coats", "skirts", "shoes"]],
        "YEMZI women": ["UK", "mid", ["UK"], "5'9+", null, null, "active", ["trousers", "dresses", "tops", "jackets-coats", "activewear", "swimwear", "shorts", "skirts"]]
    };
    const PRE4 = new Set(BATCH_1.concat(BATCH_2, BATCH_3));
    const RESEARCHED = [...PRE4].concat(Object.keys(BATCH_4)).sort();
    const having = (field) => entries.filter(x => field in x.e).map(x => x.key).sort();
    // The pinned values below are for Batches 1 to 3. Batch 4 is pinned as one table.
    const valueOf = (field) => Object.fromEntries(entries.filter(x => PRE4.has(x.key) && x.e[field] != null && field in x.e).map(x => [x.key, x.e[field]]));
    const entry = (key) => entries.find(x => x.key === key).e;

    it('covers 21 Batch 1 and 23 Batch 2 entries', () => {
        expect(BATCH_1.length).toBe(21);
        expect(BATCH_2.length).toBe(23);
        expect(BATCH_3.length).toBe(21);
        expect(PRE4.size).toBe(65);
        expect(Object.keys(BATCH_4).length).toBe(40);
        expect(new Set(RESEARCHED).size).toBe(105);
    });

    it('records price, shipping, returns, height and shoe size for the researched entries only', () => {
        ['priceBand', 'shipsTo', 'returnsNote', 'heightRange', 'shoeSizeRange'].forEach(f => {
            expect(having(f), f).toEqual(RESEARCHED);
        });
        expect(having('dressSizeRange')).toEqual(RESEARCHED.filter(k => k.endsWith(' women')));
        expect(having('categoriesDetailed')).toEqual(RESEARCHED.filter(k => !BLOCKED.includes(k) && (PRE4.has(k) || BATCH_4[k][7])));
        expect(entries.map(x => x.key).filter(k => !RESEARCHED.includes(k))).toEqual([]);
    });

    it('holds the Batch 4 values as entered', () => {
        Object.keys(BATCH_4).forEach(k => {
            const e = entry(k);
            expect([e.region, e.priceBand, e.shipsTo, e.heightRange, k.endsWith(' women') ? e.dressSizeRange : null, e.shoeSizeRange, e.status || 'active', e.categoriesDetailed || null], k)
                .toEqual(BATCH_4[k]);
        });
    });

    it('suspends six entries and keeps every field on them Unknown', () => {
        const suspended = entries.filter(x => x.e.status === 'suspended').map(x => x.key).sort();
        expect(suspended).toEqual(['Above The Crowd women', 'DiMiLOC women', 'Doubs Clothing men', 'Navas men', 'Taylor Tall women', 'eShakti women']);
        suspended.forEach(k => {
            const e = entry(k);
            expect([e.priceBand, e.shipsTo, e.returnsNote, e.heightRange, e.shoeSizeRange, e.categoriesDetailed], k).toEqual(['Unknown', ['Unknown'], null, null, null, undefined]);
        });
        expect(entries.filter(x => 'status' in x.e && x.e.status !== 'suspended')).toEqual([]);
    });

    it('applies the Batch 4 decisions', () => {
        ['Long Tall Sally women', 'Just Tall men', 'Long Legs London women'].forEach(k => expect(entry(k).region, k).toBe('UK'));
        expect(entry('MediumTall men').region).toBe('NO');
        expect(entries.filter(x => x.e.region === 'Global')).toEqual([]);
        expect(entry('Tall Moi women').note).toContain('Closeout in progress: all sales are final.');
        expect(entry('Tall Moi women').status).toBeUndefined();
        expect(entry('Alloy women').dressSizeRange).toBe('US 2, 4, 6, 8, 10, 12, 14, 16, 18, 20 (dresses size chart)');
        expect(entry('Long Tall Sally women').dressSizeRange).toBe('UK 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28 (general clothing size chart)');
        expect(Object.keys(BATCH_4).filter(k => BATCH_4[k][5]).sort())
            .toEqual(['2Tall men', 'American Tall men', 'American Tall women', 'Long Tall Sally women', 'TTYA LAB women', 'Tall Size women']);
        expect(Object.keys(BATCH_4).filter(k => BATCH_4[k][3]).length).toBe(14); // Tallora Denim women gained a height in Verification Batch 1
        const band = (b) => Object.keys(BATCH_4).filter(k => BATCH_4[k][1] === b).length;
        expect([band('budget'), band('mid'), band('premium'), band('luxury'), band('Unknown')]).toEqual([3, 19, 10, 0, 8]); // premium includes Banana Republic men, from the audit
    });

    it('keeps Unknown explicit where research found nothing', () => {
        ['Anthropologie women', 'Carhartt men'].concat(BLOCKED_3).forEach(k => {
            const e = entry(k);
            expect([e.region, e.priceBand, e.shipsTo, e.returnsNote, e.heightRange, e.shoeSizeRange], k)
                .toEqual(['Unknown', 'Unknown', ['Unknown'], null, null, null]);
        });
        const ann = entry('Ann Taylor women');
        expect([ann.region, ann.priceBand, ann.shipsTo, ann.returnsNote, ann.heightRange, ann.dressSizeRange, ann.shoeSizeRange])
            .toEqual(['US', 'Unknown', ['US'], null, null, null, null]);
        const dxl = entry('DXL men');
        expect([dxl.priceBand, dxl.shoeSizeRange, dxl.shipsTo]).toEqual(['Unknown', null, ['US']]);
        expect(entry('Columbia men').shipsTo).toEqual(['Unknown']);
        expect(entry('Kohl\'s men').shipsTo).toEqual(['Unknown']);
        expect(entry('Target men').priceBand).toBe('Unknown');
        expect(entry('Ashley Stewart women').dressSizeRange).toBeNull();
    });

    it('shows nothing on the card for an Unknown value', () => {
        ['Anthropologie women', 'Carhartt men', 'Ann Taylor women', 'DXL men', 'Columbia men', 'Target men', 'Kohl\'s men'].concat(BLOCKED_3).forEach(k => {
            const [name, dir] = [k.slice(0, k.lastIndexOf(' ')), k.slice(k.lastIndexOf(' ') + 1)];
            const view = app.storeView(data.find(s => s.name === name), dir);
            app.cardRows(view).forEach(r => expect(r.value, k + ' ' + r.label).not.toMatch(/Unknown|null/));
        });
    });

    it('sets a region on the researched entries and the two Global storefronts', () => {
        const region = Object.fromEntries(entries.filter(x => PRE4.has(x.key) && 'region' in x.e).map(x => [x.key, x.e.region]));
        expect(Object.keys(region).sort()).toEqual([...PRE4].sort());
        expect(having('region')).toEqual(RESEARCHED);
        const of = (code) => Object.keys(region).filter(k => region[k] === code).sort();
        expect(of('UK')).toEqual(['Dorothy Perkins women', 'Next women', 'Zalando women']);
        expect(of('Global')).toEqual([]);
        expect(of('Unknown')).toEqual(['Anthropologie women', 'Carhartt men'].concat(BLOCKED_3).sort());
        expect(of('US').length).toBe(18 + 21 + 17);
        BATCH_3.filter(k => !BLOCKED_3.includes(k)).forEach(k => expect(region[k], k).toBe('US'));
        BATCH_2.filter(k => !['Anthropologie women', 'Carhartt men'].includes(k)).forEach(k => expect(region[k], k).toBe('US'));
    });

    it('uses the approved price bands', () => {
        const price = valueOf('priceBand');
        const of = (band) => Object.keys(price).filter(k => price[k] === band).sort();
        expect(of('budget')).toEqual(['Dorothy Perkins women', 'Fresh Clean Threads men', 'JCPenney men', 'JCPenney women', 'Old Navy men', 'Old Navy women', 'True Classic men']);
        expect(of('premium')).toEqual([
            'Athleta women', 'Banana Republic women', 'Bonobos men', 'Faherty men', 'Good American women', 'Johnnie-O men',
            'J. Crew women', 'Lululemon men', 'Lululemon women', 'Madewell women', 'Marine Layer men', 'Mizzen+Main men',
            'Ralph Lauren men', 'Tommy Bahama men', 'UNTUCKit men',
        ].sort());
        expect(of('luxury')).toEqual(['Todd Shelton men']);
        expect(of('Unknown')).toEqual(['Ann Taylor women', 'Anthropologie women', 'Carhartt men', 'DXL men', 'Target men'].concat(BLOCKED_3).sort());
        expect(price['Pretty Little Thing women']).toBe('mid');
        expect(price['REI women']).toBe('mid');
        expect(price['REI men']).toBe('mid');
        expect(of('mid').length).toBe(14 + 14 + 5);
        ['Kingsize men', 'Kohl\'s men', 'Perry Ellis men', 'Under Armour men', 'Wrangler men'].forEach(k => expect(price[k], k).toBe('mid'));
    });

    it('lists only confirmed shipping destinations', () => {
        const ships = valueOf('shipsTo');
        expect(ships['Pretty Little Thing women']).toEqual(['US', 'CA']);
        expect(ships['Yours Clothing women']).toEqual(['US', 'CA', 'AU', 'EU']);
        ['Dorothy Perkins women', 'Next women', 'Zalando women'].forEach(k => expect(ships[k], k).toEqual(['UK']));
        ['Abercrombie & Fitch men', 'Abercrombie & Fitch women', 'Ashley Stewart women', 'Hollister men'].forEach(k => expect(ships[k], k).toEqual(['US', 'CA']));
        expect(ships['Bonobos men']).toEqual(['US', 'CA', 'AU']);
        expect(ships['Faherty men']).toEqual(['US', 'CA', 'UK', 'EU']);
        ['Fresh Clean Threads men', 'Johnnie-O men', 'Ann Taylor women', 'DXL men', 'Good American women'].forEach(k => expect(ships[k], k).toEqual(['US']));
        const unknown = Object.keys(ships).filter(k => JSON.stringify(ships[k]) === '["Unknown"]').sort();
        expect(unknown).toEqual(['Anthropologie women', 'Carhartt men', 'Columbia men', 'Kohl\'s men'].concat(BLOCKED_3).sort());
        expect(ships['Tommy Bahama men']).toEqual(['US', 'CA']);
        expect(Object.keys(ships).filter(k => JSON.stringify(ships[k]) === '["US"]').length).toBe(16 + 14 + 15);
    });

    it('gives a height range only where the retailer publishes one, in its wording and with its scope', () => {
        expect(valueOf('heightRange')).toEqual({
            'ASOS women': '5’9”/1.75m or over',
            'Gap men': '6’ and taller',
            'Gap women': '5’10” and taller',
            'Old Navy women': '5’9” and taller',
            'Nike men': '6’ – 6’5”/183-196cm (Tall tops)',
            'Next women': '5\' 10" and over',
            'Abercrombie & Fitch men': 'over 6’1” or with a longer torso (Tall tops)',
            'Cutter & Buck men': '6\'4" and taller (Tall bottoms)',
            'Fresh Clean Threads men': '6\'1" to 6\'5" (design range)',
            'J. Crew women': '5\'9" and taller (Tall jeans)',
            'Mizzen+Main men': 'over 6’2” (Tall shirts)',
            'Todd Shelton men': '6’4” and above (Tall jeans and T-shirts), over 6\'4" (Tall shirts)',
        });
    });

    it('gives dress sizes for ASOS and Next only, and shoe sizes for Yours Clothing only', () => {
        expect(valueOf('dressSizeRange')).toEqual({ 'ASOS women': 'UK 4, 6, 8, 10, 12, 14, 16, 18', 'Next women': '6 - 20' });
        expect(valueOf('shoeSizeRange')).toEqual({ 'Yours Clothing women': '8, 9, 10, 11, 12, 13, 14, 15' });
    });

    it('enters jeans for the length-filter stores', () => {
        ['American Eagle men', 'American Eagle women', 'Express men', 'Abercrombie & Fitch women', 'Ariat men', 'Ariat women', 'Buckle women', 'Good American women']
            .forEach(k => expect(entry(k).categoriesDetailed, k).toEqual(['jeans']));
        ['American Eagle men', 'American Eagle women', 'Express men'].forEach(k => expect(entry(k).collectionUrl, k).toBeNull());
    });

    it('records the Kingsize finished and unfinished inseams, and the Tommy Bahama Quebec exclusion', () => {
        const king = entry('Kingsize men');
        expect(king.inseamMax).toBe(38);
        expect(king.note).toContain('38″ finished inseam');
        expect(king.note).toContain('40″ unfinished inseam');
        expect(entry('Tommy Bahama men').note).toContain('Ships to Canada except Quebec');
    });

    it('leaves held collection links alone', () => {
        expect(entry('Perry Ellis men').collectionUrl).toBeNull();
        expect(entry('J. Crew women').collectionUrl).toBeNull();
    });

    it('holds Ralph Lauren to tops until its bottoms are decided, and lists Wrangler for tops and bottoms', () => {
        expect(entry('Ralph Lauren men').categories).toEqual(['tops']);
        expect(entry('Ralph Lauren men').categoriesDetailed).toEqual(['tops', 'jackets-coats', 'knitwear', 'suits-workwear']);
        expect(entry('Wrangler men').categories).toEqual(['tops', 'bottoms']);
    });

    it('enters no em dash in any Batch 2, 3 or 4 text', () => {
        BATCH_2.concat(BATCH_3, Object.keys(BATCH_4)).forEach(k => expect(JSON.stringify(entry(k)).includes('\u2014') || JSON.stringify(entry(k)).includes('—'), k).toBe(false));
    });

    it('keeps the four approved secondary links', () => {
        expect(entries.flatMap(x => (x.e.secondaryLinks || []).map(l => x.key + ' ' + l.url))).toEqual([
            'Abercrombie & Fitch men https://www.abercrombie.com/shop/us/mens-tall-tops-tops',
            'Todd Shelton men https://toddshelton.com/shirts/tall-men',
            'Todd Shelton men https://toddshelton.com/t-shirts/tall-men',
            'UNTUCKit men https://www.untuckit.com/collections/tall-slim-fit',
        ]);
    });

    it('lists Todd Shelton men for tops and bottoms', () => {
        expect(data.find(s => s.name === 'Todd Shelton').men.categories).toEqual(['tops', 'bottoms']);
    });
});

describe('Verification Batch 1', () => {
    const BATCH = ['Adidas men', 'Amalli Talli women', 'American Tall men', 'American Tall women', 'Bobby Love men', 'Girav men', 'HaveItTall men',
        'Long Legs London women', 'Long Tall Sally women', 'Marcella NYC women', 'Miss G & Me women', 'Tallora Denim women', 'TallSlim Tees men', 'YEMZI women'];
    const all = JSON.parse(readFileSync('data/stores.json', 'utf8'));
    const get = (key) => { const i = key.lastIndexOf(' '); return all.find(s => s.name === key.slice(0, i))[key.slice(i + 1)]; };
    const active = all.flatMap(s => ['men', 'women'].filter(d => s[d] && s[d].status !== 'suspended').map(d => s[d]));

    it('marks the fourteen entries verified on 2 January 2027, each with a source', () => {
        BATCH.forEach(k => {
            const v = get(k).verification;
            expect([v.status, v.lastVerified], k).toEqual(['verified', '2027-01-02']);
            expect(v.sourceUrl, k).toMatch(/^https:\/\//);
        });
        expect(get('American Tall men').verification.sourceUrl).toBe('https://americantall.com/pages/frequently-asked-questions');
    });

    it('leaves 20 verified, none needing review and 79 unverified among 99 active entries', () => {
        const n = (s) => active.filter(e => e.verification.status === s).length;
        expect([all.length, active.length, n('verified'), n('needs review'), n('unverified')]).toEqual([92, 99, 20, 0, 79]);
    });

    it('holds the corrected values', () => {
        const g = get('Girav men');
        expect([g.classification, g.inseamMin, g.inseamMax, g.inseams, g.namedLengths]).toEqual(['Runs Long', 32, 38, [32, 34, 36, 38], ['Standard Long', 'Long', 'Extra Long', 'XX-Long']]);
        const h = get('HaveItTall men');
        expect([h.categories, h.inseamMax, h.waist, h.returnsNote]).toEqual([['tops'], null, null, '90-day returns. Final sale items excluded.']);
        expect(get('Bobby Love men').inseams).toEqual([34, 36, 38]);
        expect(get('American Tall men').inseams).toEqual([34, 36, 38, 40]);
        expect(get('TallSlim Tees men').inseams).toEqual([36, 38, 40]);
        expect(get('YEMZI women').shipsTo).toEqual(['UK']);
        expect(get('Adidas men').shipsTo).toEqual(['Unknown']);
        expect(all.find(s => s.name === 'Long Tall Sally').url).toBe('https://www.longtallsally.com/');
    });
});
