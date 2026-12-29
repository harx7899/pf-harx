# python ov.py name theme/type : rows of an Overture layer inside a box, via HTTP range reads of the row groups that overlap
import sys,re,json,io,requests,pyarrow.parquet as pq,pyarrow as pa,pyarrow.compute as pc
from concurrent.futures import ThreadPoolExecutor as T
B='https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/';REL='release/2026-12-16.0/'
box={'chiplun':(73.36,17.42,73.64,17.63),'khed':(73.33,17.64,73.48,17.79),'panvel':(73.07,18.95,73.17,19.06)}
S=requests.Session();S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=40,max_retries=3))
class H(io.RawIOBase):
    def __init__(s,u,n): s.u=u;s.n=n;s.p=0;s.tail=None
    def seekable(s):return True
    def readable(s):return True
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o;return s.p
    def tell(s):return s.p
    def read(s,n=-1):
        if n<0:n=s.n-s.p
        if n==0:return b''
        d=S.get(s.u,headers={'Range':f'bytes={s.p}-{s.p+n-1}'},timeout=40).content;s.p+=len(d);return d
    def readinto(s,b): d=s.read(len(b));b[:len(d)]=d;return len(d)
def files(tt):
    x=S.get(B,params={'list-type':2,'prefix':REL+tt+'/'},timeout=30).text
    return [(k,int(n)) for k,n in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>',x)]
def scan(tt,cols):
    out={k:[] for k in box}
    def one(f):
        k,n=f;p=pq.ParquetFile(H(B+k,n));m=p.metadata;ix={m.schema.column(i).path:i for i in range(m.num_columns)};r=[]
        for g in range(m.num_row_groups):
            rg=m.row_group(g);st={c:rg.column(ix['bbox.'+c]).statistics for c in('xmin','xmax','ymin','ymax')}
            for name,b in box.items():
                if st['xmin'].min<=b[2] and st['xmax'].max>=b[0] and st['ymin'].min<=b[3] and st['ymax'].max>=b[1]: r.append((name,g))
        for g in {g for _,g in r}:
            t=p.read_row_group(g,columns=cols+['bbox']);bb=t['bbox'].combine_chunks()
            for name in {n for n,gg in r if gg==g}:
                b=box[name];q=t.filter(pc.and_(pc.and_(pc.less(bb.field('xmin'),b[2]),pc.greater(bb.field('xmax'),b[0])),pc.and_(pc.less(bb.field('ymin'),b[3]),pc.greater(bb.field('ymax'),b[1]))));out[name]+=q.to_pylist()
    with T(24) as e:list(e.map(one,files(tt)))
    return out
if __name__=='__main__':
    import pickle
    tt=sys.argv[1];o=scan(tt,sys.argv[2].split(','));pickle.dump(o,open(tt.split('=')[-1]+'.pkl','wb'));print(tt,{k:len(v) for k,v in o.items()})
