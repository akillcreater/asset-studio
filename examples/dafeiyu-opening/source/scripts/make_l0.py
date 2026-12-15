# L0 keyframe fallback: deterministic cel-style illustration in Pillow (no text baked in)
from PIL import Image, ImageDraw, ImageChops
import random, math, os

S = 2
W, H = 1920, 1080
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "l0_keyframe.png")
os.makedirs(os.path.dirname(OUT), exist_ok=True)
im = Image.new("RGBA", (W * S, H * S), "#081721")
d = ImageDraw.Draw(im)

def B(box):
    return tuple(int(v * S) for v in box)

def P(pts):
    return [(int(x * S), int(y * S)) for x, y in pts]

def E(box, fill=None, outline=None, width=0):
    d.ellipse(B(box), fill=fill, outline=outline, width=int(width * S))

def R(box, r, fill=None, outline=None, width=0):
    d.rounded_rectangle(B(box), radius=int(r * S), fill=fill, outline=outline, width=int(width * S))

def PLY(pts, fill=None, outline=None, width=0):
    d.polygon(P(pts), fill=fill)
    if outline and width:
        d.line(P(pts + [pts[0]]), fill=outline, width=int(width * S), joint="curve")

def LN(pts, fill, width):
    d.line(P(pts), fill=fill, width=int(width * S), joint="curve")

def AR(box, a, b, fill, width):
    d.arc(B(box), a, b, fill=fill, width=int(width * S))

# ---------------- room / wall ----------------
d.rectangle(B((0, 0, W, H)), fill="#08151F")
PLY([(1140, 0), (1920, 0), (1920, 1080), (1230, 1080), (1330, 640)], "#06121B")
R((1185, 130, 1210, 900), 12, "#0D2632")
R((1265, 0, 1290, 1080), 8, "#0A1C27")
# floor
PLY([(0, 905), (1920, 870), (1920, 1080), (0, 1080)], "#071017")
LN([(0, 950), (1920, 915)], "#0F222D", 4)
LN([(1180, 1080), (1370, 905)], "#0C1D27", 5)
LN([(400, 1080), (560, 925)], "#0B1A23", 5)

# ---------------- winter window scene (clipped) ----------------
win = Image.new("RGBA", im.size, (0, 0, 0, 0))
d = ImageDraw.Draw(win)
d.rectangle(B((140, 90, 1120, 868)), fill="#10304C")
d.rectangle(B((140, 420, 1120, 868)), fill="#18405D")
d.rectangle(B((140, 640, 1120, 868)), fill="#22536F")
# stars & crescent moon
rnd = random.Random(17)
for _ in range(28):
    sx = rnd.randint(180, 1080); sy = rnd.randint(130, 430)
    rr = rnd.choice([1.5, 2, 2.5])
    E((sx - rr, sy - rr, sx + rr, sy + rr), "#BFDDEB")
E((756, 118, 1004, 366), "#173C58")       # moon halo, flat cel ring
E((812, 168, 948, 304), "#F6E2AA")        # moon
E((846, 152, 970, 280), "#17405D")        # crescent cut
# stylised clouds
for cx, cy, rx, ry in [(420, 260, 150, 30), (520, 236, 105, 28), (760, 370, 170, 26), (874, 346, 100, 24)]:
    E((cx - rx, cy - ry, cx + rx, cy + ry), "#234C66")
# far snowy peaks
PLY([(140, 690), (300, 500), (430, 625), (560, 470), (720, 640), (860, 520), (1030, 670), (1120, 600), (1120, 868), (140, 868)], "#1B3E57")
PLY([(300, 500), (345, 548), (314, 564), (286, 536), (263, 561), (247, 577)], "#9EC2D3")
PLY([(560, 470), (606, 523), (566, 540), (545, 515), (512, 548), (486, 566)], "#B5D4E1")
PLY([(860, 520), (899, 562), (875, 580), (845, 553), (819, 573), (802, 584)], "#8FB6C9")
# mid snowy hill
E((80, 620, 720, 930), "#6F9CB2")
E((520, 650, 1260, 980), "#8FB9CD")
# little snow-capped house (left)
R((186, 690, 352, 840), 6, "#122B3D")
PLY([(166, 700), (269, 610), (372, 700)], "#D8EBF2", "#0D2230", 6)
R((222, 730, 268, 792), 4, "#F4B659", "#0B1E2B", 5)
R((282, 730, 324, 792), 4, "#F4B659", "#0B1E2B", 5)
LN([(245, 730), (245, 792)], "#122B3D", 4)
LN([(303, 730), (303, 792)], "#122B3D", 4)
R((160, 790, 360, 844), 5, "#E3F1F6")
# little house (right)
R((872, 700, 1090, 838), 6, "#0F2537")
PLY([(852, 712), (974, 612), (1104, 712)], "#CDE5EE", "#0C2131", 6)
R((904, 746, 952, 802), 4, "#F4B659", "#0B1E2B", 5)
R((992, 748, 1040, 804), 4, "#F4B659", "#0B1E2B", 5)
R((860, 792, 1100, 842), 4, "#E3F1F6")
# snowy foreground ground
E((80, 760, 1250, 1020), "#D4E9F0")
E((400, 810, 1300, 1010), "#BFDDE8")
E((140, 800, 420, 910), "#E8F4F8")
# bare winter branch with snow lines (right)
LN([(1080, 840), (1050, 720), (1020, 640), (1027, 548), (1000, 470)], "#0B1F2D", 11)
LN([(1020, 640), (972, 594), (944, 530)], "#0B1F2D", 7)
LN([(1027, 560), (1072, 510), (1082, 460)], "#0B1F2D", 7)
LN([(1000, 480), (970, 443), (962, 396)], "#0B1F2D", 5)
LN([(954, 566), (924, 552)], "#0B1F2D", 5)
LN([(1058, 708), (1090, 676)], "#0B1F2D", 5)
for bx, by in [(1014, 610), (1014, 560), (1076, 500), (966, 524), (1074, 698), (956, 432)]:
    E((bx - 8, by - 5, bx + 8, by + 5), "#E8F4F8")
# street lamp with layered flat glow
E((298, 396, 502, 600), "#315A73")
E((330, 428, 470, 568), "#7E8D89")
E((366, 454, 434, 522), "#F7C766")
R((376, 516, 424, 600), 8, "#204456", "#0A1B27", 5)
LN([(400, 590), (400, 790)], "#0A1B27", 12)
LN([(400, 590), (400, 790)], "#315062", 4)
R((368, 780, 432, 802), 8, "#0A1B27")
# snowflakes inside window
for _ in range(95):
    sx = rnd.randint(156, 1104); sy = rnd.randint(110, 852)
    rr = rnd.choice([1.8, 2.2, 2.8, 3.4, 4.2])
    E((sx - rr, sy - rr, sx + rr, sy + rr), "#ECF7FB")

mask = Image.new("L", im.size, 0)
md = ImageDraw.Draw(mask)
md.ellipse(B((140, 90, 1120, 1070)), fill=255)
md.rectangle(B((140, 580, 1120, 868)), fill=255)
win.putalpha(ImageChops.multiply(win.getchannel("A"), mask))
im = Image.alpha_composite(im, win)
d = ImageDraw.Draw(im)

# window frame / mullions / sill
AR((114, 64, 1146, 1096), 180, 360, "#041018", 52)
AR((140, 90, 1120, 1070), 180, 360, "#C8AF83", 30)
LN([(140, 580), (140, 868)], "#041018", 52)
LN([(140, 580), (140, 868)], "#C8AF83", 30)
LN([(1120, 580), (1120, 868)], "#041018", 52)
LN([(1120, 580), (1120, 868)], "#C8AF83", 30)
LN([(630, 112), (630, 868)], "#0D2937", 18)
LN([(160, 570), (1100, 570)], "#0D2937", 18)
LN([(630, 112), (630, 868)], "#537582", 3)
LN([(160, 570), (1100, 570)], "#537582", 3)
R((78, 842, 1182, 912), 18, "#1C3A49", "#041018", 8)
R((100, 850, 1160, 868), 8, "#4A6B76")
# snow drifted on sill
for box in [(110, 826, 310, 863), (300, 840, 390, 861), (960, 828, 1170, 864), (1050, 840, 1190, 872)]:
    E(box, "#E8F4F8")

# ---------------- projector beam overlay ----------------
ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
od = ImageDraw.Draw(ov)
od.polygon(P([(1708, 88), (1724, 134), (880, 1020), (300, 870)]), fill=(255, 194, 100, 20))
od.polygon(P([(1708, 98), (1717, 120), (820, 925), (500, 880)]), fill=(255, 236, 174, 22))
od.polygon(P([(1700, 110), (1710, 124), (1180, 900), (1020, 900)]), fill=(255, 214, 130, 18))
im = Image.alpha_composite(im, ov)
d = ImageDraw.Draw(im)
# projector body top-right
R((1716, 48, 1900, 154), 22, "#14313D", "#041018", 8)
R((1760, 60, 1880, 80), 8, "#2F5964")
E((1680, 78, 1740, 140), "#0A1B24", "#041018", 7)
E((1690, 88, 1728, 126), "#F4B457")
LN([(1820, 154), (1820, 220)], "#0B1F2A", 18)
R((1784, 208, 1860, 232), 10, "#14313D", "#041018", 6)
# floating dust motes
rr = random.Random(5)
for _ in range(26):
    t = rr.random(); px = 1710 - (t * 900) + rr.randint(-60, 80); py = 110 + t * 700 + rr.randint(-80, 80)
    r0 = rr.choice([2, 3, 4, 5])
    E((px - r0, py - r0, px + r0, py + r0), "#F2D79A")

# ---------------- potted pink-flowered stone lotus (news motif) ----------------
# rosette leaves: two rings of pointed, powdery sage petals
lcx, lcy = 196, 772
for ring_r, petal_len, petal_w, col in [(28, 40, 15, "#7FA79F"), (14, 33, 12, "#A8C9BD")]:
    for k in range(9):
        a = math.radians(k * 40 + (12 if ring_r == 14 else 0))
        ux, uy = math.cos(a), math.sin(a)
        vx, vy = -uy, ux
        bx, by = lcx + ux * ring_r * 0.2, lcy + uy * ring_r * 0.2
        tx, ty = lcx + ux * (ring_r + petal_len), lcy + uy * (ring_r + petal_len)
        mx, my = lcx + ux * (ring_r + petal_len * 0.55), lcy + uy * (ring_r + petal_len * 0.55)
        PLY([(bx, by), (mx - vx * petal_w, my - vy * petal_w), (tx, ty),
             (mx + vx * petal_w, my + vy * petal_w)], col, "#25424B", 4)
E((lcx - 9, lcy - 9, lcx + 9, lcy + 9), "#E8B3BF", "#25424B", 3)
# three thin flower stems with small pink blossoms
for ex, ey in [(168, 698), (208, 676), (237, 704)]:
    LN([(lcx, lcy - 4), (ex + (lcx - ex) * 0.4, ey + 34), (ex, ey)], "#8FB3A8", 4)
    for k in range(5):
        a = math.radians(k * 72 - 90)
        fx = ex + math.cos(a) * 9; fy = ey + math.sin(a) * 9
        E((fx - 8, fy - 8, fx + 8, fy + 8), "#F4A7BA", "#6B2A3A", 2)
    E((ex - 5, ey - 5, ex + 5, ey + 5), "#F9D36F")
# terracotta pot
PLY([(154, 806), (248, 806), (238, 856), (166, 856)], "#C46B5C", "#2A1718", 7)
R((148, 796, 256, 816), 8, "#E58A75", "#2A1718", 6)
LN([(172, 830), (228, 830)], "#A25048", 4)

# ---------------- cinema seat ----------------
R((238, 486, 1140, 1075), 170, "#6D1C32", "#210D15", 12)
R((280, 520, 1098, 1020), 150, "#983347")
R((312, 492, 1068, 600), 58, "#B44B57", "#2A111A", 9)
R((340, 512, 1040, 548), 20, "#CB6470")
for tx in [352, 1012]:
    LN([(tx, 592), (tx, 980)], "#6A1D30", 5)
for ty in [660, 790, 920]:
    E((338, ty - 14, 366, ty + 14), "#4F1728")
    E((1008, ty - 14, 1036, ty + 14), "#4F1728")

# ---------------- big fat fish (cel-shaded) ----------------
# tail
PLY([(896, 690), (1040, 566), (1028, 694), (1082, 810), (922, 782)], "#E18A32", "#2A1718", 11)
LN([(960, 706), (1028, 605)], "#B96227", 5)
LN([(960, 720), (1044, 788)], "#B96227", 5)
# dorsal fin
PLY([(558, 512), (604, 388), (666, 468), (724, 418), (786, 480), (834, 416), (852, 520)], "#E58A31", "#2A1718", 11)
LN([(610, 480), (604, 400)], "#B56226", 5)
LN([(724, 480), (724, 430)], "#B56226", 5)
LN([(812, 490), (830, 430)], "#B56226", 5)
# body: base shadow / main colour / belly light
E((425, 465, 970, 940), "#D6762C", "#2A1718", 12)
E((440, 455, 950, 910), "#F1A23F")
E((500, 610, 880, 925), "#FFD28C")
E((520, 520, 820, 608), "#FFC56C")
E((425, 465, 970, 940), outline="#2A1718", width=12)
# cheeks
E((552, 700, 620, 744), "#EF7A70")
E((810, 700, 878, 744), "#EF7A70")
# eyes
E((585, 590, 682, 690), "#FFF8E8", "#2A1718", 7)
E((755, 590, 852, 690), "#FFF8E8", "#2A1718", 7)
E((622, 624, 672, 674), "#17242C")
E((792, 624, 842, 674), "#17242C")
E((648, 634, 668, 654), "#FFFFFF")
E((818, 634, 838, 654), "#FFFFFF")
E((632, 656, 642, 666), "#B6D9E5")
E((802, 656, 812, 666), "#B6D9E5")
# round glasses
E((558, 566, 706, 714), outline="#2A1B16", width=10)
E((728, 566, 876, 714), outline="#2A1B16", width=10)
LN([(706, 637), (728, 637)], "#2A1B16", 10)
LN([(876, 628), (948, 604)], "#2A1B16", 10)
# smile
AR((686, 698, 756, 756), 22, 158, "#2A1718", 7)
# little pectoral fin
E((742, 752, 836, 798), "#FFBE60", "#2A1718", 8)
LN([(766, 770), (800, 776)], "#C98232", 4)
# teal knitted scarf band
R((506, 804, 906, 892), 42, "#1F7F86", "#13252B", 10)
for sx in [558, 614, 670, 726, 782, 838]:
    R((sx, 816, sx + 26, 878), 11, "#54B8B2")
R((506, 804, 906, 892), 42, outline="#13252B", width=10)
# scarf tail and fringe
PLY([(548, 880), (640, 880), (622, 1002), (538, 990)], "#1F7F86", "#13252B", 10)
PLY([(552, 918), (630, 918), (624, 940), (548, 940)], "#54B8B2")
PLY([(546, 958), (618, 958), (614, 978), (542, 978)], "#54B8B2")
for fx in range(546, 624, 16):
    LN([(fx, 994), (fx - 3, 1022)], "#2D9CA1", 6)
R((562, 852, 648, 926), 26, "#2D979D", "#13252B", 9)
LN([(590, 870), (616, 906)], "#7AD4C8", 4)

# ---------------- foreground armrest + film reel prop ----------------
R((188, 974, 1145, 1120), 72, "#4B1425", "#1D0B12", 12)
R((220, 984, 1112, 1014), 14, "#7B2536")
R((146, 862, 290, 1100), 62, "#57182B", "#1D0B12", 10)
R((164, 878, 270, 920), 18, "#823147")
# film reel
E((70, 940, 208, 1078), "#12232D", "#041018", 8)
E((78, 948, 200, 1070), outline="#F1BB56", width=5)
for k in range(5):
    a = math.radians(k * 72 + 18)
    hx = 139 + math.cos(a) * 38; hy = 1009 + math.sin(a) * 38
    E((hx - 13, hy - 13, hx + 13, hy + 13), "#061019")
E((126, 996, 152, 1022), "#F1BB56")
# a curling film strip from the reel (behind title-card zone)
LN([(204, 962), (288, 908), (360, 900), (420, 932), (492, 918)], "#D8B46C", 16)
for fx in [220, 260, 300, 340, 380, 420, 460]:
    E((fx - 4, 906 - (fx - 220) * 0.12, fx + 4, 914 - (fx - 220) * 0.12), "#0B1A22")
# a few warm sparkles on wall (right)
for sx, sy, sr in [(1260, 320, 7), (1830, 400, 9), (1560, 500, 5), (1220, 700, 5)]:
    LN([(sx - sr, sy), (sx + sr, sy)], "#F5D78E", 3)
    LN([(sx, sy - sr), (sx, sy + sr)], "#F5D78E", 3)

# ---------------- finalize ----------------
im = im.convert("RGB").resize((W, H), Image.LANCZOS)
im.save(OUT, optimize=True)
print("saved", OUT, im.size)
