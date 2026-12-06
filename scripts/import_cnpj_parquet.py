#!/usr/bin/env python3
"""Load a bounded CNPJ snapshot from local Parquet files, independently of maps.
Data: Receita Federal (via the public CNPJ Aberto Parquet mirror).
Install duckdb locally; use --apply only within database storage limits.
No external API subscription, no owner/partner fields, no inferred WhatsApp.
"""
import argparse, json, re
from import_cnpj import clean, phone, email, upload

def main():
    import duckdb
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--month',required=True)
    p.add_argument('--uf',required=True)
    p.add_argument('--municipality',action='append',required=True,help='RFB municipality code=official name (repeat)')
    p.add_argument('--cnae',action='append',default=[],help='Optional seven-digit primary or secondary CNAE; repeat')
    p.add_argument('--limit',type=int,default=1000)
    p.add_argument('--apply',action='store_true')
    p.add_argument('parquet',nargs='+',help='Local estabelecimento Parquet files from the same month')
    a=p.parse_args()
    if not re.fullmatch(r'\d{4}-\d{2}',a.month) or not re.fullmatch(r'[A-Z]{2}',a.uf) or not 1<=a.limit<=20000:p.error('Invalid month, UF or limit')
    if any(not re.fullmatch(r'\d{7}',v) for v in a.cnae):p.error('Invalid CNAE')
    towns={}
    for item in a.municipality:
        code,sep,name=item.partition('=')
        if not sep or not re.fullmatch(r'\d{4}',code) or not name.strip():p.error('Use RFB code=official city name')
        towns[code]=name.strip()
    con=duckdb.connect()
    con.execute("SET memory_limit='512MB'")
    con.execute("SET threads=2")
    params=[a.parquet,a.uf,list(towns)]
    sql="""SELECT cnpj_basico,cnpj_ordem,cnpj_dv,nome_fantasia,municipio,
             cnae_fiscal_principal,cnae_fiscal_secundaria,tipo_logradouro,
             logradouro,numero,bairro,ddd1,telefone1,ddd2,telefone2,correio_eletronico
             FROM read_parquet(?)
             WHERE situacao_cadastral='02' AND uf=? AND municipio IN (SELECT unnest(?))
             AND length(trim(coalesce(nome_fantasia,'')))>0"""
    if a.cnae:
        sql+=" AND (cnae_fiscal_principal IN (SELECT unnest(?)) OR list_has_any(string_split(coalesce(cnae_fiscal_secundaria,''),','),?))"
        params.extend([a.cnae,a.cnae])
    sql+=" ORDER BY cnpj_basico,cnpj_ordem LIMIT ?"
    params.append(a.limit)
    rows=con.execute(sql,params).fetchall()
    out=[]
    for row in rows:
        base,branch,dv,name,code,cnae,sec,kind,street,house,area,ddd1,tel1,ddd2,tel2,mail=(v or '' for v in row)
        cnpj=base+branch+dv
        if not re.fullmatch(r'\d{14}',cnpj) or not re.fullmatch(r'\d{7}',cnae):continue
        city=towns[code]
        # Registration numbers are not evidence of an active WhatsApp account.
        phones=' / '.join(dict.fromkeys(x for x in (phone(ddd1,tel1),phone(ddd2,tel2)) if x))
        out.append(dict(cnpj=cnpj,name=name[:250],city=city,city_key=clean(city),uf=a.uf,cnae=cnae,
            secondary_cnaes=[v for v in sec.split(',') if re.fullmatch(r'\d{7}',v)],search_text=clean(name),
            address=', '.join(x for x in (' '.join(v for v in (kind,street) if v),house,area) if x)[:300],
            phone=phones,email=email(mail),dataset_month=a.month))
    if a.apply:
        for i in range(0,len(out),250):upload(out[i:i+250])
    print(json.dumps({'eligible_rows':len(out),'applied':a.apply,'dataset_month':a.month,'partial':True,'source':'RFB open data via CNPJ Aberto Parquet'}))

if __name__=='__main__':main()
