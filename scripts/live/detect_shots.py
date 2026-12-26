import sys, os, json, glob, subprocess, tempfile
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0,'/home/claude/cadteach/scripts/live')
os.environ['OMP_THREAD_LIMIT']='1'
from PIL import Image, ImageOps
def words(im):
    S=3; g=im.convert('L'); big=ImageOps.autocontrast(g.resize((g.width*S,g.height*S),Image.LANCZOS))
    with tempfile.NamedTemporaryFile(suffix='.png',delete=False) as f: big.save(f.name)
    out=subprocess.run(['tesseract',f.name,'-','--psm','11','-l','eng','tsv'],capture_output=True,text=True).stdout
    os.unlink(f.name); ws=[]
    for l in out.splitlines()[1:]:
        p=l.split('\t')
        if len(p)<12 or not p[11].strip() or float(p[10])<20: continue
        ws.append((p[11],int(p[6])/S,int(p[7])/S,int(p[8])/S,int(p[9])/S))
    return ws
def run(a):
    src,dst=a
    if os.path.exists(dst): return
    import autogen
    im=Image.open(src).convert('RGB'); W,H=im.size
    if abs(W-1138)>6: json.dump({'W':W,'H':H,'items':None,'words':words(im)},open(dst,'w')); return
    pass
    t=tempfile.mktemp(suffix='.png'); im.save(t); ws=words(im)
    def ocr(img,box,scale=4,psm=7):
        x,y,w,h=box
        r=[q for q in ws if x-3<=q[1]+q[3]/2<=x+w+3 and y-3<=q[2]+q[4]/2<=y+h+3]
        return ' '.join(q[0] for q in sorted(r,key=lambda q:q[1])).replace('|','l').replace('’',"'")
    autogen.ocr=ocr
    try: it=autogen.detect(t,panel=((458,88,1130,888) if '/2d/' in src or '/3d/' in src else (243,80,W-13,H-34)))
    except Exception as e: it=None; print(src,e)
    os.unlink(t)
    json.dump({'W':W,'H':H,'items':it,'words':ws},open(dst,'w'),default=int)
if __name__=='__main__':
    base='/home/claude/work/cap'; out='/home/claude/work/mx/det'; jobs=[]
    for d in ('25','25/3d','25/2d','22'):
        for f in sorted(glob.glob(f'{base}/{d}/*.jpg')):
            o=f'{out}/{d.replace("/","_")}'; os.makedirs(o,exist_ok=True)
            jobs.append((f,f'{o}/{os.path.basename(f)[:-4]}.json'))
    with ProcessPoolExecutor(2) as ex: list(ex.map(run,jobs))
    print('done',len(jobs))
