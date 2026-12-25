import cv2,glob,os,sys
src=open('/home/claude/work/pack.py').read(); exec(src[:src.index("R='/home")])
R='/home/claude/cadteach/img/'
for d,o,q in (('tools_out','tools',86),('asm_out','asm',84)):
    os.makedirs(R+o,exist_ok=True); n=0
    for f in glob.glob(f'/home/claude/work/{d}/*.png'):
        im=cv2.imread(f,-1)
        if im is None: continue
        if o=='asm': im[...,3]=cv2.bilateralFilter(cv2.medianBlur(im[...,3],3),11,70,5)  # see-through mates: their alpha is grainy
        sh=(im[...,:3].max(2)<60)&(im[...,3]<235); wide=soft(im,.2,.2,.2,.28); im[...,3]=np.where(sh,wide[...,3],im[...,3])  # the floor shadow fades out long before the edge
        cv2.imwrite(R+f'{o}/{os.path.basename(f)[:-4]}.webp',soft(im,.05,.05,.05,.07),[cv2.IMWRITE_WEBP_QUALITY,q]); n+=1
    print(o,n,sum(os.path.getsize(x) for x in glob.glob(R+o+'/*'))//1024,'KB')
