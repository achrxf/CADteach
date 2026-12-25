import cv2,os,glob,sys,numpy as np
def soft(im,l,t,r,b):
    """fade the alpha to nothing at the picture's edges, so the floor shadow never ends in a line"""
    h,w=im.shape[:2]; e=lambda n,a,c:np.clip(np.minimum((np.arange(n)+.5)/max(1e-6,a*n) if a else 9,(n-np.arange(n)-.5)/max(1e-6,c*n) if c else 9),0,1); k=lambda x:x*x*(3-2*x)
    im=im.copy(); im[...,3]=(im[...,3]*np.outer(k(e(h,t,b)),k(e(w,l,r)))).astype(np.uint8); return im
R='/home/claude/cadteach/img/'; os.makedirs(R+'home/seq',exist_ok=True); os.makedirs(R+'parts',exist_ok=True)
W=lambda f,im,q:cv2.imwrite(f,im,[cv2.IMWRITE_WEBP_QUALITY,q])
for f in sorted(glob.glob('/home/claude/work/hero_out/f*.png')): W(R+f'home/seq/f{int(os.path.basename(f)[1:4]):02d}.webp',cv2.imread(f,-1),76)
for n,o in (('st_hero','hero'),('st_tools','tools')):
    im=cv2.imread(f'/home/claude/work/{n}.png',-1)
    if im is None or im.shape[1]<900: print('not yet',n); continue
    im=soft(im,.10,.20,.10,.20) if o=='hero' else soft(im,.08,.0,.08,.08); W(R+f'home/{o}.webp',im,84)
    if o=='hero': W(R+'home/hero-900.webp',cv2.resize(im,(900,500),interpolation=cv2.INTER_AREA),82)
for f in glob.glob('/home/claude/work/parts_out/*.webp'):
    d=R+'parts/'+os.path.basename(f)
    if not os.path.exists(d) or os.path.getmtime(d)<os.path.getmtime(f): W(d,soft(cv2.imread(f,-1),.07,.05,.07,.07),86)
print(len(os.listdir(R+'home/seq')),len(os.listdir(R+'parts')),sum(os.path.getsize(x) for x in glob.glob(R+'home/seq/*'))//1024,'KB seq')
