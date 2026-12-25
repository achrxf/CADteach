"""The home hero part: every cut is a swept tool (shapely buffer of the path so far), the stock is a stack of slabs."""
import numpy as np, math, mapbox_earcut as ec
from shapely.geometry import Polygon, LineString, Point, box, MultiPolygon, MultiLineString
from shapely.ops import unary_union, linemerge
from shapely import affinity
X,Y,TOP,BOT=150,100,2.0,-30.0
BLOCK=box(-X/2,-Y/2,X/2,Y/2)
rr=lambda cx,cy,w,h,r:box(cx-w/2+r,cy-h/2+r,cx+w/2-r,cy+h/2-r).buffer(r,quad_segs=24)
# outside: a fitting with two lugs and a waist
PROFILE=unary_union([rr(-8,0,92,72,14),Point(52,0).buffer(20,quad_segs=48),box(20,-20,52,20),Point(-56,-22).buffer(13,quad_segs=32),Point(-56,22).buffer(13,quad_segs=32)]).buffer(6,quad_segs=24).buffer(-12,quad_segs=24).buffer(6,quad_segs=24)
POCKET=rr(-10,0,70,50,8).difference(Point(-10,0).buffer(13,quad_segs=32)).buffer(-3.2).buffer(3.2,quad_segs=16)
INNER=rr(-10,0,54,34,7).difference(Point(-10,0).buffer(13,quad_segs=32)).buffer(-3.2).buffer(3.2,quad_segs=16)
def rings(poly):
    ps=poly.geoms if isinstance(poly,MultiPolygon) else [poly]; out=[]
    for p in ps:
        if p.is_empty: continue
        out.append(np.array(p.exterior.coords)); out+= [np.array(i.coords) for i in p.interiors]
    return out
def roll(r,near): 
    r=r[:-1]; i=np.argmin(((r-near)**2).sum(1)); return np.vstack([r[i:],r[:i+1]])
def offsets_out(poly,d0,step,n,clip,start):
    """passes from outside in round an outline"""
    path=[]; last=np.array(start,float)
    for k in range(n,-1,-1):
        for r in rings(poly.buffer(d0+k*step,quad_segs=12))[:1]:
            r=roll(r,last); path.append(r); last=r[-1]
    return np.vstack(path)
def offsets_in(poly,d0,step,start):
    path=[]; last=np.array(start,float); d=d0; levels=[]
    while True:
        rs=rings(poly.buffer(-d,quad_segs=12))
        if not rs: break
        levels.append(rs); d+=step
    for rs in levels[::-1]:
        for r in sorted(rs,key=lambda q:((q-last)**2).sum(1).min()): r=roll(r,last); path.append(r); last=r[-1]
    return np.vstack(path)
def zig(w,h,step):
    ys=np.arange(-h/2+4,h/2+step,step); p=[]
    for i,y in enumerate(ys): p+=[(-w/2,y),(w/2,y)] if i%2==0 else [(w/2,y),(-w/2,y)]
    return np.array(p,float)
FINAL_HOLES=[(-56,-22,4.5),(-56,22,4.5)]
OPS=[dict(name='face',r=26,z=0,path=zig(X+60,Y,38),flutes=5,share=.13),
 dict(name='rough',r=8,z=-22,path=offsets_out(PROFILE,8.4,3.6,8,None,(X/2,Y/2)),flutes=4,share=.27),
 dict(name='pocket',r=5,z=-9,path=offsets_in(POCKET,5,3.2,(20,15)),flutes=3,share=.2),
 dict(name='pocket2',r=4,z=-18,path=offsets_in(INNER,4,2.8,(14,12)),flutes=3,share=.13),
 dict(name='bore',r=6,z=-22.5,path=np.array([(52+5*math.cos(a),5*math.sin(a)) for a in np.linspace(0,12*math.pi,240)]),flutes=3,share=.09,helix=True),
 dict(name='drill',r=4.5,z=-30,path=None,flutes=2,share=.08),
 dict(name='finish',r=5,z=-30,path=roll(rings(PROFILE.buffer(5,quad_segs=24))[0],np.array((75,0))),flutes=4,share=.10)]
def cut_len(path,s):
    L=np.r_[0,np.cumsum(np.hypot(*np.diff(path,axis=0).T))]; d=s*L[-1]; i=np.searchsorted(L,d)
    if s>=1: return path,path[-1]
    i=max(1,i); f=(d-L[i-1])/max(1e-9,L[i]-L[i-1]); e=path[i-1]+(path[i]-path[i-1])*f; return np.vstack([path[:i],e]),e
def swept(path,r): return LineString(path).simplify(.02).buffer(r,quad_segs=20) if len(path)>1 else Point(path[0]).buffer(r,quad_segs=20)
def state(t):
    """t 0..1 -> cuts [(z,poly)], tool dict or None"""
    cuts=[]; tool=None; a=0; tot=sum(o['share'] for o in OPS)
    for o in OPS:
        b=a+o['share']/tot; s=min(1,max(0,(t-a)/(b-a))); a=b
        if s<=0: break
        n=o['name']
        if n=='drill':
            for i,(x,y,r) in enumerate(FINAL_HOLES):
                q=min(1,max(0,s*2-i)); 
                if q<=0: continue
                dep=min(1,q/.6); cuts.append((max(-30,-32*dep),Point(x,y).buffer(r,quad_segs=24)))
                if s<1 and q<1: tool=dict(r=r,x=x,y=y,z=-32*(dep if q<.6 else 1-(q-.6)/.4*1.35),n=2,name=n,trail=None)
            continue
        p,e=cut_len(o['path'],s); z=o['z']
        if o.get('helix'):
            z=o['z']*min(1,s*1.2); full=Point(52,0).buffer(11,quad_segs=40); cuts.append((max(z,-30),full.intersection(swept(p,o['r'])) if s<.2 else full))
        elif n=='rough':  # leaves .5
            cuts.append((z,swept(p,o['r']).difference(PROFILE.buffer(.4))))
        elif n in('pocket','pocket2'): cuts.append((z,swept(p,o['r']) if s<1 else (POCKET if n=='pocket' else INNER)))
        elif n=='finish': cuts.append((z,swept(p,o['r']) if s<1 else BLOCK.difference(PROFILE)))
        else: cuts.append((z,swept(p,o['r'])))
        if s<1: tool=dict(r=o['r'],x=e[0],y=e[1],z=z,n=o['flutes'],name=n,trail=p)
    return cuts,tool
def slabs(cuts):
    zs=sorted({BOT,TOP,*[round(max(BOT,z),3) for z,_ in cuts if z<TOP]}); out=[]
    for a,b in zip(zs,zs[1:]):
        rem=[p for z,p in cuts if z<=a+1e-6]; s=BLOCK.difference(unary_union(rem)) if rem else BLOCK
        out.append((a,b,s.buffer(0).simplify(.004)))
    return out
def polys(g): return [p for p in (g.geoms if hasattr(g,'geoms') else [g]) if p.geom_type=='Polygon' and p.area>.02]
def solid(cuts):
    V=[];T=[]; n=0
    def cap(g,z,up):
        nonlocal n
        for p in polys(g):
            rs=[np.array(p.exterior.coords)[:-1]]+[np.array(i.coords)[:-1] for i in p.interiors]; v=np.vstack(rs); t=ec.triangulate_float64(v,np.cumsum([len(r) for r in rs]).astype(np.uint32)).reshape(-1,3).astype(int)
            q=v[t]; d1=q[:,1]-q[:,0]; d2=q[:,2]-q[:,0]; ar=d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]; t[(ar<0)==up]=t[(ar<0)==up][:,::-1]
            V.append(np.c_[v,np.full(len(v),z)]); T.append(t+n); n+=len(v)
    S=slabs(cuts); empty=Polygon()
    for i,(a,b,s) in enumerate(S):
        up=S[i+1][2] if i+1<len(S) else empty; dn=S[i-1][2] if i else empty
        cap(s.difference(up),b,True); 
        if i==0: cap(s,a,False)
        for p in polys(s):
            p=__import__('shapely').geometry.polygon.orient(p)
            for r in [p.exterior,*p.interiors]:
                v=np.array(r.coords); m=len(v); V.append(np.r_[np.c_[v,np.full(m,a)],np.c_[v,np.full(m,b)]]); i0=np.arange(m-1); T.append(np.r_[np.c_[i0,i0+1,i0+1+m],np.c_[i0,i0+1+m,i0+m]]+n); n+=2*m
    return np.vstack(V),np.vstack(T)
def mill(r,n,L=46,helix=38,drill=False):
    """fluted cutter, tip at z=0; returns body mesh"""
    if r>20: # shell / face mill
        return None
    m=96; ang=np.linspace(0,2*np.pi,m,endpoint=False); k=(ang*n/(2*np.pi))%1
    rad=r*np.where(k<.10,1,np.where(k<.52,.60+.40*np.abs((k-.31)/.21)**2.2*np.where(k<.31,1,.55),.82+.18*np.clip((k-.52)/.48,0,1)**.6)); rad=np.clip(rad,.52*r,r)
    nz=60; zs=np.linspace(0,L*.62,nz); tw=zs/(r/math.tan(math.radians(helix))); V=[];T=[]
    for z,a in zip(zs,tw): V.append(np.c_[rad*np.cos(ang+a),rad*np.sin(ang+a),np.full(m,z if not drill else z+0)])
    V=np.vstack(V); j=np.arange(m); 
    for i in range(nz-1): T.append(np.r_[np.c_[i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m],np.c_[i*m+j,(i+1)*m+(j+1)%m,(i+1)*m+j]])
    c=len(V); V=np.vstack([V,[[0,0,-r*.3 if drill else .15*r]]]); T.append(np.c_[(j+1)%m,j,np.full(m,c)]); return V,np.vstack(T)
def lathe(prof,m=96):
    p=np.array(prof,float); a=np.linspace(0,2*np.pi,m,endpoint=False); V=np.vstack([np.c_[r*np.cos(a),r*np.sin(a),np.full(m,z)] for r,z in p]); j=np.arange(m); T=[]
    for i in range(len(p)-1): T.append(np.r_[np.c_[i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m],np.c_[i*m+j,(i+1)*m+(j+1)%m,(i+1)*m+j]])
    return V,np.vstack(T)
