import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import * as appNs from '../assets/app.js';

const app = appNs.default || appNs;
const { storeView, matchesSearch, passesFilters, readURLState, AF, BIG_TALL, CLASS_FILTERS, FILTER_LABELS } = app;

// "Big & Tall" means a range designed for larger and taller bodies, not
// exclusively tall. It is its own classification and is never Tall-Only.

const section = (classification) => ({
    classification, categories: ['tops', 'bottoms'],
    inseamMin: null, inseamMax: 36, inseams: [],
    waist: '36–50″', tops: 'Tall L–4XL', bottoms: null, womensSizes: null,
    namedLengths: [], note: null, collectionUrl: null,
    verification: { status: 'unverified', sourceUrl: null, lastVerified: null },
});
const store = (name, classification) => storeView({
    name, domain: name.toLowerCase().replace(/\W+/g, '') + '.com', directory: 'men',
    url: 'https://example.com', affiliateUrl: null, men: section(classification),
}, 'men');

const bigTall = store('Roomy Co', 'Big & Tall');
const others = ['Tall-Only', 'Tall Section', 'Runs Long', 'Made to Measure'].map((c, i) => store('Other ' + i, c));
const reset = () => Object.keys(AF).forEach(k => { AF[k] = false; });
const shown = (s) => passesFilters(s, '', []);

describe('Big & Tall classification', () => {
    it('is flagged on the store view and is not Tall-Only', () => {
        expect(BIG_TALL).toBe('Big & Tall');
        expect(bigTall.bigTall).toBe(true);
        expect(bigTall.tallSpecific).toBe(false);
        others.forEach(s => expect(s.bigTall).toBe(false));
    });

    it('is found by search however it is typed', () => {
        ['big & tall', 'big and tall', 'big-and-tall', 'big tall', 'Big & Tall'].forEach(q => {
            expect(matchesSearch(bigTall, q), q).toBe(true);
        });
        expect(matchesSearch(bigTall, 'tall-only')).toBe(false);
        expect(matchesSearch(bigTall, 'mainstream')).toBe(false);
        others.forEach(s => expect(matchesSearch(s, 'big and tall')).toBe(false));
    });
});

describe('Big & Tall filters', () => {
    it('shows every classification by default', () => {
        reset();
        expect(shown(bigTall)).toBe(true);
        others.forEach(s => expect(shown(s)).toBe(true));
    });

    it('"Big & Tall" shows only Big & Tall stores', () => {
        reset();
        AF.bigTall = true;
        expect(shown(bigTall)).toBe(true);
        others.forEach(s => expect(shown(s)).toBe(false));
        reset();
    });

    it('"Big & Tall" widens with the other classification filters', () => {
        reset();
        AF.bigTall = true;
        AF.tallSpecific = true;
        expect(shown(bigTall)).toBe(true);
        expect(shown(others[0])).toBe(true);
        expect(shown(others[1])).toBe(false);
        reset();
    });

    it('"Hide Big & Tall" removes only Big & Tall stores', () => {
        reset();
        AF.hideBigTall = true;
        expect(shown(bigTall)).toBe(false);
        others.forEach(s => expect(shown(s)).toBe(true));
        // Skipping the filter tells the empty state what loosening it would bring back.
        expect(passesFilters(bigTall, '', [], 'hideBigTall')).toBe(true);
        reset();
    });

    it('keeps the existing classification filters working', () => {
        reset();
        AF.runsLong = true;
        expect(others.filter(shown).map(s => s.classification)).toEqual(['Runs Long']);
        reset();
        AF.madeToMeasure = true;
        expect(others.filter(shown).map(s => s.classification)).toEqual(['Made to Measure']);
        reset();
        AF.tallSpecific = true;
        expect(others.filter(shown).map(s => s.classification)).toEqual(['Tall-Only']);
        expect(shown(bigTall)).toBe(false);
        reset();
    });

    it('has a label and a URL key for both filters', () => {
        expect(CLASS_FILTERS.bigTall).toBe('Big & Tall');
        expect(FILTER_LABELS.bigTall).toBe('Big & Tall');
        expect(FILTER_LABELS.hideBigTall).toBe('Hide Big & Tall');
        window.history.replaceState({}, '', '/?tab=men&ft=bigTall');
        expect(readURLState().ft).toEqual(['bigTall']);
        window.history.replaceState({}, '', '/?tab=men&ft=hideBigTall,hasTops');
        expect(readURLState().ft).toEqual(['hideBigTall', 'hasTops']);
        window.history.replaceState({}, '', '/');
    });

    it('has a button for each filter in the directory toolbar', () => {
        const page = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');
        expect(page.querySelector('#f-bigTall[data-filter="bigTall"]').textContent).toBe('Big & Tall');
        expect(page.querySelector('#f-hideBigTall[data-filter="hideBigTall"]').textContent).toBe('Hide Big & Tall');
        // Every filter the app knows about needs a button, or syncing the toolbar fails.
        Object.keys(AF).forEach(k => expect(page.getElementById('f-' + k), k).toBeTruthy());
    });
});

describe('Big & Tall in the store data and static directories', () => {
    const stores = JSON.parse(readFileSync('data/stores.json', 'utf8'));
    const KNOWN = ['Tall-Only', 'Tall Section', 'Big & Tall', 'Runs Long', 'Made to Measure'];

    it('uses only known classifications', () => {
        stores.forEach(s => ['men', 'women'].forEach(dir => {
            if (s[dir]) expect(KNOWN, s.name + ' ' + dir).toContain(s[dir].classification);
        }));
    });

    it.each(['men', 'women'])('%s static directory shows each store\'s classification', dir => {
        const page = new DOMParser().parseFromString(readFileSync(dir + '/index.html', 'utf8'), 'text/html');
        const listed = stores.filter(s => s[dir] && s[dir].status !== 'suspended');
        const rows = [...page.querySelectorAll('.store-card')];
        expect(rows.length).toBe(listed.length);
        rows.forEach((card, i) => {
            const label = card.querySelector('.badge-class').textContent.replace('★ ', '');
            expect(label, listed[i].name).toBe(listed[i][dir].classification);
        });
    });
});
