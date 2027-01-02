import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const read = path => readFileSync(path, 'utf8');
const html = path => new DOMParser().parseFromString(read(path), 'text/html');

test.each(['men', 'women'])('%s directory is discoverable without scripts', key => {
    const path = '/' + key + '/';
    const url = 'https://tallfind.com' + path;
    expect(html('index.html').querySelector('a[href="' + path + '"]')).toBeTruthy();
    const sitemap = new DOMParser().parseFromString(read('sitemap.xml'), 'application/xml');
    expect([...sitemap.querySelectorAll('loc')].map(el => el.textContent)).toContain(url);
    const page = html(key + '/index.html');
    expect(page.querySelector('link[rel=canonical]').href).toBe(url);
    const stores = JSON.parse(read('data/stores.json')).filter(store => store[key] && store[key].status !== 'suspended');
    expect([...page.querySelectorAll('.link-title')].map(a => a.textContent))
        .toEqual(stores.map(store => store.name));
});
