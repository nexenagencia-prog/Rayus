#!/usr/bin/env python3
"""Import a bounded Overture Places GeoJSON export, with no paid API.
Official data: https://docs.overturemaps.org/getting-data/
Example: overturemaps download --bbox=-51.39,-30.10,-50.97,-29.73 --type=place -f geojson -o places.geojson
Use the release actually downloaded. Review geographic scope and data license before applying.
Only commercial place contact fields; ordinary phone numbers are NOT WhatsApp.
No owner/partner records, private numbers, scraping or messaging.
"""
import argparse, json, os, re, unicodedata, urllib.request
from urllib.parse import urlparse, parse_qs
from pathlib import Path

ATTR='https://docs.overturemaps.org/attribution/#places'
ALLOWED={'CDLA-Permissive-2.0','CC0-1.0'}
KNOWN={'meta':'CDLA-Permissive-2.0','microsoft':'CDLA-Permissive-2.0','brightquery':'CDLA-Permissive-2.0','pinmeto':'CDLA-Permissive-2.0','birdeye':'CDLA-Permissive-2.0','dac':'CDLA-Permissive-2.0','krick':'CDLA-Permissive-2.0','renderseo':'CDLA-Permissive-2.0','uberall':'CDLA-Permissive-2.0','opentravel':'CDLA-Permissive-2.0','alltheplaces':'CC0-1.0','overture':'CDLA-Permissive-2.0'}

def clean(s):return re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFKD',str(s)).encode('ascii','ignore').decode().lower()).strip()
def items(x):return x if isinstance(x,list) else []
def num(s):
    d=re.sub(r'\D','',str(s))
    if len(d) in (10,11):d='55'+d
    return d if re.fullmatch(r'55[1-9]\d(?:[2-5]\d{7}|9\d{8})',d) else ''
def direct_wa(s):
    if not isinstance(s,str):return ''
    try:u=urlparse(s)
    except ValueError:return ''
    if u.scheme not in ('https','http') or u.username or u.password:return ''
    if u.hostname in ('wa.me','www.wa.me'):v=u.path.strip('/')
    elif u.hostname in ('api.whatsapp.com','web.whatsapp.com','www.whatsapp.com','whatsapp.com') and u.path.rstrip('/')=='/send':
        values=parse_qs(u.query).get('phone',[])
        v=values[0] if len(values)==1 else ''
    else:return ''
    return num(v) if re.fullmatch(r'\+?\d{10,13}',v) else ''
def safe_url(v):
    if not isinstance(v,str) or len(v)>500:return ''
    try:u=urlparse(v)
    except ValueError:return ''
    return v if u.scheme in ('http','https') and u.hostname and not u.username and not u.password else ''
def record(f,release):
    p=f.get('properties') or {};g=f.get('geometry') or {}
    if g.get('type')!='Point' or p.get('operating_status')=='permanently_closed' or float(p.get('confidence') or 0)<.60:return
    lon,lat=g['coordinates'][:2]
    if not (-34<=lat<=6 and -74<=lon<=-28):return
    source=items(p.get('sources'))
    if not source:return
    licenses=[]
    for z in source:
        lic=z.get('license') or KNOWN.get(str(z.get('dataset','')).lower())
        if lic not in ALLOWED:return
        licenses.append(lic)
    name=str((p.get('names') or {}).get('primary') or '').strip()
    oid=str(p.get('id') or f.get('id') or '')
    tax=p.get('taxonomy') or {};cat=[p.get('basic_category'),tax.get('primary'),*items(tax.get('hierarchy')),*items(tax.get('alternates'))]
    category=' / '.join(dict.fromkeys(str(c).replace('_',' ') for c in cat if isinstance(c,str) and c))
    if not name or not oid or not category:return
    # Prefer physical commercial listings with a published business channel.
    addr=next((a for a in items(p.get('addresses')) if a.get('country')=='BR'),None)
    if not addr:return
    city=str(addr.get('locality') or '')
    uf=str(addr.get('region') or '').removeprefix('BR-')
    if not re.fullmatch(r'[A-Z]{2}',uf):uf=''
    sites=[safe_url(v) for v in items(p.get('websites'))];sites=[v for v in sites if v]
    socials=[safe_url(v) for v in items(p.get('socials'))];socials=[v for v in socials if v]
    wa=list(dict.fromkeys(v for v in map(direct_wa,sites+socials) if v))
    phones=list(dict.fromkeys(v for v in map(num,items(p.get('phones'))) if v))
    mails=[v for v in items(p.get('emails')) if isinstance(v,str) and len(v)<=254 and re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',v)]
    if not (wa or phones or sites or socials or mails):return
    return dict(id=oid[:180],name=name[:250],category=category[:250],search_text=clean(name+' '+category)[:1500],city=city[:120],uf=uf,address=str(addr.get('freeform') or '')[:300],latitude=lat,longitude=lon,phones=phones[:8],whatsapp_numbers=wa[:8],website=next((v for v in sites if not direct_wa(v)),''),email=mails[0] if mails else '',source_url=ATTR,license='CDLA-Permissive-2.0' if 'CDLA-Permissive-2.0' in licenses else 'CC0-1.0',release_id=release,provenance={'sources':source,'socials':socials[:8]})

def upload(batch):
    key=os.environ['RAYUS_DB_SERVICE_ROLE_KEY'];base=os.environ['RAYUS_AUTH_URL'].rstrip('/')
    req=urllib.request.Request(base+'/rest/v1/rayus_open_places?on_conflict=id',data=json.dumps(batch,ensure_ascii=False).encode(),method='POST',headers={'apikey':key,'Authorization':'Bearer '+key,'Content-Type':'application/json','Prefer':'resolution=merge-duplicates,return=minimal'})
    with urllib.request.urlopen(req,timeout=45):pass

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('geojson',type=Path);p.add_argument('--release',required=True);p.add_argument('--limit',type=int,default=2000);p.add_argument('--apply',action='store_true');p.add_argument('--output',type=Path);p.add_argument('--term',action='append',default=[]);a=p.parse_args()
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}\.\d+',a.release) or not 1<=a.limit<=20000:p.error('Invalid release or limit')
    if a.geojson.stat().st_size>200_000_000:p.error('Export a smaller regional subset')
    doc=json.loads(a.geojson.read_text(encoding='utf-8'))
    if doc.get('type')!='FeatureCollection':p.error('GeoJSON FeatureCollection required')
    rows={}
    for f in doc.get('features',[]):
        try:r=record(f,a.release)
        except (TypeError,ValueError,KeyError,AttributeError):continue
        if r and (not a.term or any(' '+clean(t)+' ' in ' '+r['search_text']+' ' for t in a.term)):rows[r['id']]=r
    values=sorted(rows.values(),key=lambda x:(not bool(x['whatsapp_numbers']),x['id']))[:a.limit]
    if a.output:
        with a.output.open('w',encoding='utf-8') as w:
            for r in values:w.write(json.dumps(r,ensure_ascii=False)+'\n')
    if a.apply:
        for i in range(0,len(values),100):upload(values[i:i+100])
    print(json.dumps({'eligible':len(values),'explicit_whatsapp':sum(bool(r['whatsapp_numbers']) for r in values),'applied':a.apply,'release':a.release}))
if __name__=='__main__':main()
