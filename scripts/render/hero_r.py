import sys,os,time,numpy as np; sys.path.insert(0,'.'); from rlib import *; from hero_geo import *; import cv2
def scene(t,W,H,N,az=-58,el=36,fill=.80,shift=(0,.0),final=False,noTool=False):
    s=reset(W,H,N); cuts,tool=state(t); v,f=solid(cuts); o=mesh('part',v,f,metal('m','al',bevel=.45 if t>=1 else .28,scale=1.3),smooth=24)
    studio(180,-15,az,world=.62,key=.62); catcher(BOT-.02,180)
    corners=np.array([[x,y,z] for x in(-X/2,X/2) for y in(-Y/2,Y/2) for z in(BOT,16)]); camera(corners,az,el,lens=85,fill=fill,shift=shift)
    if tool and not noTool:
        r=tool['r']; loc=(tool['x'],tool['y'],tool['z']+.02); dark=plain('tialn',(.045,.043,.055),.26,.9); steel=metal('st','steel',bevel=.4,lines=False); blk=plain('hold',(.035,.036,.04),.38,.85); obs=[]
        if r>20:
            v1,f1=lathe([(0,3.2),(r*.72,3.2),(r*.80,2),(r*.93,2),(r*.93,9),(r*.84,16),(r*.8,34),(r*.55,34),(r*.55,40)]); obs.append(mesh('b',v1,f1,blk))
            for k in range(6):
                a=k*np.pi/3; bpy.ops.mesh.primitive_cube_add(size=1); c=bpy.context.object; c.scale=(9,4.2,9); c.location=(r*.86*np.cos(a),r*.86*np.sin(a),4.6); c.rotation_euler=(0,.12,a); c.data.materials.append(plain('ins',(.75,.52,.16),.28,.95)); obs.append(c)
            sh,z1=16,40
        else:
            v1,f1=mill(r,tool['n'],drill=tool['name']=='drill',L=62 if tool['name']=='drill' else 50); obs.append(mesh('b',v1,f1,dark if tool['name']!='drill' else plain('dr',(.78,.58,.22),.25,.95),smooth=35)); z0=v1[:,2].max(); v2,f2=lathe([(r*.98,z0-.4),(r,z0),(r,z0+12)]); obs.append(mesh('s',v2,f2,steel)); sh=r;z1=z0+8
        prof=[(sh,z1),(13,z1),(14.2,z1+1.2),(14.2,z1+3),(15.5,z1+3.4),(15.5,z1+22),(14.4,z1+23),(14.4,z1+26),(20,z1+36),(20,z1+120)]
        if r>20: prof=[(r*.5,z1-2),(22,z1),(22,z1+100)]
        v3,f3=lathe(prof); obs.append(mesh('h',v3,f3,blk))
        rot=t*237.7
        for ob in obs:
            M=__import__('mathutils').Matrix; ob.matrix_world=M.Translation(loc)@M.Rotation(rot,4,'Z')@ob.matrix_basis
        if tool['trail'] is not None and len(tool['trail'])>2:
            L=LineString(tool['trail']); seg=__import__('shapely').ops.substring(L,max(0,L.length-(190 if r<20 else 260)),L.length); q=np.array(seg.coords)
            cu=bpy.data.curves.new('tr','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.42; sp=cu.splines.new('POLY'); sp.points.add(len(q)-1)
            for p,(x,y) in zip(sp.points,q): p.co=(x,y,tool['z']+.5,1)
            cu.materials.append(plain('feed',(.0,.22,1.),.4,0,emit=1.7)); bpy.context.collection.objects.link(bpy.data.objects.new('tr',cu))
if __name__=='__main__':
    W,H=map(int,os.environ.get('WH','1200,750').split(',')); N=int(os.environ.get('SPP','14')); out=os.environ.get('OUT','hero_out'); os.makedirs(out,exist_ok=True)
    total=int(sys.argv[1]); which=[int(x) for x in sys.argv[2].split(',')] if len(sys.argv)>2 else range(total)
    order=sorted(which,key=lambda i:(i%4!=0,i%2!=0,i))
    for i in order:
        p=f'{out}/f{i:03d}.png'
        if os.path.exists(p): continue
        t0=time.time(); t=i/(total-5); u=i/(total-1); scene(min(1,t),W,H,N,az=-66+22*u,el=38-5*u); render(os.path.abspath(p)); print(i,round(time.time()-t0,1),flush=True)
