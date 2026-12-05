"""OCR every raw Mastercam capture (raw/<page key with / and @ as _>.jpg, 1136 px wide) into ocr.json.
Run from a folder holding raw/: python3 scripts/dialogs/ocr.py, then move ocr.json next to build.py."""
import glob, json, subprocess, os, sys
from PIL import Image, ImageOps
from concurrent.futures import ThreadPoolExecutor
def run(f):
    im = Image.open(f).convert('L'); W,H = im.size
    S = 3
    big = ImageOps.autocontrast(im.resize((W*S,H*S), Image.LANCZOS))
    tmp = f.replace('.jpg','.ocr.png'); big.save(tmp)
    out = subprocess.run(['tesseract', tmp, '-', '--psm', '11', '-l', 'eng', 'tsv'], capture_output=True, text=True).stdout
    os.remove(tmp)
    words=[]
    for line in out.splitlines()[1:]:
        p=line.split('\t')
        if len(p)<12 or not p[11].strip(): continue
        conf=float(p[10])
        if conf<30: continue
        words.append({'t':p[11],'x':int(p[6])/S,'y':int(p[7])/S,'w':int(p[8])/S,'h':int(p[9])/S,'c':conf})
    return os.path.basename(f)[:-4], {'W':W,'H':H,'words':words}
res = dict(ThreadPoolExecutor(8).map(run, sorted(glob.glob('raw/*.jpg'))))
json.dump(res, open('ocr.json','w'))
print(len(res), sum(len(v['words']) for v in res.values()))
