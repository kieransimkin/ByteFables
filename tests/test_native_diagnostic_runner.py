import importlib.util
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

path = Path(__file__).resolve().parents[1] / 'experiments/mnemonic/run-native-diagnostics.py'
spec = importlib.util.spec_from_file_location('runner', path)
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)


class RunnerTests(unittest.TestCase):
    def test_wrong_archive_and_existing_destination_fail(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / 'bad.zip'
            source.write_bytes(b'not the pinned zip')
            output = root / 'out'
            with self.assertRaisesRegex(ValueError, 'Pinned archive'):
                r.execute(source, output, 'verify')
            self.assertFalse((output / 'run-receipt.json').exists())
            with self.assertRaises(FileExistsError):
                r.execute(source, output, 'verify')

    def test_subprocess_error_does_not_publish_json(self):
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / 'evidence.json'
            with self.assertRaises(subprocess.CalledProcessError):
                r.run_json([sys.executable, '-c', 'print("{}"); raise SystemExit(2)'], target)
            self.assertFalse(target.exists())
            self.assertFalse(target.with_suffix('.tmp').exists())
            self.assertEqual(r.run_json([sys.executable, '-c', 'print("{}")'], target), {})
            self.assertTrue(target.exists())

    def test_verify_mode_never_invokes_node(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / 'source'
            source.mkdir()
            output = root / 'out'
            responses = [{'byteIdenticalScientificFiles': 9}, {'sourceReportSha256': r.REPORT_SHA,
                          'sampleIdentitiesVerified': 32, 'selectionDecisionsVerified': 8}]
            with patch.object(r, 'run_json', side_effect=responses) as run:
                receipt = r.execute(source, output, 'verify', 'not-node')
            self.assertEqual(run.call_count, 2)
            self.assertFalse(receipt['nativeDiagnosticsExecuted'])
            self.assertIsNone(receipt['archiveSha256'])
            self.assertTrue((output / 'run-receipt.json').exists())


if __name__ == '__main__':
    unittest.main()
