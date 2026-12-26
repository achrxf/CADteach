"""One studio picture per tool type: the cutter lying on the bench, tip to the lower left."""
import sys,os,time,cv2,numpy as np; sys.path.insert(0,'.'); from rlib import *; from hero_geo import lathe
M=__import__('mathutils').Matrix
def fluted(R,z0,z1,n,helix=35,floor=.6,land=.5,nz=110,m=144,ref=None,tipz=None):
    """R(z) outline from the tip up; n flutes twisted at the helix angle"""
    a=np.linspace(0,2*np.pi,m,endpoint=False); k=(a*n/(2*np.pi))%1; g=1-land
    md=np.where(k<.08,1,np.where(k<g,floor+(1-floor)*np.abs((k-g*.55)/(g*.5))**2.2*np.where(k<g*.55,1,.5),floor+.22*(1-floor)/.4*0+.86+.14*np.clip((k-g)/land,0,1)**.7)); md=np.clip(md,floor,1)
    zs=np.linspace(z0,z1,nz); r=ref or max(R(z) for z in zs); tw=(zs-z0)*math.tan(math.radians(helix))/r; V=[];T=[]; j=np.arange(m)
    for z,t in zip(zs,tw): q=max(R(z),.02); V.append(np.c_[q*md*np.cos(a+t),q*md*np.sin(a+t),np.full(m,z)])
    for i in range(nz-1): T.append(np.r_[np.c_[i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m],np.c_[i*m+j,(i+1)*m+(j+1)%m,(i+1)*m+j]])
    c=nz*m; V.append([[0,0,z0-(tipz or 0)],[0,0,z1]]); T.append(np.c_[(j+1)%m,j,np.full(m,c)]); T.append(np.c_[(nz-1)*m+j,(nz-1)*m+(j+1)%m,np.full(m,c+1)]); return np.vstack(V),np.vstack(T)
lerp=lambda pts:(lambda z:float(np.interp(z,[p[0] for p in pts],[p[1] for p in pts])))
def build(id):
    dark=plain('tialn',(.05,.048,.06),.24,.92); steel=metal('st','stainless',bevel=.3,lines=False); gold=plain('tin',(.80,.58,.20),.24,.95); blk=plain('hold',(.05,.052,.058),.34,.9); hss=plain('hss',(.62,.62,.64),.2,1)
    ob=[]; add=lambda vf,mat,s=35: ob.append(mesh('o',vf[0],vf[1],mat,smooth=s))
    sh=lambda r,a,b,mat=steel: add(lathe([(0,a),(r-.4,a),(r,a+.4),(r,b-1),(r-1,b),(0,b)]),mat)
    neck=lambda r0,a,r1,b,mat: add(lathe([(0,a),(r0,a),(r0,a+(b-a)*.6),(r1,b),(0,b)]),mat)
    tri=lambda z,P:abs(((z/P)%1)*2-1)
    if id=='flat': add(fluted(lambda z:6,0,30,4),dark); sh(6,30,72)
    elif id=='bull': add(fluted(lambda z:6-(2-math.sqrt(max(0,4-(2-z)**2)) if z<2 else 0),0,30,4),dark); sh(6,30,72)
    elif id=='ball': add(fluted(lambda z:math.sqrt(max(0,36-(6-z)**2)) if z<6 else 6,0,28,2,floor=.62),dark); sh(6,28,72)
    elif id=='oval': add(fluted(lambda z:math.sqrt(max(0,4-(2-z)**2)) if z<1.9 else 6-80+math.sqrt(6400-(26.66-z)**2),0,26.6,4,helix=30,floor=.7,land=.55),dark); sh(6,26.6,83)
    elif id=='lens': add(fluted(lambda z:min(6,math.sqrt(max(0,50*z-z*z))) if z<.74 else 6-.35*max(0,1.6-z),0,16,4,helix=30,floor=.62),dark); sh(6,16,80)
    elif id=='taper': add(fluted(lambda z:(math.sqrt(max(0,2.4**2-(2.4-z)**2)) if z<2.4 else 2.4+(z-2.4)*.09),0,34,3,ref=4,floor=.62),dark); neck(5.2,34,6,40,dark); sh(6,40,74)
    elif id=='chamfer': add(fluted(lerp([(0,.5),(6,6.5),(18,6.5)]),0,18,4,helix=0,floor=.66,land=.6),dark); sh(6.5,18,66)
    elif id=='spot': add(fluted(lerp([(0,.05),(6,6),(26,6)]),0,26,2,helix=24,floor=.5,land=.55),gold); sh(6,26,68)
    elif id=='center': add(fluted(lerp([(0,.05),(1,1.7),(5,1.7),(10,5),(16,5)]),0,16,2,helix=0,floor=.55,land=.6,ref=5),hss); sh(5,16,52,hss)
    elif id=='drill': add(fluted(lerp([(0,.05),(2,5),(60,5)]),0,58,2,helix=30,floor=.42,land=.52),dark); neck(4.9,58,6,62,steel); sh(6,62,92)
    elif id=='tap': add(fluted(lambda z:(5-1.0*max(0,1-z/6))-.75*tri(z,1.75),0,26,3,helix=0,floor=.52,land=.62,nz=330),gold); add(lathe([(0,26),(3.7,26),(3.7,48),(5,50),(5,72),(0,72)]),gold); 
    elif id=='reamer': add(fluted(lerp([(0,5.4),(1.2,6),(40,6)]),0,40,6,helix=6,floor=.8,land=.62),hss); neck(4.6,40,6,62,hss); sh(6,62,96,hss)
    elif id=='csink': add(fluted(lerp([(0,1.4),(8,9),(12,9)]),0,12,3,helix=0,floor=.55,land=.68),gold); sh(5,12,54)
    elif id=='cbore': add(fluted(lambda z:8,10,30,4,helix=20,floor=.6),dark); add(lathe([(0,0),(4,0),(4.4,.5),(4.4,10),(0,10)]),steel); sh(6,30,74)
    elif id=='disc': add(fluted(lambda z:12,0,6,8,helix=0,floor=.78,land=.45,nz=20),dark); neck(5,6,5,24,dark); neck(5,24,7,28,dark); sh(7,28,68)
    elif id=='dovetail': add(fluted(lerp([(0,11),(9,5.8)]),0,9,6,helix=0,floor=.72,land=.55,nz=40),dark); neck(4.6,9,6.5,24,dark); sh(6.5,24,62)
    elif id=='lollipop': add(fluted(lambda z:math.sqrt(max(.01,49-(7-z)**2)),0,12.6,4,helix=22,floor=.76,land=.55,nz=90),dark); neck(3.9,12,6,36,dark); sh(6,36,72)
    elif id=='engrave': add(fluted(lerp([(0,.25),(16,5),(24,5)]),0,24,2,helix=0,floor=.36,land=.5,ref=5),dark); sh(5,24,60)
    elif id=='thread': add(fluted(lambda z:5-.95*tri(z,2.0),0,26,4,helix=12,floor=.62,land=.55,nz=340),dark); neck(4,26,6,34,dark); sh(6,34,70)
    elif id=='radius': add(fluted(lambda z:(9-math.sqrt(max(0,25-z*z))) if z<5 else 9,0,12,4,helix=0,floor=.62,land=.6,nz=60),dark); sh(6,12,58)
    elif id=='bore':
        add(lathe([(0,0),(5.6,0),(6,.6),(6,46),(9,49),(14,52),(14,76),(0,76)]),blk); bpy.ops.mesh.primitive_cube_add(size=1); c=bpy.context.object; c.data.transform(M.Rotation(math.atan2(-.55,-1)-.6,4,'Z')@M.Translation((6.6,0,2.4))@M.Rotation(.5,4,'Y')@M.Diagonal((6.5,3,6.5,1))); c.data.materials.append(gold); ob.append(c)
    elif id=='face':
        add(lathe([(0,3.4),(19,3.4),(21,2.2),(24.6,2.2),(24.6,10),(22,18),(20,40),(9,40),(9,34),(0,34)]),blk)
        for k in range(6): bpy.ops.mesh.primitive_cube_add(size=1); c=bpy.context.object; c.data.transform(M.Rotation(k*math.pi/3,4,'Z')@M.Translation((23.2,0,5))@M.Diagonal((9,4.4,9.6,1))); c.data.materials.append(gold); ob.append(c)
    return ob
if __name__=='__main__':
    os.makedirs('tools_out',exist_ok=True); ids='flat bull ball chamfer spot center drill tap reamer bore cbore csink face disc dovetail lollipop taper engrave thread radius'.split()
    only=sys.argv[1].split(',') if len(sys.argv)>1 and sys.argv[1] else ids; N=int(sys.argv[2]) if len(sys.argv)>2 else 32; W,H=map(int,os.environ.get('WH','720,540').split(','))
    for id in only:
        out=f'tools_out/{id}.png'
        if False: continue
        reset(W,H,N); ob=build(id); P=np.vstack([np.array([v.co for v in o.data.vertices]) for o in ob]); L=P[:,2].max(); rad=np.hypot(P[:,0],P[:,1]).max()
        stand=id=='face'
        X=(M.Translation((0,0,L))@M.Rotation(math.pi,4,'X')) if stand else M.Rotation(math.radians(28),4,'Z')@M.Translation((-L/2,0,rad))@M.Rotation(math.radians(90),4,'Y')@M.Rotation(.6,4,'Z')
        for o in ob: o.data.transform(X)
        Q=np.vstack([np.array([v.co for v in o.data.vertices]) for o in ob]); S=max(np.ptp(Q[:,0]),np.ptp(Q[:,1]))*1.05
        k=100/S
        for o in ob: o.data.transform(M.Scale(k,4))
        Q*=k; studio(100,0,-62,world=.75,key=.9); catcher(Q[:,2].min()-.02,100); camera(Q[::7],-62,38,lens=90,fill=.72 if stand else .84); render(os.path.abspath(out)); print(id,flush=True)
