import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/"experiments"/"mnemonic"))
from refresh_music_corpus import catalogue,page_record,refresh,CATALOGUES,local_url
class MusicTests(unittest.TestCase):
 def test_future_and_bass_lyrics(self):
  solo='<h2><a href="/new-song/">New Song</a></h2><p>Future · 9 April 2027</p>'
  bass='<a href="/bass-ben/album/"><h3>Album</h3></a><a href="https://evil.example/bass-ben/x/">Bad</a>'
  pages={CATALOGUES["Kieran Simkin"]:solo,CATALOGUES["Bass Ben & Friends"]:bass,
   "https://kieransimkin.co.uk/new-song/":'<h1>New Song</h1><h2>Lyrics</h2><p>Golden lanterns glow.</p><h2>Press</h2><p>unrelated</p>',
   "https://kieransimkin.co.uk/bass-ben/album/":'<h1>Album</h1><h2>Listen and sing along</h2><details><summary>Frogs Lyrics</summary><p>Frogs jump in ponds.</p></details>'}
  result=refresh(pages.__getitem__)
  self.assertEqual(result["pagesDiscovered"],2);self.assertFalse(result["errors"])
  s=next(p for p in result["pages"] if p["artist"]=="Kieran Simkin")
  self.assertTrue(s["forthcomingLabel"]);self.assertIn("lanterns",s["lyricWords"]);self.assertNotIn("unrelated",s["lyricWords"])
  b=next(p for p in result["pages"] if p["artist"]=="Bass Ben & Friends")
  self.assertEqual(b["tracks"][0]["title"],"Frogs");self.assertIn("ponds",b["lyricWords"])
  self.assertIsNone(local_url("https://evil.example/",CATALOGUES["Kieran Simkin"]))
if __name__=="__main__":unittest.main()
