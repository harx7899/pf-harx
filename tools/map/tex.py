import os,json,sys,io,math,requests,numpy as np,rasterio
os.environ.update(AWS_NO_SIGN_REQUEST='YES',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR')
from rasterio.warp import reproject,Resampling,transform_bounds;from rasterio.transform import from_bounds
from PIL import Image;from concurrent.futures import ThreadPoolExecutor as T
best=json.load(open('best.json'))
def sat(tiles,b,W,H,ov):
    dst=np.zeros((3,H,W),np.float32);tr=from_bounds(*b,W,H)
    def one(t):
        _,m,s=best[t][:3];u=f'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/43/Q/{t}/2025/{m}/{s}/TCI.tif'
        with rasterio.open(u,**({'overview_level':ov} if ov is not None else {})) as d:
            o=np.zeros((3,H,W),np.float32);reproject(rasterio.band(d,[1,2,3]),o,dst_transform=tr,dst_crs='EPSG:4326',resampling=Resampling.cubic,src_nodata=0,dst_nodata=0);return o
    with T(6) as e:
        for o in e.map(one,tiles): dst=np.where(dst.sum(0,keepdims=True)>9,dst,o)
    return np.clip(dst,0,255).transpose(1,2,0).astype(np.uint8)
def dem(b,z,W,H):
    n=2**z;X=lambda lo:(lo+180)/360*n;Y=lambda la:(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n
    x0,x1,y0,y1=int(X(b[0])),int(X(b[2])),int(Y(b[3])),int(Y(b[1]))
    def one(a):
        i,j=a;im=np.asarray(Image.open(io.BytesIO(requests.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{i}/{j}.png',timeout=30).content)).convert('RGB')).astype(float);return a,im[...,0]*256+im[...,1]+im[...,2]/256-32768
    M=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256))
    with T(16) as e:
        for (i,j),t in e.map(one,[(i,j) for i in range(x0,x1+1) for j in range(y0,y1+1)]):M[(j-y0)*256:(j-y0+1)*256,(i-x0)*256:(i-x0+1)*256]=t
    from scipy.ndimage import map_coordinates,gaussian_filter
    M=gaussian_filter(M,1.2);lon=np.linspace(b[0],b[2],W);lat=np.linspace(b[3],b[1],H);px=np.array([(X(l)-x0)*256 for l in lon]);py=np.array([(Y(l)-y0)*256 for l in lat]);g=np.meshgrid(py,px,indexing='ij');return map_coordinates(M,g,order=1)
if sys.argv[1]=='c':
    b=(73.497,17.505,73.573,17.559);W,H=2048,1520;Image.fromarray(sat(['CV'],b,W,H,None)).save('c.png');h=dem(b,13,190,141);np.save('c.npy',h);print('chiplun',h.min(),h.max())
else:
    b=(72.80,17.30,73.90,19.15);W,H=2048,3620;Image.fromarray(sat(['CV','CA','CB'],b,W,H,2)).save('kE.png');Image.fromarray(sat(['BA','BB','BV'],b,W,H,2)).save('kW.png');h=dem(b,9,170,300);np.save('k.npy',h);print('konkan',h.min(),h.max())
