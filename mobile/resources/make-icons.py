# Значки приложения из assets/icons/apple-touch-icon.svg (та же геометрия): python3 mobile/resources/make-icons.py mobile/resources
# Нужен Pillow. iPhone: 1024 px без прозрачности; Android: обычный значок и слой для адаптивного (фон — цвет в mobile/native.mjs).
import sys
from PIL import Image, ImageDraw
RED=(0xD6,0x2D,0x20,255); WHITE=(255,255,255,255)
P1=[(108,348),(204,252),(268,308),(396,180)]; P2=[(300,172),(404,172),(404,276)]
def art(size, scale=1.0, bg=True):
    S=8; N=size*S; k=N/512
    im=Image.new('RGBA',(N,N),RED if bg else (0,0,0,0)); d=ImageDraw.Draw(im)
    tf=lambda p:((256+(p[0]-256)*scale)*k,(256+(p[1]-256)*scale)*k)
    w=52*scale*k; r=w/2
    for P in (P1,P2):
        pts=[tf(p) for p in P]
        for a,b in zip(pts,pts[1:]): d.line([a,b],fill=WHITE,width=round(w))
        for x,y in pts: d.ellipse([x-r,y-r,x+r,y+r],fill=WHITE)
    im=im.resize((size,size),Image.LANCZOS)
    return im.convert('RGB') if bg else im
out=sys.argv[1]
import os
os.makedirs(out+'/ios',exist_ok=True); os.makedirs(out+'/android',exist_ok=True)
art(1024).save(out+'/ios/AppIcon-512@2x.png')
for name,px in {'mdpi':48,'hdpi':72,'xhdpi':96,'xxhdpi':144,'xxxhdpi':192}.items():
    art(px).save(f'{out}/android/ic_launcher-{name}.png')
    fg=int(px*108/48)
    art(fg,scale=.72,bg=False).save(f'{out}/android/ic_launcher_foreground-{name}.png')
