import { describe, it, expect } from 'vitest';
import * as appNs from '../assets/app.js';

const app = appNs.default || appNs;
const {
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
    searchAllStores,
    buildDirectories,
    passesFilters,
    isNamedOnly,
    AF,
} = app;

describe('escapeHtml', () => {
    it('escapes all five HTML-sensitive characters', () => {
        expect(escapeHtml('<a href="x">&\'')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&#39;');
    });

    it('coerces null/undefined to an empty string', () => {
        expect(escapeHtml(null)).toBe('');
        expect(escapeHtml(undefined)).toBe('');
    });

    it('coerces non-string values', () => {
        expect(escapeHtml(42)).toBe('42');
    });
});

describe('safeUrl', () => {
    it('passes through http(s) URLs', () => {
        expect(safeUrl('https://example.com/path')).toContain('https://example.com/path');
        expect(safeUrl('http://example.com/p')).toContain('http://example.com/p');
    });

    it('rejects javascript: and data: URLs (XSS surface)', () => {
        expect(safeUrl('javascript:alert(1)')).toBe('');
        expect(safeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    });

    it('returns empty string for malformed or empty input', () => {
        expect(safeUrl('not a url')).toBe('');
        expect(safeUrl('')).toBe('');
        expect(safeUrl(null)).toBe('');
    });
});

describe('normalizeTab', () => {
    it('passes through known tabs', () => {
        expect(normalizeTab('men')).toBe('men');
        expect(normalizeTab('women')).toBe('women');
        expect(normalizeTab('home')).toBe('home');
    });

    it('falls back to home for anything else', () => {
        expect(normalizeTab('bogus')).toBe('home');
        expect(normalizeTab('')).toBe('home');
        expect(normalizeTab(undefined)).toBe('home');
    });
});

describe('nameSort', () => {
    it('sorts by name without mutating the input', () => {
        const input = [{ name: 'Cherry' }, { name: 'Apple' }, { name: 'Banana' }];
        const sorted = nameSort(input);
        expect(sorted.map(s => s.name)).toEqual(['Apple', 'Banana', 'Cherry']);
        expect(input.map(s => s.name)).toEqual(['Cherry', 'Apple', 'Banana']);
    });
});

describe('sortFlatInseamMen', () => {
    it('sorts by longest inseam descending with null last', () => {
        const input = [
            { name: 'A', inseamMax: 34 },
            { name: 'B', inseamMax: 40 },
            { name: 'C', inseamMax: null },
        ];
        expect(sortFlatInseamMen(input).map(s => s.name)).toEqual(['B', 'A', 'C']);
    });

    it('breaks inseam ties by name', () => {
        const input = [
            { name: 'Zed', inseamMax: 40 },
            { name: 'Abe', inseamMax: 40 },
        ];
        expect(sortFlatInseamMen(input).map(s => s.name)).toEqual(['Abe', 'Zed']);
    });
});

const record = {
    name: 'Test Tall Co',
    domain: 'testtall.com',
    directory: 'both',
    url: 'https://www.testtall.com',
    affiliateUrl: null,
    men: {
        classification: 'Tall-Only', categories: ['tops', 'bottoms'],
        inseamMin: null, inseamMax: 40, inseams: [],
        waist: '30–40″', tops: 'Tall M–3XL', bottoms: null, womensSizes: null,
        namedLengths: [], note: null, collectionUrl: null,
        url: 'https://www.testtall.com/men',
        verification: { status: 'unverified', sourceUrl: null, lastVerified: null },
    },
    women: {
        classification: 'Runs Long', categories: ['bottoms'],
        inseamMin: null, inseamMax: null, inseams: [],
        waist: null, tops: null, bottoms: null, womensSizes: '0–20',
        namedLengths: ['Long', 'X-Long'], note: 'Bottoms only', collectionUrl: null,
        verification: { status: 'unverified', sourceUrl: null, lastVerified: null },
    },
};

describe('storeView', () => {
    it('flattens the directory section onto the shared record', () => {
        const man = storeView(record, 'men');
        expect(man.name).toBe('Test Tall Co');
        expect(man.dir).toBe('men');
        expect(man.inBoth).toBe(true);
        expect(man.tallSpecific).toBe(true);
        expect(man.hasTops).toBe(true);
        expect(man.inseamMax).toBe(40);
    });

    it('keeps each directory\'s own classification, categories and note', () => {
        const woman = storeView(record, 'women');
        expect(woman.classification).toBe('Runs Long');
        expect(woman.tallSpecific).toBe(false);
        expect(woman.hasTops).toBe(false);
        expect(woman.note).toBe('Bottoms only');
    });

    it('uses a directory link when one is set, otherwise the shared one', () => {
        expect(storeView(record, 'men').url).toBe('https://www.testtall.com/men');
        expect(storeView(record, 'women').url).toBe('https://www.testtall.com');
    });
});

describe('formatInseam', () => {
    it('shows a single longest inseam as an upper limit', () => {
        expect(formatInseam({ inseamMin: null, inseamMax: 40, inseams: [] })).toBe('Up to 40″');
    });

    it('shows a range when both ends are on file', () => {
        expect(formatInseam({ inseamMin: 34, inseamMax: 42, inseams: [] })).toBe('34–42″');
    });

    it('lists specific inseams when they are known', () => {
        expect(formatInseam({ inseamMin: 34, inseamMax: 38, inseams: [34, 36, 38] })).toBe('34, 36, 38″');
    });

    it('is empty when no inseam is on file', () => {
        expect(formatInseam({ inseamMin: null, inseamMax: null, inseams: [] })).toBe('');
    });
});

describe('sizingRows', () => {
    it('returns only the rows a store has, in display order', () => {
        expect(sizingRows(storeView(record, 'men'))).toEqual([
            { label: 'Inseam', value: 'Up to 40″' },
            { label: 'Waist', value: '30–40″' },
            { label: 'Tops', value: 'Tall M–3XL' },
        ]);
    });

    it('shows named lengths instead of an inch inseam', () => {
        expect(sizingRows(storeView(record, 'women'))).toEqual([
            { label: 'Lengths', value: 'Long, X-Long' },
            { label: "Women's sizes", value: '0–20' },
        ]);
    });
});

describe('matchesSearch', () => {
    const man = storeView(record, 'men');

    it('matches everything for an empty query', () => {
        expect(matchesSearch(man, '')).toBe(true);
    });

    it('matches across name and sizing fields', () => {
        expect(matchesSearch(man, 'test')).toBe(true);
        expect(matchesSearch(man, '40')).toBe(true);
        expect(matchesSearch(man, 'zzz')).toBe(false);
    });

    it('requires every term to match (AND semantics)', () => {
        expect(matchesSearch(man, 'test tall')).toBe(true);
        expect(matchesSearch(man, 'test mainstream')).toBe(false);
    });

    it('searches named lengths and women\'s sizes', () => {
        const woman = storeView(record, 'women');
        expect(matchesSearch(woman, 'x-long')).toBe(true);
        expect(matchesSearch(woman, 'runs long')).toBe(true);
    });
});

describe('lastVerifiedLabel', () => {
    const verified = { status: 'verified', sourceUrl: 'https://www.testtall.com/size-guide', lastVerified: '2026-12-31' };

    it('shows the month and year for a verified store', () => {
        expect(lastVerifiedLabel({ verification: verified })).toBe('Last verified December 2026');
    });

    it('shows nothing without a source, a date, or verified status', () => {
        expect(lastVerifiedLabel({ verification: { ...verified, sourceUrl: null } })).toBe('');
        expect(lastVerifiedLabel({ verification: { ...verified, lastVerified: null } })).toBe('');
        expect(lastVerifiedLabel({ verification: { ...verified, status: 'needs review' } })).toBe('');
        expect(lastVerifiedLabel({})).toBe('');
    });
});

describe('shopUrl', () => {
    it('prefers the tall collection link', () => {
        expect(shopUrl({ url: 'https://x.com', collectionUrl: 'https://x.com/tall' })).toBe('https://x.com/tall');
    });

    it('falls back to the store site', () => {
        expect(shopUrl({ url: 'https://x.com', collectionUrl: null })).toBe('https://x.com');
    });
});

describe('searchAllStores', () => {
    it('returns a retailer in both directories once, with both labels', () => {
        buildDirectories([record]);
        const results = searchAllStores('test tall');
        expect(results).toHaveLength(1);
        expect(results[0].dirs).toEqual(['men', 'women']);
    });

    it('returns nothing for an empty query or no match', () => {
        buildDirectories([record]);
        expect(searchAllStores('')).toEqual([]);
        expect(searchAllStores('zzz')).toEqual([]);
    });
});

describe('passesFilters', () => {
    const man = storeView(record, 'men');
    const woman = storeView(record, 'women');
    const reset = () => Object.keys(AF).forEach(k => { AF[k] = false; });

    it('treats classification filters as alternatives', () => {
        reset();
        AF.tallSpecific = true;
        AF.runsLong = true;
        expect(passesFilters(man, '', [])).toBe(true);
        expect(passesFilters(woman, '', [])).toBe(true);
        AF.runsLong = false;
        expect(passesFilters(woman, '', [])).toBe(false);
        reset();
    });

    it('combines category filters with the rest', () => {
        reset();
        AF.runsLong = true;
        AF.hasTops = true;
        expect(passesFilters(woman, '', [])).toBe(false);
        expect(passesFilters(woman, '', [], 'hasTops')).toBe(true);
        reset();
    });
});

describe('isNamedOnly', () => {
    it('is true only for stores with named lengths and no inch inseam', () => {
        expect(isNamedOnly(storeView(record, 'women'))).toBe(true);
        expect(isNamedOnly(storeView(record, 'men'))).toBe(false);
    });
});

describe('inch marks in search', () => {
    const man = storeView(record, 'men');

    it('finds a size typed with a plain quote', () => {
        expect(matchesSearch(man, '40"')).toBe(true);
        expect(matchesSearch(man, '40″')).toBe(true);
        expect(matchesSearch(man, '41"')).toBe(false);
    });
});

describe('searchAllStores hits', () => {
    it('records which directory matched', () => {
        buildDirectories([record]);
        const [result] = searchAllStores('x-long');
        expect(result.hits.map(h => h.dir)).toEqual(['women']);
        expect(result.dirs).toEqual(['men', 'women']);
    });
});

describe('measurement searches', () => {
    const listed = storeView({ ...record, men: { ...record.men, inseamMin: 34, inseamMax: 38, inseams: [34, 36, 38] } }, 'men');

    it('finds each listed inseam with an inch mark', () => {
        expect(matchesSearch(listed, '36"')).toBe(true);
        expect(matchesSearch(listed, '34"')).toBe(true);
        expect(matchesSearch(listed, '35"')).toBe(false);
    });

    it('finds both ends of a range', () => {
        expect(matchesSearch(listed, '30"')).toBe(true);
        expect(matchesSearch(listed, '40"')).toBe(true);
    });

    it('matches sizing labels such as inseam and waist', () => {
        expect(matchesSearch(listed, '38 inseam')).toBe(true);
        expect(matchesSearch(listed, 'waist')).toBe(true);
        expect(matchesSearch(storeView(record, 'women'), 'inseam')).toBe(false);
    });
});
