#!/usr/bin/env python3
"""Import a reviewed, permission-compatible manifest of BUSINESS WhatsApp channels.
No paid API or automatic web scraping. Operator supplies authorized sources and
coordinates; an optional locally saved HTML page can supply explicit WhatsApp links.
Never import private numbers, infer WhatsApp from telephone, or bypass access controls.
Default is dry-run. Set RAYUS_AUTH_URL and RAYUS_DB_SERVICE_ROLE_KEY locally for --apply.
"""
import argparse, datetime, hashlib, html, json, math, os, re, unicodedata, urllib.request
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse, parse_qs

KINDS={'official_site','open_directory','commercial_profile','business_submission'}
def clean(s):
    return re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()).strip()
def number(s):
    d=re.sub(r'\D','',str(s))
    if len(d) in (10,11): d='55'+d
    return d if re.fullmatch(r'55[1-9]\d(?:[2-5]\d{7}|9\d{8})',d) else ''
def https(s):
    u=urlparse(s)
    return bool(u.scheme=='https' and u.hostname and not u.username and not u.password and len(s)<=1000)
class Links(HTMLParser):
    def __init__(self): super().__init__();self.numbers=set()
    def handle_starttag(self,tag,attrs):
        if tag!='a':return
        href=dict(attrs).get('href') or ''
        u=urlparse(html.unescape(href))
        if u.scheme not in ('https','http') or u.username or u.password:return
        if u.hostname=='wa.me': raw=u.path.strip('/')
        elif u.hostname in ('api.whatsapp.com','web.whatsapp.com') and u.path.rstrip('/')=='/send': raw=parse_qs(u.query).get('phone',[''])[0]
        else:return
        if not re.fullmatch(r'\+?\d{10,13}',raw):return
        n=number(raw)
        if n:self.numbers.add(n)

def record(d,root):
    for k in ('name','activity','city','uf','source_url','reuse_basis','reviewed_at','source_kind'):
        if not isinstance(d.get(k),str) or not d[k].strip():raise ValueError('Missing '+k)
    if d['source_kind'] not in KINDS or not https(d['source_url']) or d.get('commercial_channel_reviewed') is not True:raise ValueError('Unreviewed source')
    if not re.fullmatch(r'[A-Z]{2}',d['uf']):raise ValueError('UF')
    lat,lon=float(d['latitude']),float(d['longitude'])
    if not (-34<=lat<=6 and -74<=lon<=-28):raise ValueError('Coordinates')
    reviewed=datetime.datetime.fromisoformat(d['reviewed_at'].replace('Z','+00:00'))
    now=datetime.datetime.now(datetime.timezone.utc)
    if reviewed.tzinfo is None or not now-datetime.timedelta(days=180)<=reviewed<=now:raise ValueError('Review date')
    n=number(d.get('whatsapp',''))
    if not n:raise ValueError('Explicit reviewed WhatsApp required')
    if d.get('html_file'):
        p=(root/d['html_file']).resolve()
        if not p.is_relative_to(root) or p.stat().st_size>2_000_000:raise ValueError('Snapshot bounds')
        parser=Links();parser.feed(p.read_text(encoding='utf-8'))
        if n not in parser.numbers:raise ValueError('Number not in explicit links')
    cnpj=str(d.get('cnpj',''))
    if cnpj and not re.fullmatch(r'\d{14}',cnpj):raise ValueError('CNPJ')
    website=str(d.get('website',''))
    if website and not https(website):raise ValueError('Website')
    if len(d['name'])>250:raise ValueError('Name length')
    key=hashlib.sha256('|'.join([d['name'],d['city'],d['uf'],n]).encode()).hexdigest()
    return dict(id=key,name=d['name'],activity=d['activity'][:250],search_text=clean(d['name']+' '+d['activity']),city=d['city'][:120],uf=d['uf'],latitude=lat,longitude=lon,address=str(d.get('address',''))[:300],cnpj=cnpj,whatsapp=n,source_kind=d['source_kind'],source_url=d['source_url'],reuse_basis=d['reuse_basis'][:1000],website=website,reviewed_at=reviewed.isoformat())
def upload(rows):
    key=os.environ['RAYUS_DB_SERVICE_ROLE_KEY']
    base=os.environ['RAYUS_AUTH_URL'].rstrip('/')
    if not https(base):raise ValueError('HTTPS database URL required')
    req=urllib.request.Request(base+'/rest/v1/rayus_public_business_contacts?on_conflict=id',data=json.dumps(rows).encode(),method='POST',headers={'apikey':key,'Authorization':'Bearer '+key,'Content-Type':'application/json','Prefer':'resolution=merge-duplicates,return=minimal'})
    with urllib.request.urlopen(req,timeout=45):pass

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('manifest',type=Path);p.add_argument('--apply',action='store_true');p.add_argument('--limit',type=int,default=1000);a=p.parse_args()
    if not 1<=a.limit<=10000:p.error('limit must be 1..10000')
    root=a.manifest.resolve().parent;rows={}
    with a.manifest.open(encoding='utf-8') as f:
        for i,line in enumerate(f,1):
            if not line.strip():continue
            if i>10000:raise ValueError('Manifest exceeds limit')
            try:r=record(json.loads(line),root)
            except Exception as e:raise ValueError('Invalid manifest row '+str(i)+': '+type(e).__name__) from None
            rows[r['id']]=r
            if len(rows)>=a.limit:break
    values=list(rows.values())
    if a.apply:
        for i in range(0,len(values),100):upload(values[i:i+100])
    print(json.dumps({'reviewed_records':len(values),'dry_run':not a.apply}))
