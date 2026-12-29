# least cloudy scene per tile (Nov-Dec 2025)
import requests,re,json;from concurrent.futures import ThreadPoolExecutor as T
B='https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
def ls(a):
    t,m=a;x=requests.get(B,params={'list-type':2,'prefix':f'sentinel-s2-l2a-cogs/43/Q/{t}/2025/{m}/','delimiter':'/'},timeout=25).text;return[(t,m,s) for s in sorted(set(re.findall(r'S2[A-Z]_43Q[A-Z]+_2025[0-9_A-Z]+',x)))]
def cc(a):
    t,m,s=a
    try:p=requests.get(f'{B}sentinel-s2-l2a-cogs/43/Q/{t}/2025/{m}/{s}/{s}.json',timeout=25).json()['properties'];return t,m,s,round(p['eo:cloud_cover'],2),round(p.get('s2:nodata_pixel_percentage',0),1)
    except Exception as e:return t,m,s,999,0
with T(30) as e:
    L=[y for x in e.map(ls,[(t,m) for t in('CV','CA','CB','BA','BB','BV') for m in(11,12)]) for y in x];R=list(e.map(cc,L))
best={}
for t in('CV','CA','CB','BA','BB','BV'):
    q=sorted([r for r in R if r[0]==t],key=lambda r:r[3]+r[4]*2)[:3];best[t]=q[0];print(q)
json.dump(best,open('best.json','w'))
