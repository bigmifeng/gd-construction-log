from PIL import Image, ImageDraw
S = 1024
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

def rr(box, r, fill):
    d.rounded_rectangle(box, radius=r, fill=fill)

# 底板：蓝色圆角方块 + 竖向渐变
base = Image.new("RGBA", (S, S), (0, 0, 0, 0))
bd = ImageDraw.Draw(base)
top, bot = (0x2F, 0x77, 0xC6), (0x16, 0x45, 0x80)
for y in range(S):
    t = y / (S - 1)
    c = tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,)
    bd.line([(0, y), (S, y)], fill=c)
mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.225), fill=255)
img.paste(base, (0, 0), mask)

# 白色纸张 + 折角
px0, py0, px1, py1 = int(S * .225), int(S * .135), int(S * .775), int(S * .865)
# 纸张阴影
sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
ImageDraw.Draw(sh).rounded_rectangle([px0 + 10, py0 + 14, px1 + 10, py1 + 14], radius=int(S * .045), fill=(9, 30, 55, 90))
img.alpha_composite(sh.filter(__import__("PIL.ImageFilter", fromlist=["GaussianBlur"]).GaussianBlur(12)))
d = ImageDraw.Draw(img)
rr([px0, py0, px1, py1], int(S * .045), (255, 255, 255, 255))

# 顶部蓝色标题条
hh = int((py1 - py0) * .21)
rr([px0, py0, px1, py0 + hh], int(S * .045), (0x1F, 0x5F, 0xA8, 255))
d.rectangle([px0, py0 + hh - int(S * .03), px1, py0 + hh], fill=(0x1F, 0x5F, 0xA8, 255))
# 标题条内三根白短线（表头格子）
for i, frac in enumerate((.30, .55, .78)):
    w = (px1 - px0) * .16
    cx = px0 + (px1 - px0) * frac
    d.rounded_rectangle([cx - w / 2, py0 + hh * .34, cx + w / 2, py0 + hh * .66], radius=int(S * .012), fill=(255, 255, 255, 235))

# 正文横线
lw = px1 - px0
ys = [py0 + hh + (py1 - py0 - hh) * f for f in (.13, .27, .41, .55)]
widths = [.72, .58, .70, .44]
for y, wf in zip(ys, widths):
    d.rounded_rectangle([px0 + lw * .13, y, px0 + lw * (.13 + wf * .74), y + (py1 - py0) * .055],
                        radius=int(S * .012), fill=(0xC2, 0xCB, 0xD6, 255))

# 右下角绿色对勾徽标
cr = int(S * .145)
cx, cy = int(S * .775), int(S * .80)
d.ellipse([cx - cr, cy - cr, cx + cr, cy + cr], fill=(0x17, 0xA0, 0x5A, 255), outline=(255, 255, 255, 255), width=int(S * .022))
d.line([(cx - cr * .42, cy + cr * .03), (cx - cr * .08, cy + cr * .38), (cx + cr * .45, cy - cr * .35)],
       fill=(255, 255, 255, 255), width=int(S * .052), joint="curve")

img = img.convert("RGBA")
img.resize((512, 512), Image.LANCZOS).save("icon-512.png")
img.save("icon.ico", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print("icon.ico ok")
