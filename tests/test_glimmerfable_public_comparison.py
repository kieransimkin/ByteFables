import importlib.util
import json
from pathlib import Path
from hashlib import sha256
import unittest

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/build-glimmerfable-public-comparison.py'
spec=importlib.util.spec_from_file_location('viewer',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

class ViewerTests(unittest.TestCase):
    def fixture(self):
        d=dict(schema='BFL-glimmerfable-public-preview-qualification/1',
               liveReportSha256='a'*64,selectedModel=None,humanMemorabilityMeasured=False,
               profileChecks=208,recoveryChecks=208,
               records=[dict(bytes=w,index=i,pool=p,text='</script><script>alert(1)</script>&')
                        for w in (32,33) for i in (0,31) for p in ('all','glimmer')])
        raw=json.dumps(d).encode()
        return raw,dict(reportSha256=sha256(raw).hexdigest(),liveReportSha256='a'*64)

    def test_embed_safe_literal_and_exact_identity(self):
        raw,ledger=self.fixture()
        result=m.build(raw,ledger,'<script type="application/json">'+m.MARKER+'</script>')
        payload=result.split('>',1)[1].rsplit('</script>',1)[0]
        self.assertNotIn('<',payload)
        self.assertEqual(json.loads(payload)['records'][0]['text'],'</script><script>alert(1)</script>&')
        self.assertEqual(json.loads(payload)['reportSha256'],ledger['reportSha256'])

    def test_tampered_bytes_and_template_rejected(self):
        raw,ledger=self.fixture()
        with self.assertRaisesRegex(ValueError,'checksum'):
            m.build(raw+b' ',ledger,m.MARKER)
        with self.assertRaisesRegex(ValueError,'placeholder'):
            m.build(raw,ledger,m.MARKER*2)
        with self.assertRaisesRegex(ValueError,'placeholder'):
            m.build(raw,ledger,'')

    def test_scope_and_duplicate_fixtures_rejected_even_if_rehashed(self):
        raw,ledger=self.fixture()
        for kind in ('scope','duplicate'):
            d=json.loads(raw)
            if kind=='scope':d['humanMemorabilityMeasured']=True
            else:d['records'][0]=d['records'][1]
            changed=json.dumps(d).encode()
            with self.assertRaises(ValueError):
                m.build(changed,{**ledger,'reportSha256':sha256(changed).hexdigest()},m.MARKER)

if __name__=='__main__':
    unittest.main()
