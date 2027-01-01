import importlib.util
from pathlib import Path
import unittest
P=Path(__file__).resolve().parents[1]/'experiments/mnemonic/glimmerfable-discourse-diagnostics.py'
spec=importlib.util.spec_from_file_location('diagnostics',P)
d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d)
class Diagnostics(unittest.TestCase):
    def score(self,body):
        return d.diagnose('Kitchen disco needed music. '+body+' The music played.',{'ben','kandi'},{'encouraged','startled'})
    def test_competing_actor_not_automatic_error(self):
        m=self.score('Ben encouraged kandi. They mixed basslines. Mixed basslines. Then ben repaired failed speakers and played music.')
        self.assertEqual((m['pronouns'],m['fragments'],m['competing_pronouns'],m['competing_fragments'],m['repeated_actions'],m['longest_implicit_run']),(1,1,1,0,1,2))
    def test_focus_switch_and_reset(self):
        m=self.score('Ben mixed basslines. Ben mixed rhythms. Kandi mixed basslines. Then ben repaired failed speakers and played music. Kandi mixed basslines.')
        self.assertEqual((m['named_repeats'],m['subject_switches'],m['same_subject_transitions'],m['repeated_actions']),(1,1,1,1))
    def test_missing_binding_rejected(self):
        for body in ['They mixed basslines. Then ben repaired failed speakers and played music.','Ben mixed basslines. Then ben repaired failed speakers and played music. Mixed rhythms.']:
            with self.assertRaisesRegex(ValueError,'Unbound'):self.score(body)
    def test_subordinate_actor_competes(self):
        m=self.score('Ben startled kandi so kandi flinched. Checked speakers. Then ben repaired failed speakers and played music.')
        self.assertEqual(m['competing_fragments'],1)
    def test_empty_action_phases(self):
        m=self.score('Then ben repaired failed speakers and played music.')
        self.assertEqual(m['ordinary_actions'],0)
        self.assertEqual(m['competing_continuations'],0)
if __name__=='__main__':unittest.main()
