#!/usr/bin/env python3
"""Gera scene.rml do Bibo (personagem ORIGINAL do rs-motion, uso liberado).

CONSTRUÇÃO COERENTE (regra p/ qualquer personagem — humano, animal ou
criatura inventada): massas conectadas (ombro contínuo com o tronco,
quadril sob a barra da camisa), membros nascendo DENTRO da massa (pivô
sobreposto, nunca bola solta), roupa sobre o corpo (manga = trecho do
braço, gola sobre o pescoço), cabelo como massa única sobre o crânio,
detalhe só com função (nada de círculo decorativo na barriga).
Política de pintura do Rive: o PRIMEIRO filho desenha POR CIMA —
emitimos os filhos em ordem reversa da desejada (baixo->cima).
Uso: python3 gen.py && rive . --verify
"""
import math

n = [100]
ids = {}
def nid(name):
    n[0] += 1
    ids[name] = f"0:{n[0]}"
    return ids[name]

NAMES = ["bibo", "legL", "legR", "torso", "armL", "elbowL", "armR", "elbowR", "head", "eyeL", "eyeR", "mouth"]
for k in NAMES:
    nid(k)

SKIN = "FFFFD9B3"; SKIN_D = "FFE8B48C"; HAIR = "FF4A2E1F"; SHIRT = "FF2F7FB8"; SHIRT_D = "FF256B99"
PANTS = "FF2A3A5E"; SHOE = "FF1E2438"; WHITE = "FFFFFFFF"; PUPIL = "FF1A1A22"; MOUTH_C = "FF7A2420"
CHEEK = "8CF29B8F"; BROW = "FF2A1A12"

def fill(c):
    return f'<Fill name="Fill"><SolidColor colorValue="{c}" name="Color"/></Fill>'

def ell(name, x, y, w, h, c):
    return f'<Shape x="{x}" y="{y}" name="{name}" id="{nid(name + "_" + str(x))}"><Ellipse width="{w}" height="{h}" name="P"/>{fill(c)}</Shape>'

def rect(name, x, y, w, h, c, r, rot=0):
    ro = f' rotation="{rot}"' if rot else ""
    return f'<Shape x="{x}" y="{y}"{ro} name="{name}" id="{nid(name + "_" + str(x))}"><Rectangle width="{w}" height="{h}" cornerRadiusTL="{r}" name="P"/>{fill(c)}</Shape>'

def tri(name, x, y, w, h, c, rot=0):
    ro = f' rotation="{rot}"' if rot else ""
    return f'<Shape x="{x}" y="{y}"{ro} name="{name}" id="{nid(name + "_" + str(x))}"><Triangle width="{w}" height="{h}" name="P"/>{fill(c)}</Shape>'

def grp(name, x, y, desired_bottom_to_top):
    inner = "".join(reversed(desired_bottom_to_top))
    return f'<Shape x="{x}" y="{y}" name="{name}" id="{ids[name]}">{inner}</Shape>'

def subgrp(name, x, y, desired_bottom_to_top):
    inner = "".join(reversed(desired_bottom_to_top))
    return f'<Shape x="{x}" y="{y}" name="{name}" id="{nid(name + "_" + str(x))}">{inner}</Shape>'

# ---- pernas (pivô no quadril; sapato sobrepõe a barra da calça) ----
def leg(side, gx):
    return grp("leg" + side, gx, 370, [
        rect("pant" + side, 0, 66, 36, 132, PANTS, 16),
        ell("shoe" + side, 3, 130, 48, 22, SHOE),
    ])

# ---- braços (pivô DENTRO do ombro; manga é o trecho superior do braço) ----
def arm(side, sgn):
    elbow_inner = "".join(reversed([
        rect("fore" + side, 0, 34, 27, 88, SKIN, 13),
        ell("hand" + side, 0, 86, 36, 36, SKIN),
        ell("thumb" + side, -sgn * 13, 78, 14, 14, SKIN),
    ]))
    elbow = f'<Shape x="0" y="98" name="elbow{side}" id="{ids["elbow" + side]}">{elbow_inner}</Shape>'
    return grp("arm" + side, sgn * 68, -188, [
        rect("upper" + side, 0, 58, 31, 104, SKIN, 15),
        rect("sleeve" + side, -sgn * 7, 24, 48, 56, SHIRT, 20),
        elbow,
    ])

# ---- cabeça (pescoço curto atrás do crânio; cabelo = massa única) ----
def eye(side, sgn):
    pupil = subgrp("pupilG" + side, 0, 1, [
        ell("pupil" + side, 0, 1, 15, 17, PUPIL),
        ell("hl" + side, -3, -4, 6, 6, WHITE),
    ])
    inner = "".join(reversed([ell("white" + side, 0, 0, 34, 38, WHITE), pupil]))
    return f'<Shape x="{sgn * 27}" y="4" name="eye{side}" id="{ids["eye" + side]}">{inner}</Shape>'

head = grp("head", 0, -252, [
    rect("neck", 0, 62, 34, 38, SKIN_D, 10),
    ell("earL", -73, 18, 24, 30, SKIN),
    ell("earR", 73, 18, 24, 30, SKIN),
    ell("skull", 0, 0, 148, 136, SKIN),
    ell("haircap", 0, -42, 156, 86, HAIR),
] + [ell(f"fr{i}", x, -24, 30, 30, HAIR) for i, x in enumerate([-54, -27, 0, 27, 54])] + [
    eye("L", -1),
    eye("R", 1),
    rect("browL", -27, -16, 34, 8, BROW, 4, rot=-0.12),
    rect("browR", 27, -16, 34, 8, BROW, 4, rot=0.12),
    ell("nose", 0, 22, 11, 8, SKIN_D),
    ell("cheekL", -45, 26, 26, 13, CHEEK),
    ell("cheekR", 45, 26, 26, 13, CHEEK),
    f'<Shape x="0" y="42" name="mouth" id="{ids["mouth"]}"><Ellipse width="38" height="14" name="P"/>{fill(MOUTH_C)}</Shape>',
])

# ---- tronco: barra de ombros contínua, gola, bolso, barra da camisa ----
torso = grp("torso", 300, 370, [
    rect("shirt", 0, -102, 156, 214, SHIRT, 42),
    rect("hem", 0, -8, 156, 20, SHIRT_D, 9),
    rect("pocket", -40, -118, 36, 32, SHIRT_D, 8),
    rect("shoulders", 0, -192, 176, 72, SHIRT, 34),
    tri("collar", 0, -204, 56, 30, SKIN, rot=3.14159),
    arm("L", -1),
    arm("R", 1),
    head,
])

bibo = grp("bibo", 0, 0, [leg("L", 272), leg("R", 328), torso])

# ---- animações (fps 30; chaves: x13 y14 rot15 scaleX16 scaleY17) ----
def sine(base, amp, period, dur, step=10, phase=0):
    out = []
    f = 0
    while f <= dur:
        out.append((f, round(base + amp * math.sin(2 * math.pi * (f / period) + phase), 4)))
        f += step
    if out[-1][0] != dur:
        out.append((dur, round(base + amp * math.sin(2 * math.pi * (dur / period) + phase), 4)))
    return out

def kf(obj, key, pairs):
    s = [f'<KeyedProperty propertyKey="{key}">']
    for f, v in pairs:
        fr = f' frame="{f}"' if f > 0 else ""
        s.append(f'<KeyFrameDouble value="{v}"{fr} interpolationType="1"/>')
    s.append("</KeyedProperty>")
    return f'<KeyedObject objectId="{ids[obj]}">{"".join(s)}</KeyedObject>'

def anim(name, dur, tracks, aid):
    objs = "".join(kf(o, k, p) for o, k, p in tracks)
    return f'<LinearAnimation fps="30" duration="{dur}" name="{name}" id="{aid}" loopValue="1">{objs}</LinearAnimation>'

blink = [(0, 1), (96, 1), (99, 0.12), (102, 1), (120, 1)]
idle = anim("idle", 120, [
    ("bibo", 14, sine(0, 4, 120, 120)),
    ("armL", 15, sine(0.08, 0.05, 120, 120)),
    ("armR", 15, sine(-0.08, 0.05, 120, 120, phase=math.pi)),
    ("head", 15, sine(0, 0.03, 240, 120)),
    ("eyeL", 17, blink), ("eyeR", 17, blink),
    ("mouth", 17, [(0, 0.45), (120, 0.45)]),
], "0:201")

wave = anim("wave", 90, [
    ("armR", 15, [(0, -0.08), (10, -2.45), (20, -2.45), (80, -2.45), (90, -0.08)]),
    ("elbowR", 15, [(f, round(-0.45 + 0.4 * math.sin(f * 0.55), 4)) for f in range(0, 91, 6)]),
    ("head", 15, [(0, 0), (15, 0.1), (75, 0.1), (90, 0)]),
    ("bibo", 14, sine(0, 3, 90, 90, step=9)),
    ("mouth", 17, [(0, 0.8), (90, 0.8)]),
    ("eyeL", 17, [(0, 1), (60, 1), (63, 0.12), (66, 1), (90, 1)]),
    ("eyeR", 17, [(0, 1), (60, 1), (63, 0.12), (66, 1), (90, 1)]),
], "0:202")

talk_pairs = [(0, .3), (4, .9), (8, .35), (12, .8), (16, .3), (22, .95), (28, .4), (34, .85), (40, .3),
              (48, .9), (54, .35), (60, .75), (68, .3), (74, .9), (82, .4), (90, .85), (98, .3), (106, .9), (114, .35), (120, .3)]
talk = anim("talk", 120, [
    ("mouth", 17, talk_pairs),
    ("head", 15, sine(0, 0.045, 60, 120, step=8)),
    ("armL", 15, [(0, .1), (30, .35), (60, .15), (90, .4), (120, .1)]),
    ("bibo", 14, sine(0, 2.5, 60, 120)),
    ("eyeL", 17, [(0, 1), (50, 1), (53, .12), (56, 1), (120, 1)]),
    ("eyeR", 17, [(0, 1), (50, 1), (53, .12), (56, 1), (120, 1)]),
], "0:203")

happy = anim("happy", 60, [
    ("bibo", 14, [(0, 0), (12, -24), (24, 0), (36, -24), (48, 0), (60, 0)]),
    ("armL", 15, [(0, .1), (12, -2.1), (24, .1), (36, -2.1), (48, .1), (60, .1)]),
    ("armR", 15, [(0, -.1), (12, 2.1), (24, -.1), (36, 2.1), (48, -.1), (60, -.1)]),
    ("mouth", 17, [(0, .85), (60, .85)]),
    ("legL", 15, [(0, 0), (12, .22), (24, 0), (36, -.22), (48, 0), (60, 0)]),
    ("legR", 15, [(0, 0), (12, -.22), (24, 0), (36, .22), (48, 0), (60, 0)]),
], "0:204")

sm = ('<StateMachine name="State Machine 1" id="0:301"><StateMachineLayer name="Layer 1" id="0:302">'
      '<AnyState x="200" y="-120"/><ExitState x="400" y="-120"/><EntryState><StateTransition stateToId="0:303"/></EntryState>'
      '<AnimationState x="200" animationId="0:201" id="0:303"/></StateMachineLayer></StateMachine>')

scene = f'''<Rive version="1" kind="fragment">
<Artboard defaultStateMachineId="0:301" width="600" height="600" name="Artboard" id="0:300">
<Fill name="Background"><SolidColor colorValue="FF14142E" name="Color"/></Fill>
{bibo}
{idle}{wave}{talk}{happy}
{sm}
</Artboard>
</Rive>'''
open("scene.rml", "w").write(scene)
print("OK", len(scene), "bytes")
