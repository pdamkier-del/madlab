"""Pinned DTU FCDB source ingestion. No catalog/nutrient activation. Stdlib only."""
import argparse
import hashlib
import json
from pathlib import Path
import sys
import urllib.request
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_LOCK = ROOT / 'research/releases/fcdb-6.1.lock.json'
NS = {'x': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
REL = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'

class ReleaseError(ValueError):
    pass

def digest(path, algorithm='sha256'):
    h = hashlib.new(algorithm)
    with Path(path).open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()

def verify_file(path, lock):
    if Path(path).stat().st_size != lock['file']['bytes'] or digest(path) != lock['file']['sha256']:
        raise ReleaseError('Source bytes/SHA-256 differ from the pinned DTU release. Stop; review a new lock explicitly.')
    if digest(path, 'md5') != lock['file']['figshare_md5']:
        raise ReleaseError('Source differs from Figshare metadata MD5.')

def inspect_workbook(path):
    result = {'sheets': {}, 'parameters': []}
    with zipfile.ZipFile(path) as archive:
        strings = [''.join(t.itertext()) for t in ET.fromstring(archive.read('xl/sharedStrings.xml')).findall('x:si', NS)]
        relationships = {r.attrib['Id']: r.attrib['Target'] for r in ET.fromstring(archive.read('xl/_rels/workbook.xml.rels'))}
        sheets = ET.fromstring(archive.read('xl/workbook.xml')).findall('x:sheets/x:sheet', NS)
        for sheet in sheets:
            name = sheet.attrib['name']
            target = relationships[sheet.attrib[REL]]
            target = 'xl/' + target if not target.startswith('/') else target.lstrip('/')
            rows, headers, counts, readme = 0, [], {}, {}
            with archive.open(target) as stream:
                for _, row in ET.iterparse(stream, events=('end',)):
                    if row.tag != '{' + NS['x'] + '}row':
                        continue
                    cells = []
                    for cell in row.findall('x:c', NS):
                        kind = cell.get('t', 'n')
                        value = cell.findtext('x:v', default='', namespaces=NS)
                        if kind == 's':
                            value = strings[int(value)] if value else ''
                        elif kind == 'inlineStr':
                            value = ''.join(cell.find('x:is', NS).itertext())
                        if cell.find('x:f', NS) is not None:
                            raise ReleaseError('Unexpected formula in source; cached formula values are not accepted.')
                        cells.append([cell.get('r'), value, kind])
                        counts[kind] = counts.get(kind, 0) + 1
                    rows += 1
                    if rows <= (4 if name == 'Data_Table' else 1):
                        headers.append(cells)
                    if name == 'Readme':
                        readme.update({c[0]: c[1] for c in cells})
                    if name == 'Parameter' and rows > 1:
                        rowmap = {c[0].rstrip('0123456789'): c[1] for c in cells}
                        if rowmap.get('E') in ['356', '359', '218', '317', '141', '172', '318', '170', '168']:
                            result['parameters'].append({'parameterId': rowmap['E'], 'name': rowmap['B'],
                                'unit': rowmap['C'], 'eurofirComponent': rowmap['I'], 'eurofirMatrixUnit': rowmap['K'], 'locator': 'Parameter!A' + str(rows) + ':K' + str(rows)})
                    row.clear()
            info = {'xmlRows': rows, 'headerRows': headers, 'cellTypes': counts}
            if name == 'Readme':
                info['release6_1'] = 'version 6.1' in readme.get('B7', '')
                info['datasetCcBy4'] = 'CC-BY 4.0' in readme.get('B11', '')
                info['releaseDoi'] = 'DTU.32312844' in readme.get('B11', '')
            result['sheets'][name] = info
    return result

def verify_schema(actual, expected):
    if actual != expected:
        raise ReleaseError('Unknown workbook schema/shape/parameter metadata. Stop; never infer or silently update mappings.')

def fetch(lock, directory):
    directory = Path(directory).resolve()
    directory.mkdir(parents=True, exist_ok=True)
    target = directory / lock['file']['name']
    if target.exists():
        verify_file(target, lock)
        return target
    temporary = target.with_suffix(target.suffix + '.part')
    request = urllib.request.Request(lock['file']['download_url'], headers={'User-Agent': 'Madlab-public-research/1.0'})
    try:
        with urllib.request.urlopen(request, timeout=60) as response, temporary.open('wb') as out:
            size = 0
            while block := response.read(1024 * 1024):
                size += len(block)
                if size > lock['file']['bytes']:
                    raise ReleaseError('Download exceeds pinned size.')
                out.write(block)
        verify_file(temporary, lock)
        temporary.replace(target)
    finally:
        temporary.unlink(missing_ok=True)
    return target

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['fetch', 'verify'])
    parser.add_argument('--lock', type=Path, default=DEFAULT_LOCK)
    parser.add_argument('--cache', type=Path, default=ROOT / '.research-cache/frida')
    parser.add_argument('--file', type=Path)
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    lock = json.loads(args.lock.read_text(encoding='utf-8-sig'))
    path = fetch(lock, args.cache) if args.action == 'fetch' else args.file
    if path is None:
        parser.error('verify requires --file')
    verify_file(path, lock)
    actual = inspect_workbook(path)
    expected = json.loads((args.lock.parent / lock['schema']).read_text(encoding='utf-8'))
    verify_schema(actual, expected)
    report = {'release': lock['release'], 'doi': lock['doi'], 'sha256': digest(path),
              'verified': True, 'productionActivated': False,
              'sheets': {name: {'xmlRows': row['xmlRows']} for name, row in actual['sheets'].items()}}
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(report, ensure_ascii=True))

if __name__ == '__main__':
    try:
        main()
    except (ReleaseError, OSError, zipfile.BadZipFile, ET.ParseError, KeyError) as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
