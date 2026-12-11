"""Reproducible raw-only source assistance for ChatGPT request7620300009."""
import csv,hashlib,json,sys,zipfile,subprocess
from datetime import datetime,timezone
from pathlib import Path
from frida_review_extract import rows,raw,PARAMETERS
root=Path(__file__).resolve().parents[1]
review=root/'review'
request=json.loads((review/'produce-69-request.json').read_text(encoding='utf-8-sig'))
ids=set(request['foodIds'])
assert len(ids)==len(request['foodIds'])==69
helper=(root/'tools/frida_review_extract.py').read_bytes().replace(b'\r\n',b'\n')
blob=hashlib.sha1(b'blob '+str(len(helper)).encode()+b'\0'+helper).hexdigest()
assert blob=='c3dd6de3d199fce4ab766ef3a019b4817fba67c8',blob
source=root.parent/'frida-download-20261210/FCDB_6.1_Dataset.xlsx'
output=review/'fcdb-produce-69-candidates.json'
args=[sys.executable,str(root/'tools/frida_review_extract.py'),'--file',str(source),'--output',str(output)]
for fid in sorted(ids,key=int):args+=['--food-id',fid]
if '--reuse-extract' not in sys.argv:subprocess.run(args,check=True)
data=json.loads(output.read_text(encoding='utf-8'))
assert {f['foodId'] for f in data['foods']}==ids
assert all(f['approvedBasis'] is None and f['densityGramPerMl'] is None and f['edibleGramPerPiece'] is None for f in data['foods'])
metadata={'status':'Raw source metadata; no edible/drained basis, conversion or catalog approval','sourceSha256':data['sourceSha256'],'request':request,'foodHeaders':[],'foods':[],'parameters':[],'sources':[],'tableHeaders':[],'normalizedHeaders':[],'sourceHeaders':[],'parameterHeaders':[],'readme':[]}
source_ids=set()
for food in data['foods']:
 for n in food['normalized']:
  value=(n['cells'].get('M') or {}).get('raw')
  if value is not None:source_ids.update(x.strip() for x in str(value).replace(';',',').split(',') if x.strip())
with zipfile.ZipFile(source) as archive:
 for sheet,key,header in [('Food','foods','foodHeaders'),('Parameter','parameters','parameterHeaders'),('Source','sources','sourceHeaders'),('Data_Table',None,'tableHeaders'),('Data_Normalised',None,'normalizedHeaders'),('Readme','readme',None)]:
  for number,row in rows(archive,sheet):
   entry={'row':number,'cells':row}
   if header and number<=(4 if sheet=='Data_Table' else 1):metadata[header].append(entry)
   if key is None and number>(4 if sheet=='Data_Table' else 1):break
   if key and (sheet=='Readme' or sheet=='Food' and raw(row,'C') in ids or sheet=='Parameter' and raw(row,'E') in PARAMETERS or sheet=='Source' and raw(row,'A') in source_ids):metadata[key].append(entry)
metadata.update(release=data['release'],doi=data['doi'],license=data['license'])
metaout=review/'fcdb-produce-69-metadata.json';metaout.write_text(json.dumps(metadata,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
assert len(metadata['foods'])==69
assert len(metadata['parameters'])==5
units={raw(x['cells'],'E'):raw(x['cells'],'C') for x in metadata['parameters']}
# Retain literal cells/qualifiers; no numeric normalization or interpretation.
differences=[];count=0
with (review/'fcdb-produce-69-review.tsv').open('w',encoding='utf-8',newline='') as stream:
 writer=csv.writer(stream,delimiter='\t');writer.writerow(['foodId','foodName','parameterId','parameter','tableRaw','tableCell','normalizedRaw','normalizedCell','rawSourceIds','sourceFood','unitRaw'])
 for food in data['foods']:
  assert len(food['normalized'])==5
  for n in food['normalized']:
   pid=n['parameterId'];cell=n['cells'].get('H') or {};table=food['table'][pid]
   if table['raw']!=cell.get('raw'):differences.append({'foodId':food['foodId'],'parameterId':pid,'table':table,'normalized':cell})
   writer.writerow([food['foodId'],food['nameDa']['raw'],pid,PARAMETERS[pid],table['raw'],table['cell'],cell.get('raw'),cell.get('cell'),(n['cells'].get('M') or {}).get('raw'),(n['cells'].get('N') or {}).get('raw'),units.get(pid)])
   count+=1
assert count==345
outputs=[output,metaout,review/'fcdb-produce-69-review.tsv']
manifest={'verifiedAt':datetime.now(timezone.utc).isoformat(),'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sourceMd5':hashlib.md5(source.read_bytes()).hexdigest(),'sourceBytes':source.stat().st_size,'extractorGitBlob':blob,'request':request,'foodCount':69,'rawParameterRows':count,'literalTableNormalizedDifferences':differences,'sourceIdsMentioned':sorted(source_ids),'sourceRowsFound':len(metadata['sources']),'basisApproved':False,'productionActivated':False,'license':data['license'],'doi':data['doi'],'outputs':{p.name:{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in outputs}}
assert manifest['sourceSha256']=='aba52ade9dd75f085954ca5561f001efb58e4b37d412b135622fd34d77f45c09'
(review/'fcdb-produce-69-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(json.dumps({k:manifest[k] for k in ['foodCount','rawParameterRows','literalTableNormalizedDifferences','sourceIdsMentioned','sourceRowsFound','sourceSha256']}))
