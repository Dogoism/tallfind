import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const app = require('../assets/app.js');
const stores = JSON.parse(readFileSync('data/stores.json', 'utf8'));
const SLUGS = ['how-to-measure-your-inseam', 'tall-vs-long-vs-big-and-tall', 'jeans-36-inch-inseam-and-longer'];
const read = (slug) => readFileSync('guides/' + (slug ? slug + '/' : '') + 'index.html', 'utf8');
const doc = (slug) => new DOMParser().parseFromString(read(slug), 'text/html');
const words = (d) => {
    const a = d.querySelector('article').cloneNode(true);
    a.querySelectorAll('svg, .sr-only, .crumbs, .guide-foot').forEach(n => n.remove());
    return a.textContent.split(/\s+/).filter(Boolean).length;
};
const lengths = (d, label) => {
    const table = d.querySelector('[aria-label="' + label + '"] table');
    const heads = [...table.querySelectorAll('thead th')].slice(1).map(th => th.textContent);
    return Object.fromEntries([...table.querySelectorAll('tbody tr')].map(tr => [
        tr.querySelector('th').textContent,
        [...tr.querySelectorAll('td')].map((td, i) => td.classList.contains('yes') ? heads[i] : null).filter(Boolean).join(' '),
    ]));
};

describe('guide pages', () => {
    it('are the index and three guides, at their addresses', () => {
        expect(readdirSync('guides').sort()).toEqual(['index.html'].concat(SLUGS).sort());
        expect(app.GUIDES.map(g => g.slug)).toEqual(SLUGS);
        const index = doc('');
        expect([...index.querySelectorAll('.guide-list a')].map(a => a.getAttribute('href'))).toEqual(SLUGS.map(s => '/guides/' + s + '/'));
        expect([...index.querySelectorAll('.guide-list h2')].map(h => h.textContent)).toEqual(app.GUIDES.map(g => g.title));
    });

    it.each(SLUGS)('%s has a title, description, canonical, Open Graph, Article data and breadcrumbs', slug => {
        const d = doc(slug);
        const url = 'https://tallfind.com/guides/' + slug + '/';
        const g = app.GUIDES.find(x => x.slug === slug);
        expect(d.querySelector('h1').textContent).toBe(g.title);
        expect(d.title).toBe(g.title + ' | TallFind');
        expect(d.querySelector('link[rel=canonical]').getAttribute('href')).toBe(url);
        const desc = d.querySelector('meta[name=description]').getAttribute('content');
        expect(desc.length).toBeGreaterThan(70);
        expect(desc.length).toBeLessThan(160);
        expect(d.querySelector('meta[property="og:type"]').getAttribute('content')).toBe('article');
        expect(d.querySelector('meta[property="og:url"]').getAttribute('content')).toBe(url);
        expect(d.querySelector('meta[property="og:description"]').getAttribute('content')).toBe(desc);
        const graph = JSON.parse(d.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
        expect(graph[0]['@type']).toBe('Article');
        expect([graph[0].headline, graph[0].url, graph[0].datePublished, graph[0].dateModified]).toEqual([g.title, url, '2027-01-02', '2027-01-02']);
        expect(graph[1].itemListElement.map(i => i.name)).toEqual(['Home', 'Guides', g.title]);
        expect([...d.querySelectorAll('.crumbs li')].map(li => li.textContent)).toEqual(['Home', 'Guides', g.title]);
        expect(d.querySelector('.crumbs [aria-current=page]').textContent).toBe(g.title);
    });

    it.each(SLUGS)('%s runs 800 to 1800 words, with no em dash', slug => {
        const n = words(doc(slug));
        expect(n).toBeGreaterThanOrEqual(800);
        expect(n).toBeLessThanOrEqual(1800);
        expect(read(slug)).not.toContain('\u2014');
    });

    it('are in the sitemap once each, with unique titles and descriptions', () => {
        const sitemap = readFileSync('sitemap.xml', 'utf8');
        [''].concat(SLUGS.map(s => s + '/')).forEach(s => expect(sitemap.split('<loc>https://tallfind.com/guides/' + s + '</loc>').length, s).toBe(2));
        const all = [''].concat(SLUGS).map(s => doc(s));
        expect(new Set(all.map(d => d.title)).size).toBe(4);
        expect(new Set(all.map(d => d.querySelector('meta[name=description]').content)).size).toBe(4);
    });
});

describe('guide links', () => {
    const all = SLUGS.map(s => [s, doc(s)]);

    it('point only at pages and filters that exist', () => {
        all.forEach(([slug, d]) => d.querySelectorAll('article a[href^="/"]').forEach(a => {
            const u = new URL(a.getAttribute('href'), 'https://tallfind.com');
            if (u.pathname === '/') {
                const tab = u.searchParams.get('tab');
                if (u.searchParams.get('modal') || !u.search) return;
                expect(['men', 'women'], slug).toContain(tab);
                if (u.searchParams.get('cat')) expect(Object.keys(app.FIT_PROBLEMS)).toContain(u.searchParams.get('cat'));
                if (u.searchParams.get('ins')) expect(['34', '36', '38', '40', '42']).toContain(u.searchParams.get('ins'));
                if (u.searchParams.get('ft')) expect(['tallSpecific', 'tallSection', 'bigTall', 'runsLong', 'madeToMeasure']).toContain(u.searchParams.get('ft'));
            } else {
                expect(existsSync(u.pathname.slice(1) + 'index.html'), slug + ' ' + u.pathname).toBe(true);
            }
        }));
    });

    it('link every guide to the other two and to store pages of active stores', () => {
        all.forEach(([slug, d]) => {
            const hrefs = [...d.querySelectorAll('article a')].map(a => a.getAttribute('href'));
            SLUGS.filter(s => s !== slug).forEach(s => expect(hrefs, slug).toContain('/guides/' + s + '/'));
            const storeLinks = hrefs.filter(h => h.startsWith('/stores/'));
            expect(storeLinks.length, slug).toBeGreaterThan(2);
            storeLinks.forEach(h => {
                const s = stores.find(x => app.storeSlug(x.name) === h.split('/')[2] || x.slug === h.split('/')[2]);
                expect(!!s && (app.isListed(s, 'men') || app.isListed(s, 'women')), h).toBe(true);
            });
        });
    });

    it('send retailer links out plainly: new tab, noopener, no tracking, no sponsored rel', () => {
        all.forEach(([slug, d]) => {
            const out = [...d.querySelectorAll('article a[href^="http"]')];
            expect(out.length, slug).toBeGreaterThan(2);
            out.forEach(a => {
                expect(a.getAttribute('rel')).toBe('noopener noreferrer');
                expect(a.getAttribute('target')).toBe('_blank');
                expect(a.getAttribute('href')).toMatch(/^https:\/\/[^?#]+$/);
                expect(a.hasAttribute('data-store-slug')).toBe(false);
            });
        });
    });

    it('never promises an exact length from a filter link', () => {
        const d = doc('jeans-36-inch-inseam-and-longer');
        expect(d.querySelector('#more').textContent).toBe('Explore more stores with longer inseams');
        d.querySelectorAll('.guide-links a').forEach(a => {
            expect(a.textContent).not.toMatch(/^(Shop|Buy|Find) \d|in stock|available/i);
            if (/ins=/.test(a.getAttribute('href'))) expect(a.textContent).toContain('maximum inseam of');
        });
        expect(d.querySelector('#more').nextElementSibling.textContent).toContain('a store in the results may reach that length in another garment');
    });
});

describe('jeans guide', () => {
    const d = doc('jeans-36-inch-inseam-and-longer');

    it('shows the checked date', () => {
        expect(d.querySelector('.guide-meta').textContent).toBe('Checked January 2027');
        expect(d.querySelector('.guide-checked').textContent).toContain('on 2 January 2027');
    });

    it('has the men’s table exactly as verified', () => {
        expect(lengths(d, 'Men’s jeans inseams by store')).toEqual({
            '2Tall': '36″ 38″ 40″', 'American Tall': '36″ 38″ 40″', 'Todd Shelton': '36″ 37″ 38″',
        });
    });

    it('has the women’s table exactly as verified', () => {
        expect(lengths(d, 'Women’s jeans inseams by store')).toEqual({
            'American Tall': '35″ 37″', 'Alloy': '37″', 'Amalli Talli': '36″ 38″', 'Simply Tall': '36″ 38″',
            'Tall Size': '37″ 39″', 'Tallora Denim': '36″ 38″',
        });
    });

    it('explains KingSize as unfinished and keeps it out of the tables', () => {
        d.querySelectorAll('table').forEach(t => expect(t.textContent).not.toMatch(/KingSize/i));
        const p = [...d.querySelectorAll('p')].find(x => x.textContent.includes('KingSize is the example'));
        expect(p.textContent).toContain('stopped at 38 inches');
        expect(p.textContent).toContain('unfinished inseam');
        expect(p.textContent).toContain('KingSize is not in the table as a finished 40');
    });

    it('recommends nothing above 40 inches and no women’s 40', () => {
        expect(d.querySelector('#over-40').nextElementSibling.textContent).toBe('We did not confirm any jeans above a 40-inch inseam, so we are not recommending one.');
        expect(d.body.textContent).toContain('we have not confirmed a 40-inch women’s jean anywhere');
    });

    it('gives every table cell a text alternative', () => {
        d.querySelectorAll('.table-lengths tbody td').forEach(td => expect(td.querySelector('.sr-only').textContent).toMatch(/^(Confirmed|Not established)$/));
    });
});

describe('guide content rules', () => {
    it('labels advice as advice in every guide', () => {
        SLUGS.forEach(s => {
            const blocks = [...doc(s).querySelectorAll('.guide-advice')];
            expect(blocks.length, s).toBeGreaterThan(1);
            blocks.forEach(b => expect(b.querySelector('strong').textContent).toBe('Our advice.'));
        });
    });

    it('has an original diagram with inseam, rise and outseam labeled, and no other image', () => {
        const d = doc('how-to-measure-your-inseam');
        const svg = d.querySelector('svg.guide-diagram');
        expect(svg.getAttribute('role')).toBe('img');
        expect(svg.querySelector('title').textContent).toBe('Where inseam, rise and outseam are measured');
        expect([...svg.querySelectorAll('.dg-label')].map(t => t.textContent)).toEqual(['Inseam', 'Rise', 'Outseam']);
        SLUGS.forEach(s => expect(doc(s).querySelector('article img, article image'), s).toBeNull());
    });

    it('uses accessible tables inside scroll regions', () => {
        SLUGS.forEach(s => doc(s).querySelectorAll('table').forEach(t => {
            expect(t.querySelector('caption'), s).toBeTruthy();
            expect(t.querySelectorAll('thead th[scope=col]').length).toBeGreaterThan(1);
            t.querySelectorAll('tbody tr').forEach(tr => expect(tr.querySelector('th[scope=row]'), s + ' ' + tr.textContent.slice(0, 30)).toBeTruthy());
            const box = t.closest('.table-scroll');
            expect([box.getAttribute('role'), box.getAttribute('tabindex'), !!box.getAttribute('aria-label')]).toEqual(['region', '0', true]);
        }));
    });

    it('uses the same store type definitions as the store pages', () => {
        const text = doc('tall-vs-long-vs-big-and-tall').querySelector('.guide-defs').textContent;
        Object.values(app.CLASS_DEFS).forEach(def => expect(text).toContain(def));
    });

    it('converts inches to centimeters correctly', () => {
        doc('how-to-measure-your-inseam').querySelectorAll('[aria-label="Inseam conversion chart"] tbody tr').forEach(tr => {
            const inches = parseFloat(tr.querySelector('th').textContent);
            expect(tr.querySelector('td').textContent).toBe((inches * 2.54).toFixed(1) + ' cm');
        });
    });
});

describe('inseam evidence from the guide research', () => {
    const women = (n) => stores.find(s => s.name === n).women;
    it('records American Tall women at 35 and 37 inches and Simply Tall women at 34, 36 and 38', () => {
        expect([women('American Tall').inseams, women('American Tall').inseamMin, women('American Tall').inseamMax]).toEqual([[35, 37], 35, 37]);
        expect([women('Simply Tall').inseams, women('Simply Tall').inseamMin, women('Simply Tall').inseamMax]).toEqual([[34, 36, 38], 34, 38]);
    });
    it('records the product page and date', () => {
        // American Tall women was marked verified in Verification Batch 1; Simply Tall is unchanged.
        expect(women('American Tall').verification).toEqual({ status: 'verified', sourceUrl: 'https://americantall.com/products/curve-high-rise-straight-leg-jeans-in-deep-indigo-wash', lastVerified: '2027-01-02' });
        expect(women('Simply Tall').verification).toEqual({ status: 'unverified', sourceUrl: 'https://simplytall.com/products/sophia-straight-leg-jean-simply-tall-womens-clothing', lastVerified: '2027-01-02' });
    });
    it('shows on the store pages', () => {
        expect(readFileSync('stores/simply-tall/index.html', 'utf8')).toContain('34, 36, 38″');
        expect(readFileSync('stores/american-tall/index.html', 'utf8')).toContain('35, 37″');
    });
});

describe('design tokens', () => {
    const css = readFileSync('assets/styles.css', 'utf8');
    it('defines every custom property the stylesheet uses', () => {
        const defined = new Set([...css.matchAll(/^\s*(--[a-z0-9-]+):/gm)].map(m => m[1]));
        const missing = [...new Set([...css.matchAll(/var\((--[a-z0-9-]+)/g)].map(m => m[1]))].filter(v => !defined.has(v));
        expect(missing).toEqual([]);
    });
    it('gives guide pages the same theme colour as the rest of the site', () => {
        const home = readFileSync('index.html', 'utf8').match(/name="theme-color" content="([^"]+)"/)[1];
        [''].concat(SLUGS).forEach(s => expect(read(s)).toContain('name="theme-color" content="' + home + '"'));
    });
});
