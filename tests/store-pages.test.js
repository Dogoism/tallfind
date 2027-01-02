import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import * as appNs from '../assets/app.js';

const app = appNs.default || appNs;
const { storeSlug, storeView } = app;

// One static page per store at /stores/<slug>/, built by tools/build_store_pages.py.

const stores = JSON.parse(readFileSync('data/stores.json', 'utf8'));
const slugOf = (s) => s.slug || storeSlug(s.name);
const read = (slug) => readFileSync('stores/' + slug + '/index.html', 'utf8');
const parse = (slug) => new DOMParser().parseFromString(read(slug), 'text/html');
const pages = stores.map(s => ({ store: s, slug: slugOf(s), html: read(slugOf(s)) }));
const docs = new Map();
const doc = (slug) => { if (!docs.has(slug)) docs.set(slug, parse(slug)); return docs.get(slug); };
const bySlug = Object.fromEntries(stores.map(s => [slugOf(s), s]));
const find = (name) => stores.find(s => s.name === name);

describe('slugs', () => {
    it.each([
        ['ASOS', 'asos'],
        ['Abercrombie & Fitch', 'abercrombie-and-fitch'],
        ['Miss G & Me', 'miss-g-and-me'],
        ["Levi's", 'levis'],
        ['Kohl’s', 'kohls'],
        ["Lands' End", 'lands-end'],
        ['L.L.Bean', 'llbean'],
        ['J. Crew', 'j-crew'],
        ['J.Hilburn', 'jhilburn'],
        ['Duluth Trading Co.', 'duluth-trading-co'],
        ['Mizzen+Main', 'mizzen-main'],
        ['Johnnie-O', 'johnnie-o'],
        ['2Tall', '2tall'],
        ['  Café  Élan  ', 'cafe-elan'],
        ['A / B -- C', 'a-b-c'],
    ])('%s becomes %s', (name, slug) => {
        expect(storeSlug(name)).toBe(slug);
    });

    it('are lower-case letters and digits joined by single hyphens', () => {
        pages.forEach(p => expect(p.slug, p.store.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/));
    });

    it('have no collisions', () => {
        expect(new Set(pages.map(p => p.slug)).size).toBe(stores.length);
    });

    it('match the folders the generator wrote, so the two slug rules agree', () => {
        expect(readdirSync('stores').sort()).toEqual(pages.map(p => p.slug).sort());
    });
});

describe('page set', () => {
    it('has one page per store: 94', () => {
        expect(stores.length).toBe(94);
        expect(readdirSync('stores').length).toBe(94);
        pages.forEach(p => expect(existsSync('stores/' + p.slug + '/index.html'), p.slug).toBe(true));
    });

    it('keeps the directory counts at 56 men\'s and 51 women\'s entries', () => {
        expect(stores.filter(s => s.men).length).toBe(56);
        expect(stores.filter(s => s.women).length).toBe(51);
    });

    it('has no em dashes anywhere', () => {
        pages.forEach(p => expect(p.html.includes('\u2014'), p.slug).toBe(false));
    });

    it('never marks a link sponsored', () => {
        pages.forEach(p => expect(/rel="[^"]*sponsored/.test(p.html), p.slug).toBe(false));
    });

    it('uses no retailer images', () => {
        pages.forEach(p => expect(doc(p.slug).querySelectorAll('main img').length, p.slug).toBe(0));
    });
});

describe('page content', () => {
    it('shows the store name as the only h1', () => {
        pages.forEach(p => {
            const h1 = doc(p.slug).querySelectorAll('h1');
            expect(h1.length, p.slug).toBe(1);
            expect(h1[0].textContent).toBe(p.store.name);
        });
    });

    it('has one section per directory the store is listed in', () => {
        pages.forEach(p => {
            const ids = [...doc(p.slug).querySelectorAll('section.store-entry')].map(s => s.id);
            expect(ids, p.slug).toEqual(['men', 'women'].filter(k => p.store[k]));
        });
    });

    it('shows men\'s and women\'s separately for a store in both, with a jump link to each', () => {
        const both = pages.filter(p => p.store.men && p.store.women);
        expect(both.length).toBe(13);
        both.forEach(p => {
            const d = doc(p.slug);
            expect([...d.querySelectorAll('.store-entry-title')].map(h => h.textContent), p.slug).toEqual(['Men’s listing', 'Women’s listing']);
            expect([...d.querySelectorAll('.store-jump a')].map(a => a.getAttribute('href'))).toEqual(['#men', '#women']);
        });
        const levis = doc('levis');
        expect(levis.querySelector('#men .badge-class').textContent).toBe('Big & Tall');
        expect(levis.querySelector('#women .badge-class').textContent).toBe('Tall Section');
    });

    it('has no jump links on a single-directory page', () => {
        expect(doc('next').querySelector('.store-jump')).toBeNull();
    });

    it('matches the directory card for badges, measurement, note, rows and verification state', () => {
        pages.forEach(p => ['men', 'women'].filter(k => p.store[k]).forEach(k => {
            const s = storeView(p.store, k);
            const sec = doc(p.slug).getElementById(k);
            const badge = sec.querySelector('.badge-class').textContent.replace('★ ', '');
            expect(badge, p.slug).toBe(s.classification);
            expect((sec.querySelector('.badge-region') || { textContent: 'Region: ' }).textContent).toBe('Region: ' + s.region);
            const m = app.cardMeasure(s);
            const shown = sec.querySelector('.card-measure');
            if (!m) expect(shown, p.slug).toBeNull();
            else if (m.empty) expect(shown.textContent).toBe('Inseam not verified yet');
            else expect(sec.querySelector('.card-measure-value').textContent).toBe(m.value);
            expect((sec.querySelector('.card-note') || { textContent: null }).textContent).toBe(s.note);
            expect([...sec.querySelectorAll('.sizing-row')].map(r => r.querySelector('dt').textContent + '|' + r.querySelector('dd').textContent))
                .toEqual(app.cardRows(s).map(r => r.label + '|' + r.value));
            expect(sec.querySelector('.card-verified').textContent.startsWith(app.verificationLabel(s)), p.slug).toBe(true);
        }));
    });

    it('defines the classification on the page', () => {
        const seen = new Set();
        pages.forEach(p => doc(p.slug).querySelectorAll('section.store-entry').forEach(sec => {
            const def = sec.querySelector('.store-def');
            expect(def.querySelector('strong').textContent).toBe(sec.querySelector('.badge-class').textContent.replace('★ ', '') + '.');
            expect(def.textContent.length).toBeGreaterThan(30);
            seen.add(def.textContent);
        }));
        expect(seen.size).toBe(5);
    });

    it('links the verification source when one is on file, and only then', () => {
        pages.forEach(p => ['men', 'women'].filter(k => p.store[k]).forEach(k => {
            const source = p.store[k].verification.sourceUrl;
            const a = doc(p.slug).querySelector('#' + k + ' .card-verified a');
            if (!source) { expect(a, p.slug).toBeNull(); return; }
            expect(a.getAttribute('href')).toBe(source);
            expect(a.getAttribute('rel')).toBe('noopener noreferrer');
        }));
        expect(doc('2tall').querySelector('.card-verified').textContent).toContain('Last verified December 2026. Source: ');
    });

    it('never prints Unknown, null or undefined', () => {
        pages.forEach(p => {
            const text = doc(p.slug).querySelector('main').textContent;
            expect(/\b(Unknown|null|undefined|None)\b/.test(text), p.slug).toBe(false);
        });
    });
});

describe('shop button', () => {
    const button = (name, k) => doc(slugOf(find(name))).querySelector('#' + k + ' .shop-btn');
    const label = (name, k) => button(name, k).childNodes[0].textContent;

    it.each([
        ['Gap', 'men', 'Shop tall collection'],
        ['Next', 'women', 'Shop tall collection'],
        ["Levi's", 'men', 'Shop Big & Tall'],
        ["Levi's", 'women', 'Shop tall jeans and pants'],
        ['Todd Shelton', 'men', 'Shop tall jeans'],
        ['NYDJ', 'women', 'Shop tall jeans'],
        ['DXL', 'men', 'Visit store'],
        ['Asket', 'men', 'Visit store'],
        ['The Sixes', 'women', 'Visit store'],
        ['eShakti', 'women', 'Explore made to measure'],
        ['J.Hilburn', 'men', 'Explore made to measure'],
    ])('%s %s says %s', (name, k, expected) => {
        expect(label(name, k)).toBe(expected);
    });

    it('uses only the six approved wordings', () => {
        const seen = new Set();
        pages.forEach(p => doc(p.slug).querySelectorAll('.shop-btn').forEach(a => seen.add(a.childNodes[0].textContent)));
        expect([...seen].sort()).toEqual(['Explore made to measure', 'Shop Big & Tall', 'Shop tall collection', 'Shop tall jeans', 'Shop tall jeans and pants', 'Visit store']);
    });

    it('says Visit store exactly when no collection link is on file, unless made to measure', () => {
        pages.forEach(p => ['men', 'women'].filter(k => p.store[k]).forEach(k => {
            const e = p.store[k];
            const text = doc(p.slug).querySelector('#' + k + ' .shop-btn').childNodes[0].textContent;
            if (e.classification === 'Made to Measure') expect(text).toBe('Explore made to measure');
            else expect(text === 'Visit store', p.slug + ' ' + k).toBe(!e.collectionUrl);
            if (e.classification === 'Big & Tall' && e.collectionUrl) expect(text).toBe('Shop Big & Tall');
            if (e.classification !== 'Big & Tall') expect(text).not.toBe('Shop Big & Tall');
        }));
    });

    it('goes to the collection when one is on file, else the store, with the directory\'s outbound attributes', () => {
        pages.forEach(p => ['men', 'women'].filter(k => p.store[k]).forEach(k => {
            const s = storeView(p.store, k);
            const a = doc(p.slug).querySelector('#' + k + ' .shop-btn');
            const link = app.shopLink(s, null);
            expect(a.getAttribute('href'), p.slug).toBe(app.shopUrl(s));
            expect(a.getAttribute('rel')).toBe(link.rel);
            expect(a.getAttribute('target')).toBe('_blank');
            expect(a.dataset.storeName).toBe(p.store.name);
            expect(a.dataset.storeUrl).toBe(app.shopUrl(s));
            expect(a.dataset.affiliateNetwork).toBe('none');
        }));
    });
});

describe('secondary links', () => {
    it('appear where they exist, plain and never sponsored', () => {
        const a = [...doc('todd-shelton').querySelectorAll('#men .card-links a')];
        expect(a.map(x => x.getAttribute('href'))).toEqual(['https://toddshelton.com/shirts/tall-men', 'https://toddshelton.com/t-shirts/tall-men']);
        a.forEach(x => expect(x.getAttribute('rel')).toBe('noopener noreferrer'));
    });

    it('appear on no page without them', () => {
        pages.forEach(p => ['men', 'women'].filter(k => p.store[k]).forEach(k => {
            const n = doc(p.slug).querySelectorAll('#' + k + ' .card-links a').length;
            expect(n, p.slug).toBe((p.store[k].secondaryLinks || []).length);
        }));
    });
});

describe('similar stores', () => {
    const similar = (slug, k) => [...doc(slug).querySelectorAll('#' + k + ' .store-similar a')].map(a => a.getAttribute('href').split('/')[2]);

    // The rule, written independently of the generator.
    function expected(store, k) {
        const e = store[k];
        const shared = (a, b) => (a || []).filter(x => (b || []).includes(x)).length;
        const lower = (s) => s.name.toLowerCase();
        return stores.filter(o => o[k] && o !== store).map(o => ({ o, key: [
            o[k].classification === e.classification ? 0 : 1,
            -shared(e.categoriesDetailed, o[k].categoriesDetailed),
            -shared(e.categories, o[k].categories),
        ] })).sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2]
            || (lower(a.o) < lower(b.o) ? -1 : lower(a.o) > lower(b.o) ? 1 : 0)).slice(0, 6).map(x => slugOf(x.o));
    }

    it('lists at most six, never the store itself, all in the same directory, all with a page', () => {
        pages.forEach(p => ['men', 'women'].filter(k => p.store[k]).forEach(k => {
            const list = similar(p.slug, k);
            expect(list.length, p.slug).toBeLessThanOrEqual(6);
            expect(list.length).toBeGreaterThan(0);
            expect(list).not.toContain(p.slug);
            expect(new Set(list).size).toBe(list.length);
            list.forEach(s => { expect(bySlug[s], s).toBeTruthy(); expect(bySlug[s][k], s + ' ' + k).toBeTruthy(); });
        }));
    });

    it('follows the rule: same classification, then shared categories, then name', () => {
        pages.forEach(p => ['men', 'women'].filter(k => p.store[k]).forEach(k => {
            expect(similar(p.slug, k), p.slug + ' ' + k).toEqual(expected(p.store, k));
        }));
    });

    it('puts every same-classification store before any other', () => {
        pages.forEach(p => ['men', 'women'].filter(k => p.store[k]).forEach(k => {
            const same = similar(p.slug, k).map(s => bySlug[s][k].classification === p.store[k].classification);
            expect(same.indexOf(false) === -1 || same.lastIndexOf(true) < same.indexOf(false), p.slug).toBe(true);
            const pool = stores.filter(o => o[k] && o !== p.store && o[k].classification === p.store[k].classification).length;
            expect(same.filter(Boolean).length).toBe(Math.min(6, pool));
        }));
    });

    it('shows each similar store\'s classification beside its name', () => {
        doc('next').querySelectorAll('#women .store-similar li').forEach(li => {
            const slug = li.querySelector('a').getAttribute('href').split('/')[2];
            expect(li.querySelector('.store-similar-kind').textContent).toBe(bySlug[slug].women.classification);
        });
    });
});

describe('navigation', () => {
    it('has breadcrumbs ending in the store', () => {
        const items = (slug) => [...doc(slug).querySelectorAll('.crumbs li')].map(li => li.textContent + '|' + ((li.querySelector('a') || { getAttribute: () => '' }).getAttribute('href')));
        expect(items('next')).toEqual(['Home|/', 'Women’s Tall|/women/', 'Next|']);
        expect(items('dxl')).toEqual(['Home|/', 'Men’s Tall|/men/', 'DXL|']);
        expect(items('gap')).toEqual(['Home|/', 'Gap|']);
        pages.forEach(p => expect(doc(p.slug).querySelector('.crumbs [aria-current="page"]').textContent).toBe(p.store.name));
    });

    it('prefills Report an issue with the store name', () => {
        pages.forEach(p => {
            const a = [...doc(p.slug).querySelectorAll('.store-foot a')].find(x => x.textContent.startsWith('Report an issue'));
            const url = new URL(a.getAttribute('href'), 'https://tallfind.com');
            expect(url.searchParams.get('modal')).toBe('feedback');
            expect(url.searchParams.get('report'), p.slug).toBe(p.store.name);
        });
    });

    it('reads the report name from the URL', () => {
        history.replaceState({}, '', '/?modal=feedback&report=' + encodeURIComponent('Abercrombie & Fitch'));
        expect(app.readURLState().report).toBe('Abercrombie & Fitch');
        history.replaceState({}, '', '/');
        expect(app.readURLState().report).toBe('');
    });

    it('is linked from every directory card', () => {
        ['men', 'women'].forEach(k => {
            const page = new DOMParser().parseFromString(readFileSync(k + '/index.html', 'utf8'), 'text/html');
            const hrefs = [...page.querySelectorAll('.link-title a')].map(a => a.getAttribute('href'));
            expect(hrefs).toEqual(stores.filter(s => s[k]).map(s => '/stores/' + slugOf(s) + '/'));
        });
    });
});

describe('SEO', () => {
    const meta = (d, sel) => d.querySelector(sel).getAttribute('content');

    it('has a unique title and description built from the store\'s data', () => {
        const titles = pages.map(p => doc(p.slug).querySelector('title').textContent);
        const descs = pages.map(p => meta(doc(p.slug), 'meta[name="description"]'));
        expect(new Set(titles).size).toBe(94);
        expect(new Set(descs).size).toBe(94);
        pages.forEach((p, i) => {
            expect(titles[i]).toBe(p.store.name + ': tall sizes, inseams and details | Tallfind');
            expect(descs[i].startsWith(p.store.name + ' is listed on Tallfind as '), p.slug).toBe(true);
            ['men', 'women'].filter(k => p.store[k]).forEach(k => expect(descs[i]).toContain(p.store[k].classification));
        });
        expect(meta(doc('2tall'), 'meta[name="description"]'))
            .toBe('2Tall is listed on Tallfind as Tall-Only for men. Men’s: inseam 34, 36, 38, 40″, sells tops, bottoms.');
    });

    it('has a canonical URL and matching Open Graph tags', () => {
        pages.forEach(p => {
            const d = doc(p.slug);
            const url = 'https://tallfind.com/stores/' + p.slug + '/';
            expect(d.querySelector('link[rel="canonical"]').getAttribute('href')).toBe(url);
            expect(meta(d, 'meta[property="og:url"]')).toBe(url);
            expect(meta(d, 'meta[property="og:title"]')).toBe(d.querySelector('title').textContent);
            expect(meta(d, 'meta[property="og:description"]')).toBe(meta(d, 'meta[name="description"]'));
            expect(meta(d, 'meta[property="og:image"]')).toBe('https://tallfind.com/assets/og-image.jpg');
        });
    });

    it('has JSON-LD with the page and its breadcrumbs', () => {
        pages.forEach(p => {
            const data = JSON.parse(doc(p.slug).querySelector('script[type="application/ld+json"]').textContent.replace(/<\\\//g, '</'));
            const [crumbs, page] = data['@graph'];
            expect(crumbs['@type']).toBe('BreadcrumbList');
            expect(crumbs.itemListElement.map(x => x.position)).toEqual(crumbs.itemListElement.map((_, i) => i + 1));
            expect(crumbs.itemListElement.at(-1).item).toBe('https://tallfind.com/stores/' + p.slug + '/');
            expect(page['@type']).toBe('WebPage');
            expect(page.about).toEqual({ '@type': 'Organization', name: p.store.name, url: p.store.url });
        });
    });

    it('lists every store page in the sitemap once, and keeps the other pages', () => {
        const xml = readFileSync('sitemap.xml', 'utf8');
        const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
        expect(new Set(locs).size).toBe(locs.length);
        const storeLocs = locs.filter(l => l.includes('/stores/'));
        expect(storeLocs).toEqual(pages.map(p => 'https://tallfind.com/stores/' + p.slug + '/').sort());
        ['/', '/about/', '/how-we-review/', '/privacy/', '/terms/', '/resources/', '/men/', '/women/'].forEach(path => {
            expect(locs, path).toContain('https://tallfind.com' + path);
        });
        expect(locs.length).toBe(94 + 8);
    });
});
