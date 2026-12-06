#!/usr/bin/env python3
"""Stream open, licensed commercial place listings for an exact geographic circle.
No CNPJ filter or niche whitelist. The input is an official Overture GeoJSON sequence.
Keeps only public contact-bearing place listings, never infers WhatsApp from a phone.
"""
import argparse, collections, json, math, re, sys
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
    p.add_argument('--max-rows',type=int,default=100000);p.add_argument('--output',type=Path,required=True)
    a=p.parse_args()
    if not (-34<=a.lat<=6 and -74<=a.lon<=-28 and 1<=a.radius<=200 and 1<=a.max_rows<=100000):p.error('Invalid region or import bound')
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}\.\d+',a.release):p.error('Invalid release')
    seen=set();categories=collections.Counter();eligible=0;whatsapp=0;truncated=False
    with a.output.open('w',encoding='utf-8') as out:
        for line in sys.stdin:
            if not line.strip():continue
            try:r=record(json.loads(line.lstrip('\x1e \t')),a.release)
            except (TypeError,ValueError,KeyError,AttributeError,OverflowError):continue
            if not r or distance(a.lat,a.lon,r['latitude'],r['longitude'])>a.radius or r['id'] in seen:continue
            # Exclude residential/private address records and purely geographic features.
            if re.search(r'\b(private residence|private home|residential address|geographic feature|natural feature)\b',r['search_text']):continue
            if eligible>=a.max_rows:truncated=True;continue
            seen.add(r['id']);eligible+=1;whatsapp+=bool(r['whatsapp_numbers'])
            categories[r['category'].split(' / ')[0]]+=1
            out.write(json.dumps(r,ensure_ascii=False)+'\n')
    print(json.dumps({'eligible':eligible,'explicit_whatsapp':whatsapp,'categories':len(categories),'truncated':truncated,'radius_km':a.radius,'release':a.release}))
if __name__=='__main__':main()
