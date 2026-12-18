#!/usr/bin/env python3
"""Refresh the small public Natural Earth map-unit asset; no API key required.
Run with a downloaded v5.1.2 GeoJSON path, or omit to download with curl.
No simplification algorithm is applied to shared borders: Natural Earth's 1:50m
cartographic generalization is retained, with common 0.001° precision rounding.
"""
import datetime, gzip, hashlib, json, pathlib, subprocess, sys, tempfile
URL='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_map_units.geojson'
root=pathlib.Path(__file__).resolve().parents[1]/'public/maps'
root.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as temporary:
    source=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else pathlib.Path(temporary)/'source.geojson'
    if len(sys.argv)==1: subprocess.run(['curl','--fail','--location','--retry','2','--max-time','180',URL,'-o',str(source)],check=True)
    raw=source.read_bytes(); data=json.loads(raw)
    def rounded(coordinates):
        return [rounded(row) for row in coordinates] if isinstance(coordinates[0],list) else [round(value,3) for value in coordinates[:2]]
    features=[]
    for index,feature in enumerate(data['features']):
        props=feature['properties']; code=props['ISO_A2_EH']
        features.append({'type':'Feature','id':index,'properties':{'code':code if len(code)==2 else None,'name':props['NAME']},'geometry':{'type':feature['geometry']['type'],'coordinates':rounded(feature['geometry']['coordinates'])}})
    result=json.dumps({'type':'FeatureCollection','features':features},ensure_ascii=False,separators=(',',':')).encode()
    target=root/'countries-ne50m-v5.1.2.geojson'; target.write_bytes(result)
    (root/'natural-earth-manifest.json').write_text(json.dumps({'source':URL,'version':'5.1.2','generatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'license':'Public domain','sourceBytes':len(raw),'sourceSha256':hashlib.sha256(raw).hexdigest(),'features':len(features),'bytes':len(result),'gzipBytes':len(gzip.compress(result,mtime=0)),'sha256':hashlib.sha256(result).hexdigest(),'adaptations':'Map-unit ISO_A2_EH/name only; rounded common coordinates to 0.001 degrees; retained Natural Earth 1:50m generalization.'},indent=2)+'\n')
    print(len(features),'features;',len(result),'bytes;',len(gzip.compress(result,mtime=0)),'gzip bytes')
