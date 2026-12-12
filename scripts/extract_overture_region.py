#!/usr/bin/env python3
"""Stream open, licensed commercial place listings for an exact geographic circle.
No CNPJ filter or niche whitelist. The input is an official Overture GeoJSON sequence.
Keeps only public contact-bearing place listings, never infers WhatsApp from a phone.
"""
import argparse, collections, json, math, re, sys, sqlite3, tempfile, hashlib
from pathlib import Path
from import_overture_places import record

def distance(lat,lon,a,b):
    x=math.radians(a-lat);y=math.radians(b-lon)
    v=math.sin(x/2)**2+math.cos(math.radians(lat))*math.cos(math.radians(a))*math.sin(y/2)**2
    return 6371*2*math.asin(math.sqrt(min(1,max(0,v))))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--lat',type=float,required=True);p.add_argument('--lon',type=float,required=True)
    p.add_argument('--radius',type=float,default=200);p.add_argument('--release',required=True)
    p.add_argument('--uf',default='');p.add_argument('--max-rows',type=int,default=100000);p.add_argument('--output',type=Path,required=True)
    a=p.parse_args()
    if not (-34<=a.lat<=6 and -74<=a.lon<=-28 and 1<=a.radius<=200 and 1<=a.max_rows<=100000):p.error('Invalid region or import bound')
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}\.\d+',a.release):p.error('Invalid release')
    if a.uf and not re.fullmatch('[A-Z]{2}',a.uf):p.error('Invalid UF')
    categories=collections.Counter();whatsapp=0;eligible=0
    with tempfile.TemporaryDirectory() as tmp:
        db=sqlite3.connect(str(Path(tmp)/'places.sqlite'))
        db.execute('create table candidates(id text primary key, category text, wa integer, phone integer, priority text, payload text)')
        for line in sys.stdin:
            if not line.strip():continue
            try:r=record(json.loads(line.lstrip('\x1e \t')),a.release)
            except (TypeError,ValueError,KeyError,AttributeError,OverflowError):continue
            if not r or not r['uf'] or (a.uf and r['uf']!=a.uf) or distance(a.lat,a.lon,r['latitude'],r['longitude'])>a.radius:continue
            if re.search(r'\b(private residence|private home|residential address|geographic feature|natural feature)\b',r['search_text']):continue
            # Balance detailed categories rather than broad top-level groups to retain rare professions.
            cat=r['category'] or 'unclassified'
            db.execute('insert or ignore into candidates values(?,?,?,?,?,?)',(r['id'],cat,int(bool(r['whatsapp_numbers'])),int(bool(r['phones'])),hashlib.sha256(r['id'].encode()).hexdigest(),json.dumps(r,ensure_ascii=False)))
        db.commit()
        total=db.execute('select count(*) from candidates').fetchone()[0]
        # Round-robin categories before filling with additional records; prioritize actual public channels.
        sql='select category,wa,payload from (select *,row_number() over(partition by category order by wa desc,phone desc,priority) as rn from candidates) order by rn,wa desc,phone desc,priority limit ?'
        with a.output.open('w',encoding='utf-8') as out:
            for cat,wa,payload in db.execute(sql,(a.max_rows,)):
                eligible+=1;whatsapp+=wa;categories[cat]+=1
                out.write(payload+'\n')
        db.close()
    print(json.dumps({'eligible':eligible,'available':total,'explicit_whatsapp':whatsapp,'categories':len(categories),'truncated':total>eligible,'uf':a.uf,'radius_km':a.radius,'release':a.release}))

if __name__=='__main__':main()
