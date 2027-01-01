"""Import only the byte-identical audited public codec-panel research archive.

No reviewer packet, approval, key, rating or private material is created.
"""
import argparse
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import stat
import zipfile

ROOT=Path(__file__).resolve().parents[2]
DOC=ROOT/'docs/research-paper'
LIMIT=8*1024*1024
MEMBERS={
    'syntaxfable-codec-panel.json':('panelSha256',462045),
    'syntaxfable-codec-panel-scores.json':('reportSha256',1035238),
    'syntaxfable-codec-panel-audit.json':('auditSha256',521),
    'syntaxfable-parser-environment.txt':('environmentSha256',875),
}


def need(ok,message):
    if not ok:
        raise ValueError(message)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def read_archive(raw,hosted):
    need(len(raw)<=LIMIT,'Archive size limit')
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        infos=archive.infolist()
        need(len(infos)==len(MEMBERS) and {v.filename for v in infos}==set(MEMBERS),
             'Archive member roster: exact four filenames required')
        result={}
        for info in infos:
            name=info.filename
            digest_key,length=MEMBERS[name]
            mode=stat.S_IFMT(info.external_attr>>16)
            need(not info.is_dir() and mode in (0,stat.S_IFREG) and not(info.flag_bits&1),
                 'Only unencrypted regular files allowed')
            need(info.file_size==length,'Unexpected member size: '+name)
            # Bound decompression by the expected member size.
            with archive.open(info) as f:
                member=f.read(length+1)
                need(len(member)==length and not f.read(1),'Unexpected expanded size: '+name)
            need(sha(member)==hosted[digest_key],'Member digest mismatch: '+name)
            result[name]=member
    return result


def pilot_module():
    spec=importlib.util.spec_from_file_location('review_pilot',
        Path(__file__).with_name('syntaxfable-codec-review-pilot.py'))
    m=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def verify(raw):
    def read(name):
        return json.loads((DOC/name).read_bytes())
    hosted=read('syntaxfable-codec-panel-hosted-v1.json')
    historical=read('syntaxfable-review-readiness-hosted-v1.json')
    members=read_archive(raw,hosted)
    p=pilot_module()
    readiness=p.readiness(members['syntaxfable-codec-panel.json'],
        members['syntaxfable-codec-panel-scores.json'],members['syntaxfable-codec-panel-audit.json'],
        hosted,read('fixed-fitness-panel-results-v1.json'),read('model-catalogue-v1.json'),
        read('syntaxfable-codec-review-rubric-v1.json'),
        (DOC/'syntaxfable-codec-review-analysis-v1.json').read_bytes())
    need(readiness==historical['receipt'],'Historical readiness or protocol changed')
    receipt=dict(schema='BFL-codec-review-public-import/1',
        archiveSha256=sha(raw),originalArchiveMatched=sha(raw)==hosted['artifactSha256'],
        memberSha256={name:sha(data) for name,data in sorted(members.items())},
        sourceArtifactId=hosted['artifactId'],scope=readiness['scope'],
        exactPublicMembersVerified=True,technicalInputsVerified=True,
        approvalGranted=False,packetGenerated=False,ratingsCollected=False)
    return members,readiness,receipt


def write_import(output,members,readiness,receipt):
    # Require a new directory; never overwrite a previous import.
    output.mkdir(mode=0o700,parents=False,exist_ok=False)
    created=[]
    files={**members,
        'review-readiness.json':(json.dumps(readiness,sort_keys=True,indent=2)+'\n').encode(),
        'archive-import-receipt.json':(json.dumps(receipt,sort_keys=True,indent=2)+'\n').encode()}
    try:
        for name,raw in files.items():
            path=output/name
            fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
            created.append(path)
            with os.fdopen(fd,'wb') as f:
                f.write(raw)
    except BaseException:
        for path in reversed(created):
            path.unlink()
        output.rmdir()
        raise


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('archive',type=Path)
    p.add_argument('--output',type=Path,help='Optional new directory; omit for verification only')
    a=p.parse_args()
    with a.archive.open('rb') as f:
        raw=f.read(LIMIT+1)
    members,readiness,receipt=verify(raw)
    if a.output is not None:
        write_import(a.output,members,readiness,receipt)
    print(json.dumps(receipt,sort_keys=True,indent=2))


if __name__=='__main__':
    main()
