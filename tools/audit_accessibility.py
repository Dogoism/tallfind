"""Run the offline TallFind accessibility regression suite. See docs/accessibility.md."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://tallfind.test'
PAGES = ['/', '/?tab=men', '/?tab=women', '/about/', '/how-we-review/',
         '/privacy/', '/terms/', '/resources/', '/?tab=men&q=zzzzzzzz',
         '/?tab=men&ins=38&ft=hasBottoms&sort=inseam', '/?tab=women&sort=az']
SPACING = """
* { line-height: 1.5 !important; letter-spacing: .12em !important;
    word-spacing: .16em !important; }
p { margin-bottom: 2em !important; }
"""
AXE = """async () => {
    const result = await axe.run({
        runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa',
                                       'wcag22aa', 'best-practice']},
        resultTypes: ['violations', 'incomplete']
    });
    const compact = rules => rules.map(r => ({
        id: r.id, count: r.nodes.length, example: r.nodes[0].target,
        detail: r.nodes[0].failureSummary
    }));
    return {violations: compact(result.violations), review: compact(result.incomplete)};
}"""


def serve(route):
    """Serve only files in the checkout. Never submit data or send analytics."""
    url = urlsplit(route.request.url)
    if url.hostname != 'tallfind.test':
        return route.abort()
    path = (ROOT / url.path.lstrip('/')).resolve()
    if path.is_dir():
        path /= 'index.html'
    if not path.is_relative_to(ROOT) or not path.is_file():
        return route.fulfill(status=404)
    route.fulfill(path=path)


def layout(page):
    overflow = page.evaluate("""() => [...document.querySelectorAll(
        'html,header,.modal,.hp-hero,.card-wrap,.prose,.toolbar,.hp-footer'
    )].filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1)
       .map(e => e.className || e.tagName)""")
    assert not overflow, (page.url, overflow)


def check_directory(page, scan):
    page.goto(ORIGIN)
    expect(page.locator('.hp-cta').first).to_be_visible()
    press = page.keyboard.press
    press('Tab')
    expect(page.locator('.skip-link')).to_be_focused()
    press('Enter')
    expect(page.locator('main')).to_be_focused()
    press('Tab')
    expect(page.locator('.hp-cta').first).to_be_focused()
    page.locator('#consentReject').press('Enter')
    expect(page.locator('main')).to_be_focused()
    search = page.locator('#searchInput')
    search.fill('zzzzzzzz')
    expect(page.locator('.hp-cta').first).to_be_visible()
    press('Enter')
    # The home search covers both directories and stays on the home view.
    expect(page.get_by_role('heading', name='Search results')).to_be_focused()
    expect(page.get_by_role('status')).to_contain_text('0 stores')
    scan('Home search, no results')
    page.locator('#tab-men').press('Enter')
    search.fill('zzzzzzzz')
    press('Enter')
    expect(page.locator('#dirTitle')).to_be_focused()
    expect(page.locator('#storeCount')).to_have_text('0 stores')
    page.locator('#noResults button').press('Enter')
    expect(page.locator('#f-all')).to_be_focused()
    for selector in ['#f-hasTops', '[data-ins="36"]']:
        control = page.locator(selector)
        control.press('Space')
        expect(control).to_have_attribute('aria-pressed', 'true')
    page.locator('#clearBtn').press('Enter')
    expect(page.locator('#f-all')).to_be_focused()
    expect(page.locator('[data-ins="0"]')).to_have_attribute('aria-pressed', 'true')
    favorites = page.locator('.fav-btn')
    for i in range(2):
        button = favorites.nth(i)
        name = button.get_attribute('data-fav-name')
        expect(button).to_have_accessible_name(f'Save {name} to favorites')
        button.press('Space')
        expect(button).to_be_focused()
        expect(button).to_have_attribute('aria-pressed', 'true')
    saved = page.locator('#f-favorites')
    saved.press('Enter')
    expect(favorites).to_have_count(2)
    scan('Saved')
    favorites.first.press('Enter')
    expect(favorites.first).to_be_focused()
    press('Space')
    expect(favorites).to_have_count(0)
    expect(saved).to_be_focused()
    page.locator('#tab-women').press('Enter')
    expect(page.locator('#dirTitle')).to_have_text("Women's Tall")
    expect(page.locator('#tab-women')).to_have_attribute('aria-current', 'page')
    page.go_back()
    expect(saved).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('#dirTitle')).to_be_focused()
    page.goto(ORIGIN + '/resources/')
    page.locator('a.search-wrap').press('Enter')
    expect(search).to_be_focused()
    page.evaluate("() => { Storage.prototype.setItem = () => { throw Error('Storage unavailable') }; }")
    favorites.first.press('Space')
    expect(favorites.first).to_be_focused()
    expect(favorites.first).to_have_attribute('aria-pressed', 'false')
    expect(page.get_by_role('alert')).to_contain_text('Could not update')
    scan('Storage error')


def check_dialog_text(dialog):
    # At low heights some labels start beyond the scrollport. Check that they
    # can be brought fully into view without an overlay covering their center.
    return dialog.evaluate("""dialog => {
        const modal = dialog.querySelector('.modal');
        const initial = modal.scrollTop;
        const box = modal.getBoundingClientRect();
        const hidden = [];
        for (const el of modal.querySelectorAll('h2,.modal-sub,.form-label')) {
            if (!el.getClientRects().length) continue;
            el.scrollIntoView({block: 'center'});
            const r = el.getBoundingClientRect();
            const hit = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2);
            if (r.top < box.top || r.bottom > box.bottom || !el.contains(hit)) {
                hidden.push(el.textContent);
            }
        }
        modal.scrollTop = initial;
        return hidden;
    }""")


def check_form(page, scan, kind, first, invalid, correction):
    page.goto(ORIGIN + '/?modal=' + kind)
    dialog = page.locator('dialog[open]')
    expect(dialog.locator('.modal-close')).to_be_focused()
    opener = page.locator('header [aria-controls="' + dialog.get_attribute('id') + '"]')
    page.keyboard.press('Escape')
    expect(opener).to_be_focused()
    page.keyboard.press('Enter')
    expect(dialog).to_be_visible()
    scan(kind)
    for key in ['Tab'] * 12 + ['Shift+Tab'] * 12:
        page.keyboard.press(key)
        # Native dialogs may also cycle through browser chrome.
        assert page.evaluate("""() => {
            const el = document.activeElement;
            if (el === document.body) return true;
            if (!el.closest('dialog[open]')) return false;
            const box = document.querySelector('dialog[open] .modal').getBoundingClientRect();
            const r = el.getBoundingClientRect();
            return r.top < box.bottom && r.bottom > box.top;
        }"""), (kind, key)
    submit = dialog.locator('.form-submit')
    submit.click()
    expect(page.locator(first)).to_be_focused()
    expect(page.locator(first + 'Error')).to_be_visible()
    page.locator(first).fill('Test')
    page.locator(invalid).fill('invalid')
    submit.click()
    expect(page.locator(invalid)).to_be_focused()
    expect(page.locator(invalid + 'Error')).to_be_visible()
    scan(kind + ' invalid')
    page.locator(invalid).fill(correction)
    for status in [500, 200]:
        page.route('https://formspree.io/**', lambda route: route.fulfill(
            status=status, headers={'Access-Control-Allow-Origin': ORIGIN}, json={}), times=1)
        submit.press('Enter')
        if status == 500:
            expect(dialog.get_by_role('alert')).to_be_focused()
            expect(page.locator(first)).to_have_value('Test')
        else:
            expect(dialog.locator('.form-success')).to_be_focused()
        scan(f'{kind} {status}')
    page.keyboard.press('Escape')
    expect(opener).to_be_focused()


def run(args):
    results, errors = {}, []
    with sync_playwright() as pw:
        browser = pw.firefox.launch() if args.firefox else pw.chromium.launch(executable_path=args.chromium)
        print(browser.browser_type.name, browser.version)
        for width, height in [(1280, 800), (320, 640)]:
            page = browser.new_page(viewport={'width': width, 'height': height})
            page.route('**/*', serve)
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.set_default_timeout(8000)
            page.add_init_script(path=args.axe)

            def scan(state):
                layout(page)
                result = page.evaluate(AXE)
                if page.locator('dialog[open]').count():
                    obscured = check_dialog_text(page.locator('dialog[open]'))
                    assert not obscured, (state, obscured)
                results[f'{width} {state}'] = result
                print(width, state, 'violations', [r['id'] for r in result['violations']],
                      'review', [r['id'] for r in result['review']], flush=True)

            for path in PAGES:
                page.goto(ORIGIN + path)
                expect(page.locator('h1:visible')).to_have_count(1)
                expect(page.locator('main')).to_have_count(1)
                expect(page.locator('#consentBanner')).to_be_visible()
                scan(path)
                if width == 1280:
                    page.set_viewport_size({'width': 640, 'height': 400})
                    layout(page)
                    page.set_viewport_size({'width': width, 'height': height})
                page.add_style_tag(content=SPACING)
                layout(page)
            page.goto(ORIGIN + '/tall-directory.html')
            expect(page.locator('.hp-cta').first).to_be_visible()
            check_directory(page, scan)
            if width == 320:
                page.set_viewport_size({'width': 320, 'height': 256})
            check_form(page, scan, 'submit', '#storeName', '#storeUrl', 'https://example.com/')
            check_form(page, scan, 'feedback', '#feedbackMessage', '#feedbackEmail', 'test@example.com')
            page.route('**/data/stores.json', lambda route: route.fulfill(status=503), times=1)
            page.goto(ORIGIN)
            retry = page.get_by_role('button', name='Try again')
            expect(retry).to_be_visible()
            scan('Directory error')
            retry.press('Enter')
            expect(page.locator('.hp-cta').first).to_be_visible()
            page.context.close()
        browser.close()
    if args.output:
        args.output.write_text(json.dumps(results, indent=2) + '\n')
    failures = {key: r['violations'] for key, r in results.items() if r['violations']}
    if failures or errors:
        raise SystemExit((failures, errors))
    print(f'{len(results)} scans with no violations. Check the review items manually.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--axe', type=Path, default=ROOT / 'node_modules/axe-core/axe.min.js')
    engine = parser.add_mutually_exclusive_group()
    engine.add_argument('--firefox', action='store_true', help='Use Playwright Firefox')
    engine.add_argument('--chromium', help='Use an existing Chromium executable')
    parser.add_argument('--output', type=Path, help='Save a JSON summary')
    run(parser.parse_args())
