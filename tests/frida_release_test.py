import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

SPEC = importlib.util.spec_from_file_location('frida_release', Path(__file__).resolve().parents[1] / 'tools/frida_release.py')
frida = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(frida)

class FridaReleaseTests(unittest.TestCase):
    def test_exact_pinned_bytes_required(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / 'source.xlsx'
            source.write_bytes(b'synthetic test bytes')
            lock = {'file': {'bytes': source.stat().st_size, 'sha256': frida.digest(source), 'figshare_md5': frida.digest(source, 'md5')}}
            frida.verify_file(source, lock)
            source.write_bytes(b'Synthetic test bytes')
            with self.assertRaises(frida.ReleaseError):
                frida.verify_file(source, lock)

    def test_unknown_header_or_units_stop(self):
        expected = {'sheets': {'Parameter': {'headerRows': [['ParameterID', 'Unit']] }}, 'parameters': [{'parameterId': '356', 'unit': 'kcal/100 g'}]}
        frida.verify_schema(expected, expected)
        changed = json.loads(json.dumps(expected))
        changed['sheets']['Parameter']['headerRows'][0][0] = 'new schema'
        with self.assertRaises(frida.ReleaseError):
            frida.verify_schema(changed, expected)
        changed = json.loads(json.dumps(expected))
        changed['parameters'][0]['unit'] = 'kJ/100g'
        with self.assertRaises(frida.ReleaseError):
            frida.verify_schema(changed, expected)

    def test_lock_never_authorizes_production_or_pdf_distribution(self):
        lock = json.loads(frida.DEFAULT_LOCK.read_text(encoding='utf-8'))
        self.assertEqual(lock['articleVersion'], 1)
        self.assertEqual(lock['file']['id'], 65016537)
        self.assertFalse(lock['productionActivated'])
        self.assertFalse(lock['documentation']['redistributed'])
        schema = json.loads((frida.DEFAULT_LOCK.parent / lock['schema']).read_text(encoding='utf-8'))
        self.assertEqual(set(schema['sheets']), {'Readme', 'Data_Table', 'Data_Normalised', 'Food', 'FoodGroup', 'Parameter', 'Source'})
        observed = {p['parameterId']: p for p in schema['parameters']}
        self.assertEqual(observed['356']['unit'], 'kcal/100 g')
        self.assertNotEqual(observed['170']['name'], observed['172']['name'])
        self.assertTrue(schema['sheets']['Readme']['datasetCcBy4'])

if __name__ == '__main__':
    unittest.main()
