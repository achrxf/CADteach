# Pictures of the site

Rendered with Blender (`pip install bpy` in a Python 3.13 venv, Cycles on the CPU), except the toolpath tiles, which are frames of the site's own backplots. The scripts work in a scratch folder (`/home/claude/work` in the code: change it) and `pack.py` writes the webp files into `img/`.

- `hero_geo.py` the home page part: every cut is a swept tool (shapely), the stock a stack of slabs. `OPS` holds the operations and their share of the timeline; `STEPS` in js/views/home.js uses the same shares.
- `hero_r.py 60` the 60 scroll frames. `stills.py hero|tools` the two big pictures.
- `tess.py`, then `parts_r.py ""`: one picture per practice part, in its own metal. It reads `parts.json` (id, STEP file, mat, matId) and skips pictures that exist.
- `ops.cjs [id,…]` needs the site on port 8765: one transparent frame per toolpath into `img/ops/`.
- `tools_r.py "" 40`: one picture per tool type (`img/tools`). `asm_r.py "" 16`: each job's part in its metal with its mates in frosted blue (`img/asm`, skips pictures that exist); `parts_kind.py` lists what each assembly holds. `pack31.py` writes both as webp.
