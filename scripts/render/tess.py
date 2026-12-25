import json,sys,numpy as np,cadquery as cq,os
R='/home/claude/cadteach/'
for p in json.load(open('parts.json')):
    o=f"mesh/{p['id']}.npz"
    if os.path.exists(o): continue
    s=cq.importers.importStep(R+p['file']).val()
    v,t=s.tessellate(0.03,0.08)
    np.savez_compressed(o,v=np.array([[a.x,a.y,a.z] for a in v],np.float32),t=np.array(t,np.int32))
