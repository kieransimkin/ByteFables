import importlib.util
import io
import stat
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

path=Path(__file__).resolve().parents[1]/'experiments/mnemonic/import-syntaxfable-review-archive.py'
spec=importlib.util.spec_from_file_location('archive_import',path)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


class ArchiveTests(unittest.TestCase):
    def setUp(self):
        self.members={name:bytes([i+1])*length for i,(name,(_,length)) in enumerate(m.MEMBERS.items())}
        self.hosted={key:m.sha(self.members[name]) for name,(key,_) in m.MEMBERS.items()}

    def zip(self,members=None,extra=None,symlink=None,comment=b''):
        buf=io.BytesIO()
        with zipfile.ZipFile(buf,'w',compression=zipfile.ZIP_DEFLATED) as z:
            z.comment=comment
            for name,data in (self.members if members is None else members).items():
                if name==symlink:
                    info=zipfile.ZipInfo(name)
                    info.create_system=3
                    info.external_attr=(stat.S_IFLNK|0o777)<<16
                    z.writestr(info,data)
                else:
                    z.writestr(name,data)
            if extra:
                z.writestr(*extra)
        return buf.getvalue()

    def test_repacked_member_identity(self):
        original=self.zip()
        repacked=self.zip(comment=b'new container metadata')
        self.assertNotEqual(m.sha(original),m.sha(repacked))
        self.assertEqual(m.read_archive(original,self.hosted),self.members)
        self.assertEqual(m.read_archive(repacked,self.hosted),self.members)

    def test_changed_content_size_and_missing_member(self):
        name=next(iter(self.members))
        for data in (b'X'*len(self.members[name]),b''):
            with self.assertRaises(ValueError):
                m.read_archive(self.zip({**self.members,name:data}),self.hosted)
        incomplete=dict(self.members)
        del incomplete[name]
        with self.assertRaisesRegex(ValueError,'roster'):
            m.read_archive(self.zip(incomplete),self.hosted)

    def test_unsafe_members(self):
        for extra in ('../outside','/absolute','directory/file'):
            with self.assertRaisesRegex(ValueError,'roster'):
                m.read_archive(self.zip(extra=(extra,b'x')),self.hosted)
        with self.assertRaisesRegex(ValueError,'regular files'):
            m.read_archive(self.zip(symlink=next(iter(self.members))),self.hosted)
        with self.assertRaisesRegex(ValueError,'size limit'):
            m.read_archive(b'x'*(m.LIMIT+1),self.hosted)

    def test_duplicate_member_rejected(self):
        name=next(iter(self.members))
        with __import__('warnings').catch_warnings():
            __import__('warnings').simplefilter('ignore',UserWarning)
            raw=self.zip(extra=(name,self.members[name]))
        with self.assertRaisesRegex(ValueError,'roster'):
            m.read_archive(raw,self.hosted)

    def test_fresh_output_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            target=Path(tmp)/'verified'
            m.write_import(target,self.members,{'approvalGranted':False},{'packetGenerated':False})
            self.assertEqual({p.name for p in target.iterdir()},set(self.members)|{
                'review-readiness.json','archive-import-receipt.json'})
            for name,data in self.members.items():
                self.assertEqual((target/name).read_bytes(),data)
            with self.assertRaises(FileExistsError):
                m.write_import(target,self.members,{}, {})
            self.assertEqual((target/next(iter(self.members))).read_bytes(),next(iter(self.members.values())))


if __name__=='__main__':
    unittest.main()
