"""Exercise the generated offline comparison in actual Chromium."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('html',type=Path);p.add_argument('examples',type=Path)
    p.add_argument('output',type=Path)
    a=p.parse_args()
    data=json.loads(a.examples.read_bytes())
    groups={(r['bytes'],r['index'],r['pool']):r for r in data['records']}
    a.output.mkdir(exist_ok=True)
    errors=[];network=[];checks=0
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        context=browser.new_context(accept_downloads=True,offline=True,viewport={'width':1280,'height':900})
        page=context.new_page()
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda r:network.append(r.url) if r.url.startswith(('http:','https:')) else None)
        page.goto(a.html.resolve().as_uri())
        assert page.locator('#digest').inner_text()==sha256(a.examples.read_bytes()).hexdigest()
        assert page.locator('#left option').count()==page.locator('#right option').count()==26
        for (w,i,pool),g in groups.items():
            page.select_option('#width',str(w));page.select_option('#fixture',str(i));page.select_option('#pool',pool)
            for j,left in enumerate(g['profiles']):
                right=g['profiles'][(j+1)%26]
                page.select_option('#left',left['name']);page.select_option('#right',right['name'])
                for side,profile in [('left',left),('right',right)]:
                    card=page.locator('#'+side+'-card')
                    assert card.locator('.story').all_text_contents()==[v['record']['text'] for v in profile['winners']]
                    assert card.locator('code').all_text_contents()==[v['genomeId'] for v in profile['winners']]
                    for k,winner in enumerate(profile['winners']):
                        vals=card.locator('.winner').nth(k).locator('.metric span:nth-child(2)').all_text_contents()
                        expected=[winner['scores'][h] for h in ('coherent','recallDistinctiveness','semanticDistinctiveness','absurd','diligent')]
                        assert len(vals)==5 and all(abs(float(v)-e)<=.00005+1e-12 for v,e in zip(vals,expected,strict=True))
                    checks+=1
                same=[v['genomeId'] for v in left['winners']]==[v['genomeId'] for v in right['winners']]
                assert page.locator('#status').inner_text().startswith('Both priorities select the same' if same else 'The priorities select different')
        page.select_option('#width','32');page.select_option('#fixture','0');page.select_option('#pool','glimmer')
        g=groups[32,0,'glimmer']
        p0=g['profiles'][0]
        page.select_option('#left',p0['name'])
        page.select_option('#right','absurd/coherent/recallDistinctiveness/semanticDistinctiveness/compactness')
        with page.expect_download() as event:
            page.locator('#left-card button').first.click()
        download=event.value
        assert json.loads(Path(download.path()).read_bytes())==p0['winners'][0]['record']
        assert download.suggested_filename.endswith('.json')
        page.screenshot(path=str(a.output/'desktop.png'),full_page=True)
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.screenshot(path=str(a.output/'mobile.png'),full_page=True)
        assert not errors,errors
        assert not network,network
        context.close();browser.close()
    assert checks==416
    (a.output/'browser-receipt.json').write_text(json.dumps(dict(schema='BFL-glimmerfable-public-comparison-browser/1',
      profileCardChecks=checks,downloadMatched=True,networkRequests=network,pageErrors=errors,
      examplesSha256=sha256(a.examples.read_bytes()).hexdigest(),htmlSha256=sha256(a.html.read_bytes()).hexdigest()),indent=2)+'\n')

if __name__=='__main__':
    main()
