#!/usr/bin/env python3
"""Refresh the server-only, country-sharded GeoNames snapshot. No API keys.
Downloads into a temporary directory; generated source hashes/HTTP dates are
recorded in the manifest. Never reads Supabase, photographs, GPS or credentials.
"""
import argparse, re, datetime, gzip, hashlib, io, json, math, pathlib, subprocess, tempfile, zipfile
BASE = 'https://download.geonames.org/export/dump/'
ROOT = pathlib.Path(__file__).resolve().parents[1] / 'data/geography'
ROOT.mkdir(parents=True, exist_ok=True)
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--source-directory',type=pathlib.Path,help='Read pre-downloaded source files here when present; missing files still download over HTTPS.')
args=parser.parse_args()
sources = []
# Deliberately selected country extracts, not allCountries or all feature classes.
SUPPLEMENTS = ('GB','MY','VN','GU','HK','US','AU','JP')
NATURAL_CODES = {
 'L': {'PRK','RESN','RESW','RESF','RGN'},
 'T': {'ISL','ISLS','MT','MTS','PK','PKS','HLLS','VAL','VALS','CNYN','PLAT','CAPE','CLF','RK','VLC'},
 'S': {'CAVE'},
 'H': {'LK','LKS','LKC','LKSC','FLLS','BAY','LGN'},
}

def download(name):
    cached=args.source_directory/name if args.source_directory else None
    if cached and cached.is_file():
        data=cached.read_bytes()
        sources.append({'file':name,'url':BASE+name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'lastModified':None})
        print(name,len(data),'local source',flush=True)
        return data
    with tempfile.TemporaryDirectory() as temporary:
        target=pathlib.Path(temporary)
        subprocess.run(['curl','--fail','--location','--retry','2','--connect-timeout','20','--max-time','1200','--silent','--show-error','--dump-header',str(target/'headers'),'-o',str(target/'data'),BASE+name],check=True)
        data=(target/'data').read_bytes()
        if cached:
            cached.parent.mkdir(parents=True,exist_ok=True)
            cached.write_bytes(data)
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
for group,codes in NATURAL_CODES.items():
    for code in codes:
        if group+'.'+code not in features: raise ValueError('Unknown selected feature code: '+group+'.'+code)
records = {}
def add(line, supplement=False):
    row=line.rstrip('\n').split('\t')
    if len(row)<19 or not row[8]: return
    # Country supplements supply island/region/territory/admin features absent
    # from the population-threshold dataset, never fabricated coordinates.
    if supplement:
        administrative=row[6]=='A' and (row[8] in {'GB','MY','VN','GU','HK'} or row[7] in {'ADM1','ADM2','PCLI','PCLD','TERR'})
        if not (administrative or row[7] in NATURAL_CODES.get(row[6], set())): return
        # GeoNames PRK also includes thousands of neighbourhood/playground parks.
        # Keep protected/scenic parks by generic designation, never destination IDs.
        if row[6]=='L' and row[7]=='PRK' and not re.search(r'\b(national|state|provincial|regional|country|nature|natural|conservation|wilderness|forest|scenic|recreation)\b', ' '.join([row[1],row[2],row[3]]), re.I): return
    latitude,longitude=float(row[4]),float(row[5])
    if not (math.isfinite(latitude) and -90 <= latitude <= 90 and math.isfinite(longitude) and -180 <= longitude <= 180):
        raise ValueError('Invalid GeoNames coordinates for ID '+row[0])
    aliases=list(dict.fromkeys([row[1],row[2],*row[3].split(',')]))
    records[row[0]]={'id':int(row[0]),'name':row[1],'countryCode':row[8],'countryName':countries.get(row[8],row[8]),'region':regions.get(row[8]+'.'+row[10],row[10]),'feature':row[6]+'.'+row[7],'featureName':features.get(row[6]+'.'+row[7],row[7]),'latitude':float(row[4]),'longitude':float(row[5]),'aliases':list(dict.fromkeys(aliases))}
for line in zipped('cities1000'): add(line)
for code in SUPPLEMENTS:
    for line in zipped(code): add(line, True)
shards = {}
for row in records.values(): shards.setdefault(row['countryCode'], []).append(row)
files = []
for code, rows in sorted(shards.items()):
    raw=json.dumps(sorted(rows,key=lambda row:row['id']),ensure_ascii=False,separators=(',',':')).encode()
    encoded=gzip.compress(raw, compresslevel=9, mtime=0)
    filename=code+'.json.gz'; (ROOT/filename).write_bytes(encoded)
    files.append({'country':code,'file':filename,'records':len(rows),'bytes':len(encoded),'jsonBytes':len(raw),'sha256':hashlib.sha256(encoded).hexdigest()})
manifest={'schema':1,'generatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'license':'CC BY 4.0','attribution':'GeoNames — https://www.geonames.org/ — CC BY 4.0. Adapted: selected features, normalized server lookup indexes and country sharding.','base':'cities1000','supplements':list(SUPPLEMENTS),'selectedFeatureCodes':{key:sorted(value) for key,value in NATURAL_CODES.items()},'sources':sources,'countries':files,'records':len(records),'bytes':sum(file['bytes'] for file in files)}
(ROOT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print('Total records:',manifest['records'],'packaged bytes:',manifest['bytes'])
