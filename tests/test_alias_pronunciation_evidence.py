import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"experiments"/"mnemonic"))
from alias_pronunciation_evidence import supplement_alias_phones, alias_outcomes, pinned_cmu, alias_priority
from build_distinct_palette import select_distinct

def record(phones=(),senses=(),zipf=0):
    return {"phones":{tuple(x.split()) for x in phones},"senses":set(senses),"lemmas":set(),"similar":set(),"zipf":zipf}

class AliasEvidence(unittest.TestCase):
    def test_owner_homophones_exclude_ordinary_words_without_losing_character(self):
        rows={"kandi":record(),"candy":record(["K AE N D IY"],["candy.n.01"],8),
              "flava":record(),"flavour":record(["F L EY V AH"],["flavor.n.01"],8),
              "flavor":record(["F L EY V ER"],["flavor.n.01"],8)}
        owner={"kandi":{"character":"kandi-boom","primary":["K AE N D IY"],"comparisonWords":["candy"]},
               "flava":{"character":"flava-fish","primary":["F L EY V AH"],"screenOnly":["F L EY V ER"],"comparisonWords":["flavour","flavor"]}}
        receipt=supplement_alias_phones(rows,{"kandi":"kandi-boom","flava":"flava-fish"},{},owner)
        for strict in (False,True):
            kept,rejected=select_distinct(rows,rows,strict,alias_priority(rows,{"candy":900,"flavour":1000,"flavor":1000,"kandi":-200,"flava":-200},{"kandi","flava"}))
            self.assertEqual(kept,["flava","kandi"])
            self.assertEqual(rejected["candy"]["with"],"kandi")
            self.assertEqual(rejected["flavor"]["with"],"flava")
            self.assertEqual(rejected["flavour"]["with"],"flava")
            self.assertEqual(alias_outcomes(receipt,kept,rejected)["flava"]["selection"],"retained")
    def test_canonical_semantics_preserve_all_existing_senses_and_missing_phones_fail(self):
        rows={"rewind":record(senses=["rewind.v.01"]),"missing":record(),"ordinary":record(["R IY W AY N D"],["rewind.v.01"])}
        receipt=supplement_alias_phones(rows,{"rewind":"rewind-the-cat","missing":"missing-id"},{"rewind":[["R","IY1","W","AY0","N","D"]]})
        self.assertEqual(rows["rewind"]["senses"],{"rewind.v.01","bass-ben-character:rewind-the-cat"})
        self.assertEqual(rows["rewind"]["phones"],{("R","IY","W","AY","N","D")})
        self.assertFalse(receipt["missing"]["hasPronunciation"])
        kept,rejected=select_distinct(rows,rows,False,{"rewind":100,"missing":100})
        self.assertEqual(kept,["rewind"])
        self.assertEqual(rejected["missing"]["reason"],"missing-evidence")
    def test_pinned_dictionary_has_evidenced_pronunciations(self):
        d,source=pinned_cmu()
        self.assertEqual(source["version"],"1.1.3")
        self.assertTrue(all(d.get(w) for w in ("candy","flavor","carlos","rewind","amen","granny")))
    def test_alias_conflicts_are_not_exempt(self):
        rows={"first":record(),"second":record()}
        supplement_alias_phones(rows,{"first":"a","second":"b"},{"first":[["B","EH1","N"]],"second":[["B","EH0","N"]]})
        kept,rejected=select_distinct(rows,rows,False,{"first":100,"second":100})
        self.assertEqual(len(kept),1)
        self.assertEqual(len(rejected),1)

if __name__=="__main__":
    unittest.main()
