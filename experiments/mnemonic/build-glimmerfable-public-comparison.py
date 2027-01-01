"""Build a standalone, network-free viewer of checksum-pinned public previews."""
import argparse
from hashlib import sha256
import json
from pathlib import Path

HERE=Path(__file__).resolve().parent
DOC=HERE.parents[1]/'docs/research-paper'
MARKER='__GLIMMERFABLE_DATA__'


def need(ok,message):
    if not ok:
        raise ValueError(message)


def build(raw,ledger,template):
    digest=sha256(raw).hexdigest()
    need(digest==ledger['reportSha256'],'Preview report checksum mismatch')
    data=json.loads(raw)
    need(data['schema']=='BFL-glimmerfable-public-preview-qualification/1' and
         data['liveReportSha256']==ledger['liveReportSha256'] and
         data['selectedModel'] is None and data['humanMemorabilityMeasured'] is False,'Scope')
    need(data['profileChecks']==data['recoveryChecks']==208,'Qualification count')
    need(len(data['records'])==8 and {(r['bytes'],r['index'],r['pool']) for r in data['records']}
         =={(w,i,p) for w in (32,33) for i in (0,31) for p in ('all','glimmer')},'Fixture roster')
    data['reportSha256']=digest
    need(template.count(MARKER)==1,'Template placeholder')
    # HTML parser must never interpret embedded JSON as executable markup.
    encoded=json.dumps(data,ensure_ascii=True,separators=(',',':')).replace('<','\\u003c').replace('>','\\u003e').replace('&','\\u0026')
    return template.replace(MARKER,encoded)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('examples',type=Path)
    p.add_argument('output',type=Path)
    a=p.parse_args()
    ledger=json.loads((DOC/'glimmerfable-public-preview-hosted-v1.json').read_bytes())
    html=build(a.examples.read_bytes(),ledger,(HERE/'glimmerfable-public-comparison.html').read_text())
    with a.output.open('x',encoding='utf-8') as f:
        f.write(html)


if __name__=='__main__':
    main()
