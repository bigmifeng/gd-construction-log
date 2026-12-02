import os, sys, time, zipfile

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dist")
JOBS = [
    ("施工日志批量生成器-Win64", "GD-Log-Win64-portable.zip"),
    ("施工日志批量生成器-Win32", "GD-Log-Win32-portable.zip"),
    ("施工日志批量生成器-Win64", "施工日志批量生成器-Win64-便携版.zip"),
    ("施工日志批量生成器-Win32", "施工日志批量生成器-Win32-便携版.zip"),
]

for srcRel, zname in JOBS:
    src = os.path.join(BASE, srcRel)
    out = os.path.join(BASE, zname)
    t0 = time.time()
    files = []
    for root, dirs, fs in os.walk(src):
        for f in fs:
            p = os.path.join(root, f)
            files.append((p, srcRel + "/" + os.path.relpath(p, src).replace("\\", "/")))
    total = sum(os.path.getsize(p) for p, _ in files)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=6, allowZip64=True) as z:
        for p, arc in files:
            z.write(p, arc)
    dt = time.time() - t0
    print(f"{zname}  {len(files)} files  {total/1e6:.0f}MB -> {os.path.getsize(out)/1e6:.1f}MB  {dt:.0f}s", flush=True)
print("DONE")
