#!/usr/bin/env python3
"""Sharpen the captures that are still shown as pictures (classic tabbed windows, FBM, small windows).

    python3 scripts/dialogs/sharpen.py RAW_DIR key [key…] | all | png

Takes the raw capture when it has the size of the published picture (else the picture itself), flattens the
JPEG noise in flat areas, scales 2× and sharpens the text, and makes everything outside the window's frame
transparent. The size in js/data/dialog-spots.js stays the 1× size, so every hotspot keeps its place."""
import sys, os, cv2, numpy as np
RAW, keys = sys.argv[1], sys.argv[2:]
import json, re
SIZE = {m[0]: int(m[1]) for m in re.findall(r'"img":"([^"]+)","w":(\d+)', open(os.path.join(os.path.dirname(__file__), '../../js/data/dialog-spots.js')).read())}
OUT = os.path.join(os.path.dirname(__file__), '../../img/mc2025/dlg/')
if keys == ['all']: keys = [f[:-5] for f in sorted(os.listdir(OUT)) if f.endswith('.webp')]
if keys == ['png']:  # the page and panel pictures: img/mc2025/*.png, img/mc2025/cad/*.png -> .webp at 2x
    import glob; keys = [f[:-4] for f in glob.glob(OUT + '../*.png') + glob.glob(OUT + '../cad/*.png')]
for key in keys:
    png = os.path.exists(key + '.png'); name = key if png else key.replace('/', '_').replace('@', '_')
    dst = name + '.png' if png else OUT + name + '.webp'; cur = cv2.imread(dst, cv2.IMREAD_UNCHANGED)
    if cur is None: print('skip', key); continue
    from_spots = None if png else SIZE.get('img/mc2025/dlg/' + name + '.webp')
    if from_spots and cur.shape[1] != from_spots: print('done', key); continue
    raw = None if png else cv2.imread(f'{RAW}/{name}.jpg')
    im = raw if raw is not None and raw.shape[:2] == cur.shape[:2] else cur[..., :3]
    h, w = im.shape[:2]
    if key == 'start-hole/main': im = im.copy(); im[4:30, 78:452] = im[8, 300]  # the title held a path with a user name
    # flat areas to one colour: where the 5×5 neighbourhood is almost even, take its median
    med = cv2.medianBlur(im, 5); spread = cv2.dilate(im, np.ones((5, 5))).astype(int) - cv2.erode(im, np.ones((5, 5))).astype(int)
    im = np.where((spread.max(2) < 8)[..., None], med, im)
    up = cv2.resize(im, (w * 2, h * 2), interpolation=cv2.INTER_LANCZOS4)
    soft = cv2.GaussianBlur(up, (0, 0), 1.3); up = cv2.addWeighted(up, 1.9, soft, -0.9, 0)
    bg = cv2.medianBlur(up, 21); near = np.abs(up.astype(int) - bg).max(2) < 6; up = np.where(near[..., None], bg, up)  # no specks round the letters
    # the window: from the red title bar's left and right ends down to the last light row
    red = (im[..., 2] > 140) & (im[..., 1] < 70) & (im[..., 0] < 70); rows = np.where(red.mean(1) > .6)[0]
    a = np.full((h, w), 255, np.uint8)
    if len(rows) and rows[0] < 12:
        cols = np.where(red[rows[len(rows) // 2]])[0]; x0, x1, y0 = cols[0], cols[-1], rows[0]
        light = (im[:, x0 + 20:x1 - 20].min(2) > 225).mean(1); y1 = np.where(light > .6)[0].max()
        a[:] = 0; a[y0:y1 + 1, x0:x1 + 1] = 255
    a = cv2.resize(a, (w * 2, h * 2), interpolation=cv2.INTER_NEAREST)
    out = name + '.webp' if png else os.environ.get('OUT', OUT) + '/' + name + '.webp'
    cv2.imwrite(out, np.dstack([up, a]), [cv2.IMWRITE_WEBP_QUALITY, 80]); print(key, w, h)
