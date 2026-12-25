import bpy,math,numpy as np
from mathutils import Vector
def reset(w,h,samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=samples; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'
    c.max_bounces=5; c.glossy_bounces=4; c.diffuse_bounces=2; c.transparent_max_bounces=4; c.caustics_reflective=False; c.caustics_refractive=False
    s.render.film_transparent=True; s.render.resolution_x=w; s.render.resolution_y=h; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.render.use_persistent_data=True; s.render.threads_mode='AUTO'
    return s
METAL={ # base colour, roughness, metallic
 'al':((.80,.81,.83),.30,1),'al-7075':((.78,.79,.80),.27,1),'al-li':((.80,.81,.83),.28,1),'al-5083':((.77,.78,.80),.33,1),
 'steel':((.50,.51,.53),.28,1),'steel-low':((.48,.49,.51),.33,1),'steel-alloy':((.42,.43,.46),.26,1),'tool-steel':((.45,.46,.49),.22,1),'hard-45':((.36,.37,.40),.2,1),'hard-55':((.33,.34,.38),.18,1),
 'stainless':((.62,.61,.60),.24,1),'ti':((.50,.47,.45),.30,1),'inconel':((.55,.52,.48),.28,1),'invar':((.56,.55,.52),.30,1),
 'brass':((.83,.60,.24),.24,1),'copper':((.88,.47,.32),.25,1),'plastic':((.82,.82,.80),.42,0)}
def metal(name,kind,bevel=.35,scale=1.0,lines=True):
    b,r,m=METAL[kind]; mat=bpy.data.materials.new(name); mat.use_nodes=True; n=mat.node_tree.nodes; l=mat.node_tree.links
    p=n['Principled BSDF']; p.inputs['Base Color'].default_value=(*b,1); p.inputs['Metallic'].default_value=m; p.inputs['Roughness'].default_value=r
    bv=n.new('ShaderNodeBevel'); bv.samples=4; bv.inputs['Radius'].default_value=bevel
    if lines and m:
        tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.05/scale,3.0/scale,.6/scale); mp.inputs['Rotation'].default_value=(0,0,.0)
        nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.; nz.inputs['Detail'].default_value=3
        bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.06; bp.inputs['Distance'].default_value=.25*scale
        l.new(tc.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],nz.inputs['Vector']); l.new(nz.outputs[0],bp.inputs['Height']); l.new(bv.outputs[0],bp.inputs['Normal']); l.new(bp.outputs[0],p.inputs['Normal'])
        rr=n.new('ShaderNodeMapRange'); rr.inputs[3].default_value=r-.05; rr.inputs[4].default_value=r+.09; l.new(nz.outputs[0],rr.inputs[0]); l.new(rr.outputs[0],p.inputs['Roughness'])
    else: l.new(bv.outputs[0],p.inputs['Normal'])
    return mat
def plain(name,col,rough=.4,metallic=0,emit=0,alpha=1):
    mat=bpy.data.materials.new(name); mat.use_nodes=True; p=mat.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(*col,1); p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metallic
    if emit: p.inputs['Emission Color'].default_value=(*col,1); p.inputs['Emission Strength'].default_value=emit
    if alpha<1: p.inputs['Alpha'].default_value=alpha
    return mat
def mesh(name,v,t,mat,smooth=28):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,x)) for x in v],[],[tuple(map(int,f)) for f in t]); me.update()
    import bmesh; bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4); bm.to_mesh(me); bm.free()
    if smooth: me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(smooth))
    me.materials.append(mat); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); return o
def area(loc,target,size,power,col=(1,1,1),sy=None):
    d=bpy.data.lights.new('a','AREA'); d.energy=power; d.size=size; d.color=col
    if sy: d.shape='RECTANGLE'; d.size_y=sy
    o=bpy.data.objects.new('a',d); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o); return o
def studio(S,z0,az=-58,world=1.0,key=1.0):
    """big back softbox that the top faces mirror into the lens, a side strip for the edges, graded surroundings"""
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']
    tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); mr=nt.nodes.new('ShaderNodeMapRange'); cr=nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'],sp.inputs[0]); nt.links.new(sp.outputs[2],mr.inputs[0]); mr.inputs[1].default_value=-1; nt.links.new(mr.outputs[0],cr.inputs[0]); nt.links.new(cr.outputs[0],bg.inputs[0])
    e=cr.color_ramp.elements; e[0].position=.08; e[0].color=(.30,.31,.33,1); e[1].position=1; e[1].color=(.80,.83,.88,1); m=e.new(.42); m.color=(.16,.17,.19,1); bg.inputs[1].default_value=world
    def at(a,el,r): a,el=math.radians(az+a),math.radians(el); return (r*S*math.cos(el)*math.cos(a),r*S*math.cos(el)*math.sin(a),z0+r*S*math.sin(el))
    k=S*S*key
    area(at(172,46,2.2),(0,0,z0),2.0*S,13*k,sy=.9*S)            # back softbox
    area(at(-78,30,2.0),(0,0,z0),.55*S,5.5*k,(1,.985,.96),1.7*S)  # left strip
    area(at(70,24,2.2),(0,0,z0),.4*S,4*k,(.93,.96,1),1.6*S)       # right strip
    area(at(20,78,2.4),(0,0,z0),1.2*S,4*k)
def catcher(z,S):
    bpy.ops.mesh.primitive_plane_add(size=S*12,location=(0,0,z)); o=bpy.context.object; o.is_shadow_catcher=True; o.data.materials.append(plain('floor',(.8,.8,.8),.9)); return o
def camera(pts,az,el,lens=90,fill=.86,aspect=None,shift=(0,0)):
    s=bpy.context.scene; W,H=s.render.resolution_x,s.render.resolution_y
    cd=bpy.data.cameras.new('c'); cd.lens=lens; cd.clip_end=1e5; c=bpy.data.objects.new('c',cd); bpy.context.collection.objects.link(c); s.camera=c
    a,e=math.radians(az),math.radians(el); d=Vector((math.cos(e)*math.cos(a),math.cos(e)*math.sin(a),math.sin(e)))
    q=(-d).to_track_quat('-Z','Y'); c.rotation_euler=q.to_euler(); M=np.array(q.to_matrix()).T  # world->cam
    p=(M@np.asarray(pts,float).T).T; tx=18/lens*(1 if W>=H else W/H); ty=tx*H/W; tx*=fill; ty*=fill
    # smallest distance with every point inside: |x-cx|<=(D-z)tx , solve by iteration on centre
    cx,cy=(p[:,0].max()+p[:,0].min())/2,(p[:,1].max()+p[:,1].min())/2
    for _ in range(40):
        D=max((np.abs(p[:,0]-cx)/tx+p[:,2]).max(),(np.abs(p[:,1]-cy)/ty+p[:,2]).max()); u=(p[:,0]-cx)/(D-p[:,2]); v=(p[:,1]-cy)/(D-p[:,2])
        cx+=(u.max()+u.min())/2*D*.8; cy+=(v.max()+v.min())/2*D*.8
    c.location=q@Vector((cx+shift[0]*tx*D,cy+shift[1]*ty*D,D)); return c
def render(path): bpy.context.scene.render.filepath=path; bpy.ops.render.render(write_still=True)
