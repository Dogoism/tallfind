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
// A suspended entry stays in the data and keeps its page, but is out of the directories.
const suspended = (s, k) => !!s[k] && s[k].status === 'suspended';
const allSuspended = (s) => ['men', 'women'].filter(k => s[k]).every(k => suspended(s, k));
const SUSPENDED = ['above-the-crowd', 'dimiloc', 'doubs-clothing', 'eshakti', 'navas', 'taylor-tall'];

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
    it('has one page per store: 92', () => {
        expect(stores.length).toBe(92);
        expect(readdirSync('stores').length).toBe(92);
        pages.forEach(p => expect(existsSync('stores/' + p.slug + '/index.html'), p.slug).toBe(true));
    });

    it('has 55 men\'s and 50 women\'s entries, of which 53 and 46 are active', () => {
        expect(stores.filter(s => s.men).length).toBe(55);
        expect(stores.filter(s => s.women).length).toBe(50);
        expect(stores.filter(s => s.men && !suspended(s, 'men')).length).toBe(53);
        expect(stores.filter(s => s.women && !suspended(s, 'women')).length).toBe(46);
        expect(stores.filter(s => !allSuspended(s)).length).toBe(86);
        expect(stores.filter(allSuspended).map(slugOf).sort()).toEqual(SUSPENDED);
        ['Stature', 'Baseballism', 'Allta Clothing', 'TTYA London'].forEach(n => expect(find(n), n).toBeUndefined());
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
            expect((sec.querySelector('.badge-region') || { textContent: 'Region: ' }).textContent).toBe('Region: ' + (app.REGION_BADGE[s.region] || s.region));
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
            if (suspended(p.store, k)) return;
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
            if (suspended(p.store, k)) { expect(a, p.slug).toBeNull(); return; }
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

describe('suspended stores', () => {
    const robots = (slug) => doc(slug).querySelector('meta[name="robots"]');

    it('keep a page that says temporarily unavailable and offers no shop link', () => {
        SUSPENDED.forEach(slug => {
            const d = doc(slug);
            expect(d.querySelector('.store-unavailable strong').textContent, slug).toBe('Temporarily unavailable.');
            expect(d.querySelector('.store-lede').textContent).toContain('is temporarily unavailable');
            expect(d.querySelector('.shop-btn'), slug).toBeNull();
            expect(d.querySelectorAll('main a[target="_blank"]').length, slug).toBe(0);
            expect(d.querySelector('h1').textContent).toBe(bySlug[slug].name);
        });
    });

    it('are not offered to search engines, and active stores are', () => {
        SUSPENDED.forEach(slug => expect(robots(slug).getAttribute('content'), slug).toBe('noindex'));
        pages.filter(p => !allSuspended(p.store)).forEach(p => {
            expect(robots(p.slug), p.slug).toBeNull();
            expect(doc(p.slug).querySelector('.store-unavailable'), p.slug).toBeNull();
        });
    });

    it('appear in no similar-store list', () => {
        pages.forEach(p => doc(p.slug).querySelectorAll('.store-similar a').forEach(a => {
            expect(SUSPENDED, p.slug).not.toContain(a.getAttribute('href').split('/')[2]);
        }));
    });

    it('are left out of the interactive directories, search and counts', () => {
        app.buildDirectories(stores);
        expect(app.countStores()).toBe(86);
        expect(app.searchAllStores('navas')).toEqual([]);
        expect(app.searchAllStores('eshakti')).toEqual([]);
        expect(app.searchAllStores('2tall').map(r => r.name)).toEqual(['2Tall']);
        expect(stores.filter(s => app.isListed(s, 'men')).length).toBe(53);
        expect(stores.filter(s => app.isListed(s, 'women')).length).toBe(46);
        expect(storeView(find('Navas'), 'men').suspended).toBe(true);
        expect(storeView(find('2Tall'), 'men').suspended).toBe(false);
    });

    it('are left out of the static directories, whose text counts active stores', () => {
        [['men', 53], ['women', 46]].forEach(([k, n]) => {
            const html = readFileSync(k + '/index.html', 'utf8');
            const page = new DOMParser().parseFromString(html, 'text/html');
            expect(page.querySelectorAll('.store-card').length).toBe(n);
            expect(html).toContain('Compare ' + n + ' stores');
            SUSPENDED.forEach(slug => expect(html.includes('/stores/' + slug + '/'), slug).toBe(false));
        });
    });
});

describe('renamed stores', () => {
    it('use their current names, addresses and links', () => {
        expect(slugOf(find('ALTA'))).toBe('alta');
        expect(slugOf(find('TTYA LAB'))).toBe('ttya-lab');
        expect(find('TTYA LAB').url).toBe('https://ttyalab.com/');
        expect(find('TTYA LAB').domain).toBe('ttyalab.com');
        expect(doc('ttya-lab').querySelector('.shop-btn').getAttribute('href')).toBe('https://ttyalab.com/');
        ['allta-clothing', 'ttya-london', 'stature', 'baseballism'].forEach(s => expect(existsSync('stores/' + s), s).toBe(false));
    });

    it('shows Norway, not the code, on the MediumTall badge', () => {
        expect(doc('mediumtall').querySelector('.badge-region').textContent).toBe('Region: Norway');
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
        return stores.filter(o => o[k] && o !== store && !suspended(o, k)).map(o => ({ o, key: [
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
            const pool = stores.filter(o => o[k] && o !== p.store && !suspended(o, k) && o[k].classification === p.store[k].classification).length;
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
            expect(hrefs).toEqual(stores.filter(s => s[k] && !suspended(s, k)).map(s => '/stores/' + slugOf(s) + '/'));
        });
    });
});

describe('SEO', () => {
    const meta = (d, sel) => d.querySelector(sel).getAttribute('content');

    it('has a unique title and description built from the store\'s data', () => {
        const titles = pages.map(p => doc(p.slug).querySelector('title').textContent);
        const descs = pages.map(p => meta(doc(p.slug), 'meta[name="description"]'));
        expect(new Set(titles).size).toBe(92);
        expect(new Set(descs).size).toBe(92);
        pages.forEach((p, i) => {
            expect(titles[i]).toBe(p.store.name + ': tall sizes, inseams and details | TallFind');
            expect(descs[i].startsWith(p.store.name + (allSuspended(p.store) ? ' is temporarily unavailable. It was listed on TallFind as ' : ' is listed on TallFind as ')), p.slug).toBe(true);
            ['men', 'women'].filter(k => p.store[k]).forEach(k => expect(descs[i]).toContain(p.store[k].classification));
        });
        expect(meta(doc('2tall'), 'meta[name="description"]'))
            .toBe('2Tall is listed on TallFind as Tall-Only for men. Men’s: inseam 34, 36, 38, 40″, sells jeans, trousers, tops, jackets and coats, activewear, swimwear, loungewear, shoes, suits and workwear, shorts, knitwear.');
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
        expect(storeLocs).toEqual(pages.filter(p => !allSuspended(p.store)).map(p => 'https://tallfind.com/stores/' + p.slug + '/').sort());
        ['/', '/about/', '/how-we-review/', '/privacy/', '/terms/', '/resources/', '/men/', '/women/'].forEach(path => {
            expect(locs, path).toContain('https://tallfind.com' + path);
        });
        expect(locs.length).toBe(86 + 8 + 4 + 1);
    });
});
