"""Offline Chromium smoke test. All story text and ratings are fabricated."""
import argparse
import copy
import json
from pathlib import Path
import tempfile

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / 'experiments/mnemonic/codec-review.html'
DIMENSIONS = ('grammar', 'coherence', 'absurdity', 'clarity')


def fixture():
    rubric = json.loads((ROOT / 'docs/research-paper/syntaxfable-codec-review-rubric-v1.json').read_bytes())
    return dict(schema='BFL-codec-review-packet/1', rubric=rubric, items=[
        dict(itemId=str(i+1)*64, text=text, ratings=dict.fromkeys(DIMENSIONS))
        for i, text in enumerate(['The teapot dances.\n<img src="https://invalid.example/pixel" onerror="window.bad=true">',
                                  'A small bat watches the moon.', 'A snail races a cloud.'])])


def upload(page, selector, packet):
    page.locator(selector).set_input_files(dict(name='fabricated.json', mimeType='application/json',
                                               buffer=json.dumps(packet).encode()))


def exercise(browser, output, width, height, embedded=False):
    packet = fixture()
    context = browser.new_context(viewport=dict(width=width, height=height), offline=True,
                                  accept_downloads=True, color_scheme='light')
    page = context.new_page()
    errors, network = [], []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('request', lambda req: network.append(req.url) if req.url.startswith(('http:', 'https:')) else None)
    def open_page():
        if embedded:
            page.goto("about:blank")
            page.set_content(PAGE.read_text(encoding="utf-8"))
        else:
            page.goto(PAGE.as_uri())
    open_page()
    expect(page.locator('#review')).to_be_hidden()
    expect(page.locator('#resume')).to_be_disabled()
    upload(page, '#packet', packet)
    expect(page.locator('#status')).to_have_text('Packet loaded. Start reviewing.')
    expect(page.locator('#story')).to_have_text(packet['items'][0]['text'], use_inner_text=False)
    assert page.locator('#story').text_content() == packet['items'][0]['text']
    expect(page.locator('#story img')).to_have_count(0)
    assert not page.evaluate('Boolean(window.bad)')
    assert packet['items'][0]['itemId'] not in page.locator('body').inner_text()
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    expect(page.locator('#prev')).to_be_disabled()
    for dim, index in [('grammar', 5), ('coherence', 4), ('absurdity', 3), ('clarity', 6)]:
        page.locator(f'input[name="{dim}"]').nth(index).check()
    expect(page.locator('#export')).to_have_text('Export response (4/12 entered)')
    assert page.locator('#progress').evaluate('(e)=>e.value') == 1
    page.locator('#next').click()
    expect(page.locator('#position')).to_have_text('Story 2 of 3')
    assert page.locator('#story').evaluate('(e)=>e===document.activeElement')
    page.locator('input[name="grammar"]').nth(2).check()
    page.locator('#prev').click()
    expect(page.locator('input[name="grammar"]').nth(5)).to_be_checked()
    page.locator('#next').click()
    expect(page.locator('input[name="grammar"]').nth(2)).to_be_checked()
    if output:
        page.locator('#story').scroll_into_view_if_needed()
        page.screenshot(path=str(output / f'fabricated-{width}.png'), full_page=True, animations='disabled')
    with page.expect_download() as download:
        page.locator('#export').click()
    with tempfile.TemporaryDirectory() as tmp:
        file = Path(tmp) / 'response.json'
        download.value.save_as(file)
        actual = json.loads(file.read_bytes())
    expected = copy.deepcopy(packet)
    expected['items'][0]['ratings'] = dict(grammar=5, coherence=4, absurdity=3, clarity='uncertain')
    expected['items'][1]['ratings']['grammar'] = 2
    assert actual == expected
    open_page()
    upload(page, '#packet', packet)
    expect(page.locator('#status')).to_have_text('Packet loaded. Start reviewing.')
    altered = copy.deepcopy(actual)
    altered['items'][0]['text'] += ' changed'
    upload(page, '#resume', altered)
    expect(page.locator('#status')).to_have_text('Response is not from this exact packet')
    expect(page.locator('#export')).to_have_text('Export response (0/12 entered)')
    upload(page, '#resume', actual)
    expect(page.locator('#status')).to_have_text('Saved response loaded.')
    expect(page.locator('#position')).to_have_text('Story 2 of 3')
    expect(page.locator('#export')).to_have_text('Export response (5/12 entered)')
    expect(page.locator('input[name="grammar"]').nth(2)).to_be_checked()
    page.locator('#next2').click()
    expect(page.locator('#position')).to_have_text('Story 3 of 3')
    expect(page.locator('#next')).to_be_disabled()
    expect(page.locator('#next2')).to_be_disabled()
    # Verify that changing a rating back to missing preserves that state.
    page.locator('#prev').click()
    page.locator('input[name="grammar"]').nth(0).check()
    expect(page.locator('#export')).to_have_text('Export response (4/12 entered)')
    page.once('dialog', lambda dialog: dialog.dismiss())
    upload(page, '#resume', actual)
    expect(page.locator('#export')).to_have_text('Export response (4/12 entered)')
    assert not errors, errors
    assert not network, network
    context.close()
    return dict(width=width,height=height,roundtrip=True,tamperRejected=True,offline=True,noScriptInjection=True)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--chromium', help='Optional system Chromium executable; otherwise Playwright browser')
    p.add_argument('--output', type=Path)
    p.add_argument('--embedded', action='store_true', help='Test in-memory HTML when local-file navigation is unavailable')
    args = p.parse_args()
    if args.output:
        args.output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        options = dict(headless=True)
        if args.chromium:
            options['executable_path'] = args.chromium
        browser = pw.chromium.launch(**options)
        result = dict(schema='BFL-codec-review-browser-fixture/1', browserVersion=browser.version,
                      syntheticOnly=True, launchMode='embedded' if args.embedded else 'file', viewports=[exercise(browser,args.output,w,h,args.embedded) for w,h in [(1280,900),(390,844)]])
        browser.close()
    if args.output:
        (args.output/'receipt.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))


if __name__ == '__main__':
    main()
