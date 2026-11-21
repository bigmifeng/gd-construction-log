import os, zipfile, time, sys

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dist")
PAIRS = [
    ("施工日志批量生成器-Win64", "施工日志批量生成器-Win64", "施工日志批量生成器-Win64-便携版.zip"),
    ("施工日志批量生成器-Win32", "施工日志批量生成器-Win32", "施工日志批量生成器-Win32-便携版.zip"),
]

for srcRel, top, zname in PAIRS:
    src = os.path.join(BASE, srcRel)
    out = os.path.join(BASE, zname)
    t0 = time.time()
    files = []
    for root, dirs, fs in os.walk(src):
        for f in fs:
            p = os.path.join(root, f)
            files.append((p, os.path.join(top, os.path.relpath(p, src))))
    total = sum(os.path.getsize(p) for p, _ in files)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=6, allowZip64=True) as z:
        for p, arc in files:
            z.write(p, arc)
    print(f"{zname}: {len(files)} 个文件, 原始 {total/1048576:.1f} MB -> 压缩后 {os.path.getsize(out)/1048576:.1f} MB, 用时 {time.time()-t0:.0f}s", flush=True)
