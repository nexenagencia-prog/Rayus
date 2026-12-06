#!/usr/bin/env python3
"""Import active business records from official RFB zip files into the Rayus index.
Source: https://arquivos.receitafederal.gov.br/dados/cnpj/dados_abertos_cnpj/
Run locally with Python 3 (standard library only). No API subscription.
Supply municipality code(s) from Municipios.zip and one or more Estabelecimentos*.zip
from the same monthly release. A limit bounds storage; no socios/CPF are imported.
Contact fields are public establishment registration data, not WhatsApp validation.
"""
import argparse, csv, io, json, os, re, unicodedata, urllib.request, zipfile

def clean(s):
    return re.sub(r"[^a-z0-9]+"," ",unicodedata.normalize("NFKD",s).encode("ascii","ignore").decode().lower()).strip()

def rows(path):
    with zipfile.ZipFile(path) as z:
        for name in z.namelist():
            if name.endswith("/"): continue
            with z.open(name) as raw:
                yield from csv.reader(io.TextIOWrapper(raw,encoding="latin-1",newline=""),delimiter=";")

def digits(s): return re.sub(r"\D","",s)
def phone(ddd,num):
    p=digits(ddd)+digits(num)
    return "55"+p if re.fullmatch(r"[1-9]\d(?:[2-5]\d{7}|9\d{8})",p) else ""
def email(s):
    return s if len(s)<=254 and re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+",s) else ""

def upload(batch):
    key=os.environ["RAYUS_DB_SERVICE_ROLE_KEY"]
    base=os.environ["RAYUS_AUTH_URL"].rstrip("/")
    req=urllib.request.Request(base+"/rest/v1/rayus_cnpj_open?on_conflict=cnpj",
        data=json.dumps(batch,ensure_ascii=False).encode(),method="POST",
        headers={"apikey":key,"Authorization":"Bearer "+key,"Content-Type":"application/json","Prefer":"resolution=merge-duplicates,return=minimal"})
    with urllib.request.urlopen(req,timeout=45): pass

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--municipios",required=True)
    p.add_argument("--month",required=True)
    p.add_argument("--uf",required=True)
    p.add_argument("--city",action="append",required=True,help="Exact RFB municipality name; repeat for more cities")
    p.add_argument("--limit",type=int,default=20000)
    p.add_argument("--dry-run",action="store_true")
    p.add_argument("estabelecimentos",nargs="+")
    a=p.parse_args()
    if not re.fullmatch(r"\d{4}-\d{2}",a.month) or not re.fullmatch(r"[A-Z]{2}",a.uf) or not 1<=a.limit<=50000: p.error("Invalid month/UF/limit")
    names={clean(x) for x in a.city}
    towns={r[0]:r[1] for r in rows(a.municipios) if len(r)>=2 and clean(r[1]) in names}
    if not towns: p.error("No matching municipality codes in official file")
    batch=[];count=0;seen=set()
    for path in a.estabelecimentos:
        for r in rows(path):
            if len(r)<30 or r[5]!="02" or r[19]!=a.uf or r[20] not in towns: continue
            cnpj="".join(r[:3]);name=r[4].strip()
            # Without Empresas.zip, never invent a business name.
            if not re.fullmatch(r"\d{14}",cnpj) or not name or cnpj in seen: continue
            phones=" / ".join(dict.fromkeys(x for x in (phone(r[21],r[22]),phone(r[23],r[24])) if x))
            em=email(r[27].strip())
            city=towns[r[20]]
            batch.append(dict(cnpj=cnpj,name=name[:250],city=city,city_key=clean(city),uf=a.uf,
                cnae=r[11],secondary_cnaes=[c for c in r[12].split(",") if re.fullmatch(r"\d{7}",c)],
                search_text=clean(name),address=", ".join(x for x in (" ".join(filter(None,r[13:15])),r[15],r[17]) if x)[:300],
                phone=phones,email=em,dataset_month=a.month))
            seen.add(cnpj);count+=1
            if len(batch)>=250:
                if not a.dry_run: upload(batch)
                batch=[]
            if count>=a.limit: break
        if count>=a.limit: break
    if batch and not a.dry_run: upload(batch)
    print(json.dumps({"eligible_rows":count,"dry_run":a.dry_run,"dataset_month":a.month,"partial":True}))
if __name__=="__main__": main()
