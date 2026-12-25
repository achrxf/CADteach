"""Each shop job's part in its own metal, inside what it belongs to: the rest in satin white, see-through where it would hide the part."""
import sys,os,json,base64,struct,re,time,cv2,numpy as np; sys.path.insert(0,'.'); from rlib import *; from mathutils import Vector
from parts_kind import kind_of
R='/home/claude/cadteach/viewer/models/'
def stl(b): b=base64.b64decode(b); n=struct.unpack('<I',b[80:84])[0]; a=np.frombuffer(b[84:84+50*n],np.uint8).reshape(n,50)[:,12:48].copy().view('<f4').reshape(-1,3); return a.astype(float),np.arange(3*n).reshape(-1,3)
P={p['id']:p for p in json.load(open('parts.json'))}; os.makedirs('asm_out',exist_ok=True)
W,H=map(int,os.environ.get('WH','800,560').split(',')); only=[int(x) for x in sys.argv[1].split(',')] if len(sys.argv)>1 and sys.argv[1] else None; N=int(sys.argv[2]) if len(sys.argv)>2 else 24
ids=sorted(int(re.findall(r'\d+',f)[0]) for f in os.listdir(R) if f.endswith('_asm.json'))
for n in only or ids:
    out=f'asm_out/part{n}.png'
    if not only and os.path.exists(out): continue
    t0=time.time(); d=np.load(f'mesh/part{n}.npz'); v=d['v'].astype(float); lo,hi=v.min(0),v.max(0); mv=np.array([(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,hi[2]]) if False else np.zeros(3)
    bodies=[(b,*stl(b['b64'])) for b in json.load(open(f'{R}part{n}_asm.json'))['bodies']]
    big=np.vstack([v]+[np.clip(b[1],lo-(hi-lo).max()*.75,hi+(hi-lo).max()*.75) for b in bodies]); S0=float(np.hypot(*(np.ptp(big,0))[:2])); k=100/S0; c=(big.min(0)+big.max(0))/2
    reset(W,H,N); f=lambda a:(a-c)*k
    part=mesh('part',f(v),d['t'],metal('m',kind_of(P[f'part{n}']),bevel=.25)); clay=plain('clay',(.40,.52,.68),.5); glass=plain('glass',(.40,.55,.78),.25,alpha=.22); bolt=plain('bolt',(.07,.07,.08),.35,.9)
    ext=hi-lo; az=-58 if ext[0]>=ext[1]*.9 else -32; el=34
    obs=[mesh(b['name'],f(a),t,bolt if b['kind']=='fastener' else clay) for b,a,t in bodies]
    studio(100,0,az,world=.72,key=.85); q=f(big); catcher(q[:,2].min()-.02,100); camera(q[::max(1,len(q)//4000)],az,el,fill=.92)
    # who stands between the lens and the part?
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); cam=bpy.context.scene.camera.location; pv=f(v); rng=np.random.default_rng(1); pts=pv[rng.integers(0,len(pv),500)]; hide={}; seen=0
    for p in pts:
        dr=(Vector(p)-cam); L=dr.length; dr.normalize(); o=cam.copy(); first=None
        for _ in range(8):
            ok,loc,_,_,ob,_=bpy.context.scene.ray_cast(dg,o,dr)
            if not ok or ob.name.startswith('Plane'): break
            if ob==part: first=first or 'part'; break
            hide.setdefault(ob.name,0); hide[ob.name]+=1; o=loc+dr*.01
            if (loc-cam).length>L: break
        seen+=1
    for ob in obs:
        if hide.get(ob.name,0)>.22*seen and ob.data.materials[0].name.startswith('clay'): ob.data.materials[0]=glass; ob.visible_shadow=False
    if any(o.data.materials[0]==glass for o in obs): bpy.context.scene.cycles.samples=N*5//2; bpy.context.scene.cycles.use_adaptive_sampling=False
    render(os.path.abspath(out)); print(n,round(time.time()-t0,1),{a:b for a,b in hide.items() if b>.22*seen},flush=True)
