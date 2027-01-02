import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const app = require('../assets/app.js');
const stores = JSON.parse(readFileSync('data/stores.json', 'utf8'));
const doc = (p) => new DOMParser().parseFromString(readFileSync(p + '/index.html', 'utf8'), 'text/html');
const listed = (s, d) => !!s[d] && s[d].status !== 'suspended';
const men = doc('men'), resources = doc('resources'), partnerships = doc('partnerships');
const text = (d) => d.querySelector('article').textContent.replace(/\s+/g, ' ');

describe('production audit corrections', () => {
    const br = stores.find(s => s.name === 'Banana Republic').men;
    const huck = stores.find(s => s.name === 'Huckberry').men;

    it('records Banana Republic men as entered', () => {
        expect([br.categoriesDetailed, br.region, br.priceBand, br.shipsTo, br.heightRange]).toEqual([['tops', 'knitwear', 'jackets-coats'], 'US', 'premium', ['US'], null]);
        expect(br.returnsNote).toBe('Eligible online purchases within 30 days of delivery. In-store returns are free. Mail returns cost $6 for nonmembers. Membership exceptions apply.');
        expect(br.secondaryLinks).toBeUndefined();
        expect(br.bottoms).toBe('Numerical waist by inseam');
        expect(br.bottoms).not.toMatch(/\d/);
        expect([br.inseamMax, br.waist]).toEqual([null, null]);
    });

    it('records Huckberry men as entered and keeps it Runs Long at 36 inches', () => {
        expect([huck.categories, huck.categoriesDetailed, huck.classification, huck.inseamMax]).toEqual([['tops', 'bottoms'], ['trousers', 'jackets-coats', 'suits-workwear'], 'Runs Long', 36]);
        expect(huck.note).toBe('Selected work pants are available with a 36-inch inseam. Selected jackets are available in Tall fits.');
    });

    it('shows on the store pages, without the removed link', () => {
        const brPage = readFileSync('stores/banana-republic/index.html', 'utf8');
        expect(brPage).not.toContain('casual-shirts');
        expect(brPage).toContain('Numerical waist by inseam');
        expect(readFileSync('stores/huckberry/index.html', 'utf8')).toContain('Selected jackets are available in Tall fits.');
        expect(men.body.innerHTML).not.toContain('casual-shirts');
    });
});

describe.each([['resources', resources], ['partnerships', partnerships]])('%s page', (slug, d) => {
    it('has a title, description, canonical and breadcrumb, and no em dash', () => {
        const url = 'https://tallfind.com/' + slug + '/';
        expect(d.title).toMatch(/ \| TallFind$/);
        expect(d.querySelector('link[rel=canonical]').getAttribute('href')).toBe(url);
        expect(d.querySelector('meta[property="og:url"]').getAttribute('content')).toBe(url);
        expect(d.querySelector('meta[name=description]').getAttribute('content').length).toBeGreaterThan(70);
        expect(d.querySelectorAll('.crumbs li').length).toBe(2);
        expect(d.querySelectorAll('h1').length).toBe(1);
        expect(readFileSync(slug + '/index.html', 'utf8')).not.toContain('\u2014');
        expect(readFileSync('sitemap.xml', 'utf8').split('<loc>' + url + '</loc>').length).toBe(2);
    });

    it('links only to pages that exist', () => {
        d.querySelectorAll('article a[href^="/"]').forEach(a => {
            const u = new URL(a.getAttribute('href'), 'https://tallfind.com');
            if (u.pathname === '/') expect(['feedback', 'submit', null]).toContain(u.searchParams.get('modal'));
            else expect(existsSync(u.pathname.slice(1) + 'index.html'), u.pathname).toBe(true);
        });
    });

    it('makes no traffic, pricing or sponsorship offer', () => {
        expect(text(d)).not.toMatch(/visitors? (a|per) (month|day)|page ?views|traffic|\$\d|rate card|media kit|sponsor(ed)? (slot|placement|package)/i);
    });
});

describe('resources page', () => {
    it('covers guides, how we review, reporting, submitting and checked external sites', () => {
        expect([...resources.querySelectorAll('article h2')].map(h => h.textContent)).toEqual(['Guides', 'How we review stores', 'Report an issue', 'Submit a store', 'Other tall sites', 'For brands']);
        expect([...resources.querySelectorAll('.guide-more a')].map(a => a.getAttribute('href'))).toEqual(app.GUIDES.map(g => '/guides/' + g.slug + '/'));
        const hrefs = [...resources.querySelectorAll('article a')].map(a => a.getAttribute('href'));
        ['/how-we-review/', '/?modal=feedback', '/?modal=submit', '/partnerships/'].forEach(h => expect(hrefs).toContain(h));
    });

    it('sends external links out plainly', () => {
        const out = [...resources.querySelectorAll('article a[href^="http"]')];
        expect(out.map(a => a.getAttribute('href'))).toEqual(['https://talltour.com/']);
        out.forEach(a => expect([a.getAttribute('rel'), a.getAttribute('target')]).toEqual(['noopener noreferrer', '_blank']));
    });
});

describe('partnerships page', () => {
    it('quotes the same counts as the homepage, with suspended entries left out', () => {
        const stats = { stores: stores.filter(s => listed(s, 'men') || listed(s, 'women')).length, men: stores.filter(s => listed(s, 'men')).length, women: stores.filter(s => listed(s, 'women')).length };
        const t = text(partnerships);
        expect(t).toContain('TallFind lists ' + stats.stores + ' stores: ' + stats.men + " men's listings and " + stats.women + " women's listings.");
        expect([stats.stores, stats.men, stats.women]).toEqual([86, 53, 46]);
    });

    it('lists every store type with its definition and counts', () => {
        const rows = [...partnerships.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(c => c.textContent));
        const count = (dir, name) => stores.filter(s => listed(s, dir) && s[dir].classification === name).length;
        expect(rows).toEqual(Object.keys(app.CLASS_DEFS).map(n => [n, app.CLASS_DEFS[n], String(count('men', n)), String(count('women', n))]));
        expect(rows.reduce((a, r) => a + Number(r[2]), 0)).toBe(53);
        expect(rows.reduce((a, r) => a + Number(r[3]), 0)).toBe(46);
    });

    it('states the rules: criteria, no paid ranking, disclosure, corrections, submissions, inquiries', () => {
        expect([...partnerships.querySelectorAll('article h2')].map(h => h.textContent)).toEqual(['Who TallFind serves', 'The directory in numbers', 'Listing criteria', 'No sponsored ranking', 'Affiliate disclosure', 'Corrections', 'Submissions', 'Partnership inquiries']);
        const t = text(partnerships);
        expect(t).toContain("Brands can't pay for a listing, a higher position or a better description.");
        expect(t).toContain("TallFind has no active affiliate links as of December 2026. We don't earn a commission when you buy from a listed store.");
        expect(t).toContain('never shown as Tall-Only');
    });

    it('is linked from both footers', () => {
        expect(readFileSync('assets/app.js', 'utf8')).toContain('href="/partnerships/"');
        expect(readFileSync('assets/shared.js', 'utf8')).toContain("pageUrl('partnerships')");
    });
});
