import sys,pickle,ov,pyarrow.compute as pc
w=sys.argv[1]
if w=='b':
    ov.box={'c':(73.497,17.505,73.573,17.559)};o=ov.scan('theme=buildings/type=building',['height','num_floors','class','geometry']);pickle.dump(o['c'],open('b.pkl','wb'));print('buildings',len(o['c']))
else:
    ov.box={'k':(72.95,17.4,73.65,19.08)};import pyarrow.parquet as pq
    # rail only
    import concurrent.futures as cf
    def one(f):
        p=pq.ParquetFile(ov.H(ov.B+f[0],f[1]));m=p.metadata;ix={m.schema.column(i).path:i for i in range(m.num_columns)};b=ov.box['k'];out=[]
        for g in range(m.num_row_groups):
            rg=m.row_group(g);st={c:rg.column(ix['bbox.'+c]).statistics for c in('xmin','xmax','ymin','ymax')}
            if st['xmin'].min<=b[2] and st['xmax'].max>=b[0] and st['ymin'].min<=b[3] and st['ymax'].max>=b[1]:
                t=p.read_row_group(g,columns=['subtype','names','bbox','geometry']);t=t.filter(pc.equal(t['subtype'],'rail'));out+=[r for r in t.to_pylist() if r['bbox']['xmin']<b[2] and r['bbox']['xmax']>b[0] and r['bbox']['ymin']<b[3] and r['bbox']['ymax']>b[1]]
        return out
    with cf.ThreadPoolExecutor(16) as e:o=[r for x in e.map(one,ov.files('theme=transportation/type=segment')) for r in x]
    pickle.dump(o,open('r.pkl','wb'));print('rail',len(o))
