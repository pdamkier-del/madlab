"""Read-only FCDB 6.1 reviewer extract; no approval or production import."""
import argparse
import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
NS = {'x': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
REL = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'
PARAMETERS = {'356': 'kcal', '218': 'protein', '141': 'fat', '172': 'availableCarbs', '168': 'fiber'}


def rows(archive, sheet):
    strings = [''.join(t.itertext()) for t in ET.fromstring(archive.read('xl/sharedStrings.xml')).findall('x:si', NS)]
    rels = {r.attrib['Id']: r.attrib['Target'] for r in ET.fromstring(archive.read('xl/_rels/workbook.xml.rels'))}
    matches = [s for s in ET.fromstring(archive.read('xl/workbook.xml')).findall('x:sheets/x:sheet', NS) if s.attrib['name'] == sheet]
    if len(matches) != 1:
        raise ValueError('Sheet missing or duplicated: ' + sheet)
    target = rels[matches[0].attrib[REL]]
    target = target.lstrip('/') if target.startswith('/') else 'xl/' + target
    with archive.open(target) as stream:
        for _, row in ET.iterparse(stream, events=('end',)):
            if row.tag != '{' + NS['x'] + '}row':
                continue
            out = {}
            for cell in row.findall('x:c', NS):
                if cell.find('x:f', NS) is not None:
                    raise ValueError('Formula in source')
                ref = cell.attrib['r']; col = ref.rstrip('0123456789')
                if col in out:
                    raise ValueError('Duplicate cell: ' + ref)
                kind = cell.get('t', 'n'); value = cell.findtext('x:v', default='', namespaces=NS)
                if kind == 's' and value:
                    value = strings[int(value)]
                elif kind == 'inlineStr':
                    value = ''.join(cell.find('x:is', NS).itertext())
                out[col] = {'cell': sheet + '!' + ref, 'raw': value if value != '' else None, 'type': kind}
            yield int(row.attrib['r']), out
            row.clear()


def raw(row, col):
    return row.get(col, {}).get('raw')


def extract(archive, food_ids):
    names = {}
    for number, row in rows(archive, 'Food'):
        if number == 1:
            continue
        fid = raw(row, 'C')
        if not fid or fid in names:
            raise ValueError('Missing or duplicate FoodID')
        names[fid] = {'foodId': fid, 'nameDa': row.get('A'), 'nameEn': row.get('B'), 'groupDa': row.get('L')}
    if not food_ids:
        return {'mode': 'name-index', 'foods': list(names.values())}
    missing = food_ids - names.keys()
    if missing:
        raise ValueError('Unknown FoodIDs: ' + ', '.join(sorted(missing)))
    selected = {fid: dict(names[fid], table={}, normalized=[], approvedBasis=None, densityGramPerMl=None, edibleGramPerPiece=None) for fid in sorted(food_ids)}
    columns = {}
    seen = set()
    for number, row in rows(archive, 'Data_Table'):
        if number == 4:
            columns = {col: value['raw'] for col, value in row.items() if value['raw'] in PARAMETERS}
            if set(columns.values()) != set(PARAMETERS) or len(columns) != len(PARAMETERS):
                raise ValueError('Parameter header mismatch')
        if number <= 4 or raw(row, 'C') not in selected:
            continue
        fid = raw(row, 'C')
        if fid in seen:
            raise ValueError('Duplicate Data_Table FoodID: ' + fid)
        seen.add(fid)
        selected[fid]['table'] = {pid: row.get(col, {'cell': 'Data_Table!' + col + str(number), 'raw': None, 'type': 'absent'}) for col, pid in columns.items()}
    if seen != food_ids:
        raise ValueError('Missing Data_Table rows')
    for number, row in rows(archive, 'Data_Normalised'):
        fid, pid = raw(row, 'A'), raw(row, 'D')
        if number > 1 and fid in selected and pid in PARAMETERS:
            selected[fid]['normalized'].append({'parameterId': pid, 'cells': {col: row.get(col) for col in ('H', 'I', 'J', 'K', 'L', 'M', 'N')}})
    return {'mode': 'review-extract', 'foods': list(selected.values())}


def main():
    from frida_release import verify_file, inspect_workbook, verify_schema
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--file', type=Path, required=True)
    p.add_argument('--lock', type=Path, default=ROOT / 'research/releases/fcdb-6.1.lock.json')
    p.add_argument('--food-id', action='append', default=[])
    p.add_argument('--output', type=Path, required=True)
    args = p.parse_args()
    if args.output.resolve() == args.file.resolve():
        p.error('Output must not overwrite source workbook')
    lock = json.loads(args.lock.read_text(encoding='utf-8-sig'))
    verify_file(args.file, lock)
    verify_schema(inspect_workbook(args.file), json.loads((args.lock.parent / lock['schema']).read_text(encoding='utf-8-sig')))
    with zipfile.ZipFile(args.file) as archive:
        data = extract(archive, set(args.food_id))
    data.update(release=lock['release'], doi=lock['doi'], sourceSha256=lock['file']['sha256'], license=lock['license'], parameters=PARAMETERS, status='raw candidate evidence; no approval; basis not reviewed; no conversion', productionActivated=False)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
