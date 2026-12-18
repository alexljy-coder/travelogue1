#!/usr/bin/env python3
"""Refresh the server-only, country-sharded GeoNames snapshot. No API keys.
Downloads into a temporary directory; generated source hashes/HTTP dates are
recorded in the manifest. Never reads Supabase, photographs, GPS or credentials.
"""
import datetime, gzip, hashlib, io, json, math, pathlib, subprocess, tempfile, zipfile
BASE = 'https://download.geonames.org/export/dump/'
ROOT = pathlib.Path(__file__).resolve().parents[1] / 'data/geography'
ROOT.mkdir(parents=True, exist_ok=True)
sources = []
def download(name):
    with tempfile.TemporaryDirectory() as temporary:
        target=pathlib.Path(temporary)
        subprocess.run(['curl','--fail','--location','--retry','2','--connect-timeout','20','--max-time','240','--silent','--show-error','--dump-header',str(target/'headers'),'-o',str(target/'data'),BASE+name],check=True)
        data=(target/'data').read_bytes()
        headers=(target/'headers').read_text()
        modified=next((line.split(':',1)[1].strip() for line in headers.splitlines() if line.lower().startswith('last-modified:')),None)
        sources.append({'file':name,'url':BASE+name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'lastModified':modified})
    print(name, len(data), flush=True)
    return data

def text(name): return download(name).decode('utf-8')
def zipped(name):
    with zipfile.ZipFile(io.BytesIO(download(name+'.zip'))) as archive:
        yield from io.TextIOWrapper(archive.open(name+'.txt'), encoding='utf-8')
countries = {}
for line in text('countryInfo.txt').splitlines():
    if not line or line.startswith('#'): continue
    row=line.split('\t'); countries[row[0]]=row[4]
regions = {}
for line in text('admin1CodesASCII.txt').splitlines():
    row=line.split('\t'); regions[row[0]]=row[1]
features = {}
for line in text('featureCodes_en.txt').splitlines():
    row=line.split('\t'); features[row[0]]=row[1]
records = {}
def add(line, supplement=False):
    row=line.rstrip('\n').split('\t')
    if len(row)<19 or not row[8]: return
    # Country supplements supply island/region/territory/admin features absent
    # from the population-threshold dataset, never fabricated coordinates.
    if supplement and not (row[6]=='A' or row[7] in ('ISL','ISLS','RGN','HLLS')): return
    latitude,longitude=float(row[4]),float(row[5])
    if not (math.isfinite(latitude) and -90 <= latitude <= 90 and math.isfinite(longitude) and -180 <= longitude <= 180):
        raise ValueError('Invalid GeoNames coordinates for ID '+row[0])
    records[row[0]]={'id':int(row[0]),'name':row[1],'countryCode':row[8],'countryName':countries.get(row[8],row[8]),'region':regions.get(row[8]+'.'+row[10],row[10]),'feature':row[6]+'.'+row[7],'featureName':features.get(row[6]+'.'+row[7],row[7]),'latitude':float(row[4]),'longitude':float(row[5]),'aliases':list(dict.fromkeys([row[1],row[2],*row[3].split(',')]))}
for line in zipped('cities1000'): add(line)
for code in ('GB','MY','VN','GU','HK'):
    for line in zipped(code): add(line, True)
shards = {}
for row in records.values(): shards.setdefault(row['countryCode'], []).append(row)
files = []
for code, rows in sorted(shards.items()):
    raw=json.dumps(sorted(rows,key=lambda row:row['id']),ensure_ascii=False,separators=(',',':')).encode()
    encoded=gzip.compress(raw, compresslevel=9, mtime=0)
    filename=code+'.json.gz'; (ROOT/filename).write_bytes(encoded)
    files.append({'country':code,'file':filename,'records':len(rows),'bytes':len(encoded),'jsonBytes':len(raw),'sha256':hashlib.sha256(encoded).hexdigest()})
manifest={'schema':1,'generatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'license':'CC BY 4.0','attribution':'GeoNames — https://www.geonames.org/ — CC BY 4.0. Adapted: selected features, normalized server lookup indexes and country sharding.','base':'cities1000','supplements':['GB','MY','VN','GU','HK'],'sources':sources,'countries':files,'records':len(records),'bytes':sum(file['bytes'] for file in files)}
(ROOT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print('Total records:',manifest['records'],'packaged bytes:',manifest['bytes'])
