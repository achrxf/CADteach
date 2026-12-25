import sys; sys.path.insert(0,'.'); from hero_r import *; import cv2
M=__import__('mathutils').Matrix
def tools(W=1000,H=850,N=40):
    reset(W,H,N); dark=plain('tialn',(.05,.048,.06),.24,.92); steel=metal('st','stainless',bevel=.3,lines=False); gold=plain('tin',(.80,.58,.20),.24,.95); blk=plain('hold',(.05,.052,.058),.34,.9)
    def put(objs,x,y,rz=0):
        for o in objs: o.matrix_world=M.Translation((x,y,0))@M.Rotation(rz,4,'Z')@o.matrix_basis
    # end mill, ball mill, drill, shell mill, standing on their shanks' own height: tips up like on a bench
    def flip(o,h): o.data.transform(M.Rotation(3.14159265,4,'X')); o.data.transform(M.Translation((0,0,h))); return o
    def cutter(r,n,L,mat,drill=False,ball=False,H=86):
        v,f=mill(r,n,L=L,helix=30 if drill else 40,drill=drill); m=len(v)-1
        if ball:
            z=v[:,2]; k=z<r; s=np.sqrt(np.clip(1-((r-z)/r)**2,0,1)); v[k,0]*=np.maximum(s[k],.02); v[k,1]*=np.maximum(s[k],.02); v[-1]=[0,0,.05]
        z0=v[:-1,2].max(); a=flip(mesh('c',v,f,mat,smooth=35),H); v2,f2=lathe([(r*.985,z0-.5),(r,z0),(r,H-1),(r-1,H),(0,H)]); b=flip(mesh('s',v2,f2,steel),H); return [a,b]
    put(cutter(9,4,72,dark,H=96),-44,-4,.4); put(cutter(7.5,2,60,gold,ball=True,H=84),-16,-26,1.0); put(cutter(6,2,104,steel if 0 else dark,drill=True,H=112),-10,22,.2)
    v1,f1=lathe([(0,3.2),(18,3.2),(20,2),(24.2,2),(24.2,9),(22,16),(21,38),(0,38)]); ob=[flip(mesh('b',v1,f1,blk),38)]
    ins=plain('ins',(.80,.56,.16),.26,.95)
    for k in range(6):
        a=k*np.pi/3; bpy.ops.mesh.primitive_cube_add(size=1); c=bpy.context.object; c.scale=(9,4.2,9); c.data.transform(M.Diagonal((9,4.2,9,1))); c.scale=(1,1,1)
        c.data.transform(M.Rotation(a,4,'Z')@M.Translation((22.6,0,4.6))); flip(c,38); c.data.materials.append(ins); ob.append(c)
    put(ob,34,-2,.3)
    studio(130,30,-62,world=.7,key=.85); catcher(0,130)
    pts=np.array([[x,y,z] for x in(-54,60) for y in(-34,28) for z in(0,116)]); camera(pts,-62,20,lens=85,fill=.94); render('/home/claude/work/st_tools.png')
def hero(W=1800,H=1000,N=36):
    scene(.675,W,H,N,az=-57,el=33,fill=1.0,shift=(0,.10)); render('/home/claude/work/st_hero.png')
{'tools':tools,'hero':hero}[sys.argv[1]](*(int(x) for x in sys.argv[2:]))
