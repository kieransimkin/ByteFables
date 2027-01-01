"""Local operator workflow for an approved, score-blind codec review.

No recruitment, network access, automatic authorization, or publication.
Keep the session outside the repository; share only its reviewer directory.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import re
import secrets
import shutil

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
DOC=ROOT/'docs/research-paper'


def load(name,file):
    spec=importlib.util.spec_from_file_location(name,HERE/file)
    m=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


archive=load('review_archive','import-syntaxfable-review-archive.py')
analysis=load('review_analysis','analyze-syntaxfable-codec-review.py')
p=analysis.p


def read(path):
    return json.loads(path.read_bytes())


def write_bytes(path,raw):
    fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,'wb') as f:
        f.write(raw)


def local_session(path):
    path=path.resolve()
    p.need(not path.is_relative_to(ROOT),'Keep review sessions outside the repository')
    return path


def load_inputs(raw):
    members,readiness,_=archive.verify(raw)
    panel=json.loads(members['syntaxfable-codec-panel.json'])
    scores=json.loads(members['syntaxfable-codec-panel-scores.json'])
    rubric=read(DOC/'syntaxfable-codec-review-rubric-v1.json')
    groups=p.select(panel,read(DOC/'fixed-fitness-panel-results-v1.json'),
                    read(DOC/'model-catalogue-v1.json'))
    scope=readiness['scope']
    p.need(scope==p.review_scope(p.sha(members['syntaxfable-codec-panel.json']),rubric,
        p.sha(members['syntaxfable-codec-panel-scores.json']),
        p.sha((DOC/'syntaxfable-codec-review-analysis-v1.json').read_bytes())),
        'Review scope changed')
    return dict(groups=groups,rubric=rubric,scope=scope,scores=scores,
                models=[r['id'] for r in panel['models']])


def build_packet(inputs,key,approval):
    s=inputs['scope']
    return p.make_packet(inputs['groups'],key,s['panelSha256'],inputs['rubric'],approval,
                         s['scoreReportSha256'],s['analysisPlanSha256'])


def prepare(raw,approval,target):
    target=local_session(target)
    inputs=load_inputs(raw)
    # Reject absent or stale approval before generating any key or output.
    p.approval_check(approval,inputs['scope'])
    key=secrets.token_bytes(32)
    packet,manifest=build_packet(inputs,key,approval)
    page=(HERE/'codec-review.html').read_bytes()
    target.mkdir(mode=0o700,parents=False,exist_ok=False)
    try:
        private=target/'private'
        reviewer=target/'reviewer'
        for directory in (private,reviewer,private/'results'):
            directory.mkdir(mode=0o700)
        write_bytes(private/'public-input.zip',raw)
        write_bytes(private/'reviewer-key.bin',key)
        p.private_write(private/'approval.json',approval)
        p.private_write(private/'original-packet.json',packet)
        p.private_write(private/'private-manifest.json',manifest)
        p.private_write(reviewer/'reviewer-packet.json',packet)
        write_bytes(reviewer/'codec-review.html',page)
    except BaseException:
        shutil.rmtree(target)
        raise
    return dict(schema='BFL-codec-review-session-prepared/1',
        items=len(packet['items']),reviewerFiles=['codec-review.html','reviewer-packet.json'],
        ratingsCollected=False,consentVerified=False,
        limitations='Local declared approval only; verify actual approval and consent separately. Share reviewer directory only.')


def analyze_session(target,response_raw,label):
    target=local_session(target)
    p.need(re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_-]{0,63}',label) is not None,'Invalid result label')
    private=target/'private'
    for directory in (private,private/'results'):
        p.need(directory.is_dir() and not directory.is_symlink(),'Invalid private session directory')
    inputs=load_inputs((private/'public-input.zip').read_bytes())
    approval=read(private/'approval.json')
    key=(private/'reviewer-key.bin').read_bytes()
    packet,manifest=build_packet(inputs,key,approval)
    p.need(read(private/'original-packet.json')==packet and
           read(private/'private-manifest.json')==manifest,'Original presentation or mapping changed')
    joined=p.read_packet(json.loads(response_raw),packet,manifest)
    scores=inputs['scores']
    summary=analysis.summarize(joined,scores['rows'],inputs['models'],scores['arms'])
    numeric=sum(analysis.numeric(v) for r in joined for v in r['ratings'].values())
    uncertain=sum(v=='uncertain' for r in joined for v in r['ratings'].values())
    missing=sum(v is None for r in joined for v in r['ratings'].values())
    p.need(numeric+uncertain+missing==320,'Rating accounting')
    scope=inputs['scope']
    result=dict(schema='BFL-codec-review-private-analysis/1',
        panelSha256=scope['panelSha256'],scoreReportSha256=scope['scoreReportSha256'],
        analysisPlanSha256=scope['analysisPlanSha256'],responseSha256=p.sha(response_raw),
        summary=summary,selectedModel=None,humanMemorabilityMeasured=False,
        limitations='Per-reviewer descriptive pilot only; no consent/identity verification, pooling, inference or selection.')
    receipt=dict(schema='BFL-codec-review-session-result/1',scope=scope,
        responseSha256=p.sha(response_raw),numericRatings=numeric,
        uncertainRatings=uncertain,missingRatings=missing,consentVerified=False,
        selectedModel=None,humanMemorabilityMeasured=False)
    output=private/'results'/label
    output.mkdir(mode=0o700,exist_ok=False)
    try:
        write_bytes(output/'response.json',response_raw)
        p.private_write(output/'analysis.json',result)
        p.private_write(output/'receipt.json',receipt)
    except BaseException:
        shutil.rmtree(output)
        raise
    # Do not print private judgments, mappings, scores or per-reviewer statistics.
    return dict(schema='BFL-codec-review-session-complete/1',resultLabel=label,
                privateResultSaved=True,automaticPublication=False)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest='command',required=True)
    create=sub.add_parser('prepare')
    for name in ('archive','approval','session'):
        create.add_argument(name,type=Path)
    finish=sub.add_parser('analyze')
    finish.add_argument('session',type=Path)
    finish.add_argument('response',type=Path)
    finish.add_argument('label')
    args=parser.parse_args()
    if args.command=='prepare':
        with args.archive.open('rb') as f:
            raw=f.read(archive.LIMIT+1)
        result=prepare(raw,read(args.approval),args.session)
    else:
        with args.response.open('rb') as f:
            raw=f.read(2*1024*1024+1)
        p.need(len(raw)<=2*1024*1024,'Response size limit')
        result=analyze_session(args.session,raw,args.label)
    print(json.dumps(result,indent=2,sort_keys=True))


if __name__=='__main__':
    main()
