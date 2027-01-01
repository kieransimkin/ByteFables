import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/syntaxfable-codec-panel.py'
spec=importlib.util.spec_from_file_location('codec_panel',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class CodecPanelTests(unittest.TestCase):
    def fixture(self):
        ids=['base','control','candidate']
        rows=[dict(genomeId=g,bytes=b,index=i,
                   scores={'a':float(i+offset),'constant':0.},
                   historicalProxies={k:i/31 for k in m.PROXIES})
              for offset,g in enumerate(ids) for b in (32,33) for i in range(32)]
        return ids,rows

    def test_paired_widths_and_constant(self):
        ids,rows=self.fixture()
        r=m.summarize(rows,ids,('a','constant'))
        for width in ('32','33'):
            self.assertEqual(r[width]['rows'],96)
            v=r[width]['models']['candidate']['scores']['a']
            self.assertEqual(v['paired']['base'],dict(meanDelta=2.,higher=32,lower=0,tied=0))
            self.assertEqual(v['paired']['control']['meanDelta'],1.)
            self.assertEqual(r[width]['models']['base']['scores']['constant']['paired']['base']['tied'],32)
            self.assertIsNone(r[width]['proxyRankAssociation']['constant']['coherent'])

    def test_full_story_text_only_and_no_text_in_score_report(self):
        panel={'rows':[dict(text='The moon dances.',fixture='32:0')]}
        with patch.object(m.m.f,'cache_features',return_value=[{}]) as cache, \
             patch.object(m.m.g.ab,'extend_cache',side_effect=lambda rows,c:c), \
             patch.object(m.m,'score',return_value={'constant':0.}), \
             patch.object(m,'summarize',return_value={}):
            result=m.evaluate(panel,{},None,[])
        self.assertEqual(cache.call_args.args[0],[('public-codec',0,'The moon dances.')])
        self.assertEqual(result['rows'],[dict(fixture='32:0',scores={'constant':0.})])

    def test_frozen_roster(self):
        self.assertEqual(len(m.ARMS),24)
        self.assertEqual(len(set(m.ARMS)),24)
        with self.assertRaisesRegex(ValueError,'Panel schema'):
            m.validate({'schema':'wrong'},{})


if __name__=='__main__':
    unittest.main()
