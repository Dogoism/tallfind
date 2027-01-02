import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { describe, expect, it, beforeAll } from 'vitest';

const app = require('../assets/app.js');
const stores = JSON.parse(readFileSync('data/stores.json', 'utf8'));
const featured = JSON.parse(readFileSync('data/featured.json', 'utf8'));
const indexHtml = readFileSync('index.html', 'utf8');
const active = (s, k) => !!s[k] && s[k].status !== 'suspended';
const SUSPENDED = ['Above The Crowd', 'DiMiLOC', 'Doubs Clothing', 'eShakti', 'Navas', 'Taylor Tall'];

let home, footer;
beforeAll(() => {
    app.buildDirectories(stores);
    app.setFeatured(featured);
    document.body.innerHTML = '<div id="homepageContent"></div><footer id="homeFooter"></footer>';
    app.renderHomepage();
    home = document.getElementById('homepageContent');
    footer = document.getElementById('homeFooter');
});

describe('homepage counts', () => {
    it('come from one place and leave suspended entries out', () => {
        expect(app.homeStats()).toEqual({
            stores: stores.filter(s => active(s, 'men') || active(s, 'women')).length,
            men: stores.filter(s => active(s, 'men')).length,
            women: stores.filter(s => active(s, 'women')).length,
        });
        expect(app.homeStats()).toEqual({ stores: 86, men: 53, women: 46 });
    });

    it('are the numbers shown in the hero and the trust strip', () => {
        expect(home.querySelector('h1').textContent).toBe('Find clothes that fit your height.');
        expect(home.querySelector('#hpStoreCount').textContent).toBe('86');
        expect(home.querySelector('.hp-lede').textContent).toBe(app.homeDescription(app.homeStats()));
        const trust = [...home.querySelectorAll('.hp-trust li')].map(li => li.textContent);
        expect(trust).toEqual([
            '86 stores listed', '53 men’s listings', '46 women’s listings',
            'No sponsored listings Stores cannot pay to be listed or ranked', 'Open browsing No account needed',
        ]);
    });

    it('never claims that every size is verified', () => {
        expect(home.textContent).not.toMatch(/every size|all sizes verified|verified sizes|fully verified/i);
        expect(home.querySelector('.hp-trust-note').textContent).toContain('Each listing shows whether its sizes have been verified.');
    });

    it('match the static description, structured data and no-script text in index.html', () => {
        const doc = new DOMParser().parseFromString(indexHtml, 'text/html');
        const desc = app.homeDescription(app.homeStats());
        expect(doc.querySelector('#metaDesc').getAttribute('content')).toBe(desc);
        expect(doc.querySelector('#ogDesc').getAttribute('content')).toBe(desc);
        expect(doc.querySelector('meta[name="twitter:description"]').getAttribute('content')).toBe(desc);
        const graph = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
        expect(graph.map(n => n['@type'])).toEqual(['Organization', 'WebSite', 'CollectionPage']);
        graph.forEach(n => expect(n.description).toBe(desc));
        expect(graph[2].mainEntity.itemListElement.map(i => [i.url, i.description]))
            .toEqual([['https://tallfind.com/men/', '53 stores'], ['https://tallfind.com/women/', '46 stores']]);
        const noscript = indexHtml.slice(indexHtml.indexOf('<!-- home:noscript -->'), indexHtml.indexOf('<!-- /home:noscript -->'));
        expect(noscript).toContain('Men’s tall stores (53)');
        expect(noscript).toContain('Women’s tall stores (46)');
        expect(noscript).toContain('Discover 86 stores');
    });

    it('leave index.html unchanged when the build runs again', () => {
        const out = execFileSync('python3', ['-c',
            'import json,sys;sys.path.insert(0,"tools");import build_home as b;'
            + 'h=open("index.html",encoding="utf-8").read();print(b.render(h,json.load(open("data/stores.json")))==h)'], { encoding: 'utf8' });
        expect(out.trim()).toBe('True');
    });
});

describe('fit problem tiles', () => {
    const tiles = () => app.categoryTiles();
    const count = (dir, c) => stores.filter(s => active(s, dir) && (s[dir].categoriesDetailed || []).includes(c)).length;

    it('offer a directory link only with at least five active entries on file', () => {
        expect(app.TILE_MIN).toBe(5);
        tiles().forEach(t => ['men', 'women'].forEach(d => {
            const n = count(d, t.key);
            expect(t[d], t.key + ' ' + d).toBe(n >= 5 ? n : 0);
        }));
        Object.keys(app.FIT_PROBLEMS).forEach(c => {
            const shown = tiles().some(t => t.key === c);
            expect(shown, c).toBe(count('men', c) >= 5 || count('women', c) >= 5);
        });
    });

    it('are these fourteen, with these counts', () => {
        expect(tiles().map(t => [t.label, t.men, t.women])).toEqual([
            ['Jeans', 21, 32], ['Trousers', 31, 32], ['Dresses', 0, 23], ['Tops', 42, 28], ['Jackets and coats', 29, 20],
            ['Activewear', 22, 16], ['Swimwear', 7, 13], ['Loungewear', 14, 16], ['Shoes', 0, 5], ['Suits and workwear', 16, 6],
            ['Shorts', 16, 11], ['Skirts', 0, 18], ['Knitwear', 20, 17], ['Underwear', 9, 0],
        ]);
    });

    it('link to the directory with the category filter on', () => {
        const links = [...home.querySelectorAll('.hp-tile a')];
        expect(links.length).toBe(tiles().reduce((n, t) => n + (t.men ? 1 : 0) + (t.women ? 1 : 0), 0));
        links.forEach(a => {
            const u = new URL(a.getAttribute('href'), 'https://tallfind.com');
            expect(a.dataset.action).toBe('tab');
            expect(u.searchParams.get('tab')).toBe(a.dataset.tab);
            expect(u.searchParams.get('cat')).toBe(a.dataset.cat);
            expect(a.textContent).toContain(String(count(a.dataset.tab, a.dataset.cat)) + ' store');
        });
    });

    it('drops a tile when the data no longer supports it', () => {
        const fewer = stores.map(s => s.women && (s.women.categoriesDetailed || []).includes('shoes')
            ? { ...s, women: { ...s.women, categoriesDetailed: s.women.categoriesDetailed.filter(c => c !== 'shoes') } } : s);
        app.buildDirectories(fewer);
        expect(app.categoryTiles().some(t => t.key === 'shoes')).toBe(false);
        app.buildDirectories(stores);
    });
});

describe('store types', () => {
    it('lists the five types with the definitions the store pages use', () => {
        expect(app.storeTypes().map(t => [t.name, t.men, t.women])).toEqual([
            ['Tall-Only', 8, 15], ['Tall Section', 23, 30], ['Big & Tall', 15, 0], ['Runs Long', 6, 1], ['Made to Measure', 1, 0],
        ]);
        const py = readFileSync('tools/build_store_pages.py', 'utf8');
        Object.entries(app.CLASS_DEFS).forEach(([name, def]) => expect(py, name).toContain('"' + name + '": "' + def + '"'));
        expect([...home.querySelectorAll('.hp-type p')].map(p => p.textContent)).toEqual(Object.values(app.CLASS_DEFS));
    });

    it('links each type to the directory filter', () => {
        [...home.querySelectorAll('.hp-type a')].forEach(a => {
            const u = new URL(a.getAttribute('href'), 'https://tallfind.com');
            expect(u.searchParams.get('ft')).toBe(a.dataset.filter);
            expect(u.searchParams.get('tab')).toBe(a.dataset.tab);
        });
        expect(home.querySelectorAll('.hp-type a').length).toBe(8);
    });
});

describe('selected stores', () => {
    it('shows each pick in data/featured.json that has an active entry, linked to its store page', () => {
        const picks = app.featuredPicks(featured);
        expect(picks.map(p => [p.name, p.slug, p.label])).toEqual([
            ['American Tall', 'american-tall', 'Men’s and women’s pick'], ['HaveItTall', 'haveittall', 'Men’s pick'],
            ['Long Tall Sally', 'long-tall-sally', 'Women’s pick'], ['Old Navy', 'old-navy', 'Women’s pick'],
        ]);
        expect([...home.querySelectorAll('.hp-pick h3 a')].map(a => a.getAttribute('href')))
            .toEqual(picks.map(p => '/stores/' + p.slug + '/'));
        picks.forEach(p => expect(readFileSync('stores/' + p.slug + '/index.html', 'utf8')).toContain(p.name));
    });

    it('leaves out a pick whose store is suspended, removed or unknown', () => {
        expect(app.featuredPicks([{ name: 'Navas', section: "Men's Pick" }, { name: 'Stature', section: "Women's Pick" }, { name: 'No Such Store' }, null])).toEqual([]);
        expect(app.featuredPicks('nonsense')).toEqual([]);
    });

    it('is labeled editorial, shows no pick text or retailer image, and has no outbound or sponsored link', () => {
        const section = home.querySelector('.hp-picks').closest('section');
        expect(section.textContent).toContain('Editorial picks. No store pays to appear here.');
        featured.forEach(f => expect(section.textContent).not.toContain(f.blurb.slice(0, 30)));
        expect(section.querySelector('img')).toBeNull();
        expect(section.querySelector('a[target="_blank"], a[rel*="sponsored"]')).toBeNull();
    });
});

describe('homepage structure', () => {
    it('has the sections in order', () => {
        expect([...home.querySelectorAll('h2')].map(h => h.textContent))
            .toEqual(['Browse by category', 'Explore store types', 'Selected stores', 'Guides', 'Why TallFind exists']);
    });

    it('ends with the founder note, word for word, with no photo', () => {
        const note = home.querySelector('.hp-founder');
        expect(note).toBe(home.querySelector('#homepageContent > section:last-child') || home.lastElementChild);
        expect(note.querySelector('p').textContent).toBe('I am Usman, 6\'5", and I built TallFind because finding clothes that fit my height took too much searching. TallFind lists stores for tall men and women, classifies them honestly, and keeps browsing open. No sponsored listings.');
        expect(note.querySelectorAll('p').length).toBe(1);
        expect(note.querySelector('img, picture, svg')).toBeNull();
        expect(note.getAttribute('aria-labelledby')).toBe(note.querySelector('h2').id);
        expect(note.textContent).not.toContain('\u2014');
        expect([...home.querySelectorAll('.hp-actions a')].map(a => [a.textContent, a.getAttribute('href')]))
            .toEqual([['Shop tall men', '/?tab=men'], ['Shop tall women', '/?tab=women'], ['How we classify stores', '/how-we-review/']]);
    });

    it('teases only guides that exist', () => {
        const hrefs = [...home.querySelectorAll('.hp-guides a')].map(a => a.getAttribute('href'));
        expect(hrefs).toEqual(app.GUIDES.map(g => '/guides/' + g.slug + '/'));
        expect(hrefs.length).toBe(3);
        expect([...home.querySelectorAll('.hp-guides-more a')].map(a => a.getAttribute('href'))).toEqual(['/guides/', '/how-we-review/', '/resources/']);
        hrefs.forEach(h => expect(readFileSync(h.slice(1) + 'index.html', 'utf8').length).toBeGreaterThan(0));
    });

    it('has no email form, founder note, suspended store or em dash', () => {
        expect(home.querySelector('form, input')).toBeNull();
        expect(home.textContent).not.toMatch(/founder|newsletter|subscribe/i);
        SUSPENDED.forEach(n => expect(home.textContent, n).not.toContain(n));
        expect(home.innerHTML + footer.innerHTML).not.toContain('\u2014');
    });

    it('has the header sections in index.html and on static pages', () => {
        const doc = new DOMParser().parseFromString(indexHtml, 'text/html');
        expect([...doc.querySelectorAll('.header-nav a')].map(a => a.textContent)).toEqual(['Men', 'Women', 'How we review', 'Resources']);
        expect(doc.querySelector('#storeSearch input[type=search]')).toBeTruthy();
        const shared = readFileSync('assets/shared.js', 'utf8');
        ['>Men</a>', '>Women</a>', '>How we review</a>', '>Resources</a>'].forEach(t => expect(shared).toContain(t));
    });

    it('states the affiliate position and independence in both footers', () => {
        const shared = readFileSync('assets/shared.js', 'utf8');
        expect(footer.textContent).toContain('No active affiliate links as of December 2026. Brands can’t pay to be listed.');
        expect(footer.textContent).toContain(app.FOOTER_LEGAL);
        expect(shared).toContain(app.FOOTER_LEGAL);
        expect(JSON.parse(readFileSync('data/affiliates.json', 'utf8'))).toEqual({});
        ['/how-we-review/', '/terms/', '/privacy/'].forEach(h => expect(footer.querySelector('a[href="' + h + '"]'), h).toBeTruthy());
    });
});

describe('fonts', () => {
    const FONTS = 'family=Manrope:wght@400..700&family=Newsreader:opsz,wght@6..72,400..600&display=swap';
    it('loads the one pairing on every page', () => {
        ['index.html', 'about/index.html', 'how-we-review/index.html', 'privacy/index.html', 'terms/index.html', 'resources/index.html',
            'men/index.html', 'women/index.html', 'stores/2tall/index.html', 'stores/navas/index.html'].forEach(f => {
            const html = readFileSync(f, 'utf8');
            expect(html, f).toContain(FONTS);
            expect(html, f).not.toMatch(/DM\+Serif|family=Inter/);
        });
        const css = readFileSync('assets/styles.css', 'utf8');
        expect(css).toContain("--font-display: 'Newsreader'");
        expect(css).toContain("--font-body: 'Manrope'");
        expect(css).not.toMatch(/DM Serif|'Inter'/);
    });
});
