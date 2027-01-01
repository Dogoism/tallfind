import { describe, it, expect, beforeEach, vi } from 'vitest';

// rel="sponsored" must appear only on links that really are affiliate links:
// the outbound URL was changed by an entry in data/affiliates.json, or the
// link uses a store's own affiliateUrl. Plain outbound links get
// rel="noopener noreferrer" and nothing else.

const PLAIN_REL = 'noopener noreferrer';
const SPONSORED_REL = 'noopener noreferrer sponsored';

const STORE = {
    name: 'Amazon Store',
    url: 'https://example.com',
    collectionUrl: 'https://example.com/tall',
    affiliateUrl: null,
};

// Load affiliate.js with a stubbed data/affiliates.json, then app.js.
async function load(config) {
    vi.resetModules();
    delete window.Tallfind;
    global.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve(config) });
    await import('../assets/affiliate.js');
    await window.Tallfind.affiliates.ready;
    const ns = await import('../assets/app.js');
    return { app: ns.default || ns, af: window.Tallfind.affiliates };
}

describe('shopLink: no affiliate config', () => {
    it('leaves the URL alone and does not mark the link sponsored', async () => {
        const { app, af } = await load({});
        const link = app.shopLink(STORE, af);
        expect(link.url).toBe('https://example.com/tall');
        expect(link.sponsored).toBe(false);
        expect(link.rel).toBe(PLAIN_REL);
        expect(link.network).toBe('none');
    });

    it('is not sponsored when affiliate.js is not loaded at all', async () => {
        const { app } = await load({});
        const link = app.shopLink(STORE, null);
        expect(link.url).toBe('https://example.com/tall');
        expect(link.rel).toBe(PLAIN_REL);
    });

    it('is not sponsored when only other stores have a config', async () => {
        const { app, af } = await load({ 'someone-else': { network: 'amazon', id: 'tag-20' } });
        expect(app.shopLink(STORE, af).rel).toBe(PLAIN_REL);
    });

    it('is not sponsored when a config entry does not change the URL', async () => {
        // A bare-domain URL gains a trailing slash when parsed; that is not an affiliate change.
        const { app, af } = await load({ 'amazon-store': { network: 'impact', id: null, params: null } });
        const link = app.shopLink({ name: 'Amazon Store', url: 'https://example.com' }, af);
        expect(link.sponsored).toBe(false);
        expect(link.rel).toBe(PLAIN_REL);
    });
});

describe('shopLink: affiliate config present', () => {
    it('marks the link sponsored when the config adds an Amazon tag', async () => {
        const { app, af } = await load({ 'amazon-store': { network: 'amazon', id: 'tag-20' } });
        const link = app.shopLink(STORE, af);
        expect(link.url).toContain('tag=tag-20');
        expect(link.sponsored).toBe(true);
        expect(link.rel).toBe(SPONSORED_REL);
        expect(link.network).toBe('amazon');
    });

    it('marks the link sponsored when the config adds custom params', async () => {
        const { app, af } = await load({ 'amazon-store': { network: 'impact', params: { irclickid: 'abc' } } });
        const link = app.shopLink(STORE, af);
        expect(link.url).toContain('irclickid=abc');
        expect(link.rel).toBe(SPONSORED_REL);
    });
});

describe('shopLink: store affiliateUrl', () => {
    it('is sponsored when the link goes to the store affiliateUrl', async () => {
        const { app, af } = await load({});
        const link = app.shopLink({ name: 'Direct', url: 'https://go.example.com/aff?id=1', affiliateUrl: 'https://go.example.com/aff?id=1' }, af);
        expect(link.rel).toBe(SPONSORED_REL);
    });

    it('is not sponsored when an affiliateUrl is on file but the link does not use it', async () => {
        const { app, af } = await load({});
        const link = app.shopLink({ name: 'Direct', url: 'https://example.com/', affiliateUrl: 'https://go.example.com/aff?id=1' }, af);
        expect(link.url).toBe('https://example.com/');
        expect(link.rel).toBe(PLAIN_REL);
    });
});

// shared.js rewrites a[data-store-slug][data-store-url] links on static pages.
describe('shared.js static page link rewriting', () => {
    beforeEach(() => {
        delete window.__tallfindOutboundInstalled;
        document.body.innerHTML =
            '<div id="siteHeader"></div><main id="content" tabindex="-1">'
            + '<a id="plain" href="https://plain.example.com/" rel="noopener noreferrer" data-store-slug="plain-store" data-store-url="https://plain.example.com/">Plain</a>'
            + '<a id="aff" href="https://example.com/p" rel="noopener noreferrer" data-store-slug="amazon-store" data-store-url="https://example.com/p">Affiliate</a>'
            + '<a id="norel" href="https://example.com/q" data-store-slug="amazon-store" data-store-url="https://example.com/q">Affiliate</a>'
            + '</main><div id="siteFooter"></div>';
    });

    async function loadShared(config) {
        vi.resetModules();
        delete window.Tallfind;
        global.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve(config) });
        await import('../assets/affiliate.js');
        await import('../assets/shared.js');
        await window.Tallfind.affiliates.ready;
        await Promise.resolve();
    }

    it('adds no sponsored rel when there is no affiliate config', async () => {
        await loadShared({});
        expect(document.getElementById('plain').getAttribute('rel')).toBe(PLAIN_REL);
        expect(document.getElementById('aff').getAttribute('rel')).toBe(PLAIN_REL);
        expect(document.getElementById('aff').getAttribute('href')).toBe('https://example.com/p');
        expect(document.getElementById('norel').hasAttribute('rel')).toBe(false);
    });

    it('adds sponsored only to links the affiliate config rewrote', async () => {
        await loadShared({ 'amazon-store': { network: 'amazon', id: 'tag-20' } });
        const aff = document.getElementById('aff');
        expect(aff.getAttribute('href')).toContain('tag=tag-20');
        expect(aff.getAttribute('rel')).toBe(SPONSORED_REL);
        expect(document.getElementById('norel').getAttribute('rel')).toBe(SPONSORED_REL);
        expect(document.getElementById('plain').getAttribute('rel')).toBe(PLAIN_REL);
    });

    it('does not add sponsored when a config entry leaves the URL unchanged', async () => {
        await loadShared({ 'amazon-store': { network: 'impact', id: null } });
        expect(document.getElementById('aff').getAttribute('rel')).toBe(PLAIN_REL);
    });

    it('footer states there are no active affiliate links', async () => {
        await loadShared({});
        const text = document.querySelector('.hp-footer-bottom').textContent;
        expect(text).toContain('No active affiliate links as of December 2026');
        expect(text).not.toMatch(/may be affiliate links/i);
    });
});

describe('homeCountNote', () => {
    it('explains the overlap using the computed counts', async () => {
        const { app } = await load({});
        expect(app.homeCountNote(96, 58, 54))
            .toBe('96 stores in total. Some serve both men and women, so category counts add up to more.');
        expect(app.homeCountNote(10, 7, 5)).toMatch(/^10 stores in total\./);
    });

    it('says nothing when no store is in both directories', async () => {
        const { app } = await load({});
        expect(app.homeCountNote(10, 6, 4)).toBe('');
    });
});
