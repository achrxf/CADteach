import sys,json,re,os,time,numpy as np; sys.path.insert(0,'.'); from rlib import *
import cv2
RULES=[(r'Al-Li','al-li'),(r'7075|2024|2618','al-7075'),(r'5083','al-5083'),(r'Al |606|6082|alumin','al'),(r'Brass|CuZn','brass'),(r'POM','plastic'),(r'Ti-6','ti'),(r'Inconel|718','inconel'),(r'P20','tool-steel'),(r'42CrMo4','steel-alloy'),(r'S355|S235','steel-low'),(r'30[34]|316|[Ss]tainless','stainless'),(r'C45|[Ss]teel','steel')]
only=sys.argv[1].split(',') if len(sys.argv)>1 and sys.argv[1] else None; W,H=map(int,os.environ.get('WH','640,480').split(',')); N=int(sys.argv[2]) if len(sys.argv)>2 else 24
for p in json.load(open('parts.json')):
    out=f"parts_out/{p['id']}.webp"
    if only and p['id'] not in only: continue
    if not only and os.path.exists(out): continue
    t0=time.time(); d=np.load(f"mesh/{p['id']}.npz"); v,t=d['v'],d['t']; lo,hi=v.min(0),v.max(0); v=v-(lo+hi)/2; lo,hi=v.min(0),v.max(0); S=float(np.hypot(*(hi-lo)[:2]))
    k=100/S; v=v*k; lo,hi=lo*k,hi*k; S=100
    kind=p['matId'] or next((m for r,m in RULES if re.search(r,p['mat'])),'al')
    reset(W,H,N); mesh('p',v,t,metal('m',kind,bevel=.32)); catcher(lo[2]-.02,S)
    ext=hi-lo; az=-58 if ext[0]>=ext[1]*.9 else -32; studio(S,0,az,world=.72,key=.82 if kind.startswith('al') else .95)
    camera(v[::max(1,len(v)//4000)],az,40,fill=.84); render('/tmp/rp.png')
    im=cv2.imread('/tmp/rp.png',-1); cv2.imwrite(out,im,[cv2.IMWRITE_WEBP_QUALITY,84]); print(p['id'],kind,round(time.time()-t0,1),os.path.getsize(out)//1024,flush=True)
