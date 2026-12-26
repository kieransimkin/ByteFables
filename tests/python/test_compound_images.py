import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from build_compound_images import select_group
class CompoundTests(unittest.TestCase):
    def test_separate_modifier_and_head_domains(self):
        mods={"garden":("garden","garden.n.01","noun.location"),"dragon":("dragon","dragon.n.01","noun.animal"),"wood":("wood","wood.n.01","noun.substance"),"lamp":("lamp","lamp.n.01","noun.artifact")}
        heads={"lanterns":("lantern","lantern.n.01","noun.artifact"),"chairs":("chair","chair.n.01","noun.artifact"),"cats":("cat","cat.n.01","noun.animal")}
        roots=lambda s:{"furniture.n.01"} if s=="chair.n.01" else set()
        rule={"modifierClasses":["noun.location"],"headClasses":["noun.artifact"],"headRoots":["furniture.n.01"],"headWords":["lantern"]}
        self.assertEqual(select_group(rule,mods,heads,roots),(["garden"],["chairs","lanterns"]))
        material={"modifierWords":["wood"],"headClasses":["noun.artifact"],"headRoots":["furniture.n.01"]}
        self.assertEqual(select_group(material,mods,heads,roots),(["wood"],["chairs"]))
        theme={"modifierClasses":["noun.animal","noun.location"],"headClasses":["noun.artifact"]}
        self.assertEqual(select_group(theme,mods,heads,roots),(["dragon","garden"],["chairs","lanterns"]))
        fusion={"modifierClasses":["noun.artifact"],"headClasses":["noun.artifact"]}
        self.assertEqual(select_group(fusion,mods,heads,roots),(["lamp"],["chairs","lanterns"]))
    def test_expanded_design_domains_keep_explicit_noun_classes(self):
        mods={"lamp":("lamp","lamp.n.01","noun.artifact"),"rain":("rain","rain.n.01","noun.phenomenon"),"hope":("hope","hope.n.01","noun.feeling")}
        heads={"cats":("cat","cat.n.01","noun.animal"),"trees":("tree","tree.n.01","noun.plant"),"ideas":("idea","idea.n.01","noun.cognition")}
        rule={"modifierClasses":["noun.artifact","noun.phenomenon"],"headClasses":["noun.animal","noun.plant"]}
        self.assertEqual(select_group(rule,mods,heads,lambda s:set()),(["lamp","rain"],["cats","trees"]))
if __name__=="__main__":unittest.main()

