#!/usr/bin/env python3
"""Import named business POIs from an OSM regional .osm.pbf extract.
Requires pyosmium (pip install osmium). No public Overpass API traffic.
Set RAYUS_AUTH_URL and RAYUS_DB_SERVICE_ROLE_KEY locally, never commit keys.
Default cap is 20,000 rows per run; use --dry-run to inspect before uploading.
OSM data remains ODbL: https://www.openstreetmap.org/copyright
"""
import argparse, json, os, re, unicodedata, urllib.request
from urllib.parse import urlparse, parse_qs
import osmium

def clean(s):
    return re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()).strip()

def number(s):
    s=(s or '').strip()
    if not s: return ''
    if '://' in s:
        u=urlparse(s)
        if u.hostname=='wa.me': s=u.path.strip('/')
        elif u.hostname in ('api.whatsapp.com','www.whatsapp.com'): s=parse_qs(u.query).get('phone',[''])[0]
        else: return ''
    s=re.sub(r'[^0-9]','',s)
    if len(s) in (10,11): s='55'+s
    return s if re.fullmatch(r'55[1-9][0-9]{9,10}',s) else ''

def record(obj, typ, lat, lon):
    t=dict(obj.tags)
    name=t.get('name','').strip()
    categories=[t[k] for k in ('shop','office','craft','healthcare','healthcare:speciality','amenity','tourism','leisure','profession') if k in t]
    if not name or not categories or not (-34<=lat<=6 and -74<=lon<=-28): return None
    # Only explicit business contact tags, never infer WhatsApp from an ordinary phone.
    wa=number(t.get('contact:whatsapp') or t.get('whatsapp') or '')
    website=t.get('contact:website') or t.get('website') or ''
    if not wa:
        for field in ('contact:website','website','contact:booking','booking','reservation','contact:reservation','appointment','contact:appointment'):
            value=t.get(field,'')
            u=urlparse(value)
            if u.scheme in ('https','http') and not u.username and not u.password and (u.hostname=='wa.me' or (u.hostname in ('api.whatsapp.com','www.whatsapp.com','web.whatsapp.com','whatsapp.com') and u.path.rstrip('/')=='/send')):
                if u.hostname=='wa.me':
                    raw=u.path.strip('/')
                else:
                    raw=parse_qs(u.query).get('phone',[''])[0]
                if re.fullmatch(r'\+?\d{10,13}',raw):
                    wa=number(raw)
                    if wa: break
    phone=number(t.get('contact:phone') or t.get('phone') or '')
    if not (wa or phone or website): return None
    category=' / '.join(categories)
    return dict(osm_id=f'{typ}/{obj.id}',name=name[:250],category=category[:250],
       search_text=clean(' '.join([name,category,t.get('description',''),t.get('service','')]))[:1000],
       latitude=lat,longitude=lon,city=t.get('addr:city','')[:120],uf=t.get('addr:state','')[:50],
       address=', '.join(filter(None,[t.get('addr:street'),t.get('addr:housenumber'),t.get('addr:suburb')]))[:300],
       phone=phone,whatsapp=wa,website=website[:500] if website.startswith(('https://','http://')) else '')

class Importer(osmium.SimpleHandler):
    def __init__(self,args):
        super().__init__(); self.args=args; self.rows=[]; self.count=0; self.wa=0
    def add(self,row):
        if not row or self.count>=self.args.limit: return
        if not row['whatsapp'] and not self.args.include_other_contacts: return
        self.rows.append(row); self.count+=1; self.wa+=bool(row['whatsapp'])
        if len(self.rows)>=250: self.flush()
    def node(self,n):
        if n.location.valid(): self.add(record(n,'node',n.location.lat,n.location.lon))
    def way(self,w):
        if not w.tags.get('name') or self.count>=self.args.limit: return
        locations=[(n.location.lat,n.location.lon) for n in w.nodes if n.location.valid()]
        if locations: self.add(record(w,'way',sum(x[0] for x in locations)/len(locations),sum(x[1] for x in locations)/len(locations)))
    def flush(self):
        if not self.rows: return
        if self.args.output:
            with open(self.args.output,'a',encoding='utf-8') as f:
                for row in self.rows: f.write(json.dumps(row,ensure_ascii=False)+'\n')
        elif not self.args.dry_run:
            key=os.environ['RAYUS_DB_SERVICE_ROLE_KEY']; base=os.environ['RAYUS_AUTH_URL'].rstrip('/')
            req=urllib.request.Request(base+'/rest/v1/rayus_osm_business?on_conflict=osm_id',data=json.dumps(self.rows).encode(),headers={'apikey':key,'Authorization':'Bearer '+key,'Content-Type':'application/json','Prefer':'resolution=merge-duplicates,return=minimal'},method='POST')
            with urllib.request.urlopen(req,timeout=60) as r: pass
        self.rows=[]
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('pbf');p.add_argument('--limit',type=int,default=20000);p.add_argument('--dry-run',action='store_true');p.add_argument('--output',help='Export NDJSON locally instead of uploading');p.add_argument('--include-other-contacts',action='store_true');a=p.parse_args()
    if not 1<=a.limit<=100000: p.error('limit must be 1..100000')
    if a.output:
        with open(a.output,'w',encoding='utf-8'): pass
    i=Importer(a);i.apply_file(a.pbf,locations=True);i.flush()
    print(json.dumps({'rows':i.count,'explicit_whatsapp':i.wa,'dry_run':a.dry_run}))
