import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';

// affiliate.js fetches data/affiliates.json at load and attaches its API to
// window.Tallfind.affiliates. We stub fetch with a known config, then import.
const CONFIG = {
    'amazon-store': { network: 'amazon', id: 'tag-20' },
    'param-store': { network: 'impact', params: { irclickid: 'abc', extra: 'x' } },
};

let affiliates;

beforeAll(async () => {
    global.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve(CONFIG) });
    await import('../assets/affiliate.js');
    affiliates = window.Tallfind.affiliates;
    await affiliates.ready;
});

describe('slugFor', () => {
    it('slugifies names, turning & into "and"', () => {
        expect(affiliates.slugFor({ name: 'Foo & Bar' })).toBe('foo-and-bar');
    });

    it('strips special characters and trims dashes', () => {
        expect(affiliates.slugFor({ name: '  Wild!! Chars  ' })).toBe('wild-chars');
    });

    it('honors an explicit slug', () => {
        expect(affiliates.slugFor({ name: 'Foo', slug: 'custom' })).toBe('custom');
    });

    it('returns null without a name or store', () => {
        expect(affiliates.slugFor({ name: '' })).toBeNull();
        expect(affiliates.slugFor(null)).toBeNull();
    });
});

describe('affiliateUrl', () => {
    it('injects the Amazon tag', () => {
        const url = affiliates.affiliateUrl({ name: 'Amazon Store', slug: 'amazon-store', url: 'https://example.com/p' });
        expect(url).toContain('tag=tag-20');
    });

    it('appends custom params', () => {
        const url = affiliates.affiliateUrl({ name: 'Param Store', slug: 'param-store', url: 'https://example.com/' });
        expect(url).toContain('irclickid=abc');
        expect(url).toContain('extra=x');
    });

    it('passes the URL through unchanged when there is no config (revenue safety)', () => {
        const raw = 'https://nostore.com/path?a=1';
        expect(affiliates.affiliateUrl({ name: 'Unknown', slug: 'unknown', url: raw })).toBe(raw);
    });

    it('passes through an invalid URL unchanged even with config', () => {
        const raw = 'not a url';
        expect(affiliates.affiliateUrl({ name: 'Amazon Store', slug: 'amazon-store', url: raw })).toBe(raw);
    });

    it('returns null for a store without a url', () => {
        expect(affiliates.affiliateUrl({ name: 'X', slug: 'amazon-store' })).toBeNull();
        expect(affiliates.affiliateUrl(null)).toBeNull();
    });
});

describe('networkFor', () => {
    it('returns the configured network', () => {
        expect(affiliates.networkFor({ slug: 'amazon-store', name: 'Amazon Store' })).toBe('amazon');
    });

    it('defaults to "none" when unconfigured', () => {
        expect(affiliates.networkFor({ slug: 'unknown', name: 'Unknown' })).toBe('none');
    });
});

// The config must load from the site root wherever the page lives. A path
// relative to the page would ask for /terms/data/affiliates.json on /terms/.
describe('config location', () => {
    afterEach(() => {
        delete document.currentScript;
    });

    it('resolves the config from the script address, not the page address', () => {
        expect(affiliates.configUrlFor('https://tallfind.com/assets/affiliate.js'))
            .toBe('https://tallfind.com/data/affiliates.json');
        expect(affiliates.configUrlFor('file:///site/assets/affiliate.js'))
            .toBe('file:///site/data/affiliates.json');
    });

    it('falls back to the old relative path when the script address is unknown', () => {
        expect(affiliates.configUrlFor('')).toBe('data/affiliates.json');
        expect(affiliates.configUrlFor(undefined)).toBe('data/affiliates.json');
        expect(affiliates.configUrlFor('not a url')).toBe('data/affiliates.json');
    });

    it('fetches the root config when loaded by a subpage', async () => {
        // What a browser reports for <script src="/assets/affiliate.js"> on /terms/.
        Object.defineProperty(document, 'currentScript', {
            configurable: true,
            value: { src: 'https://tallfind.com/assets/affiliate.js' },
        });
        const requested = [];
        global.fetch = (url) => {
            requested.push(url);
            return Promise.resolve({ ok: true, json: () => Promise.resolve(CONFIG) });
        };
        vi.resetModules();
        delete window.Tallfind;
        await import('../assets/affiliate.js');
        await window.Tallfind.affiliates.ready;
        expect(requested).toEqual(['https://tallfind.com/data/affiliates.json']);
        expect(window.Tallfind.affiliates.networkFor({ slug: 'amazon-store' })).toBe('amazon');
    });
});
