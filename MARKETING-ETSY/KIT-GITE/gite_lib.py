"""Outils communs : maquettes de téléphone et d'affiche à partir des VRAIES pages du kit (rendus PDF haute définition), ombres, texte, easing."""
import math, pathlib, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
K=pathlib.Path("/tmp/claude-0/-home-user-Conte-enfant-/c30db65b-096c-5047-bfc0-3d717387eb0b/scratchpad/kit")
HD=K/"hd"
GREEN=(23,58,50); CREAM=(245,239,226); OLIVE=(74,92,80); LEAF=(86,120,92); BRASS=(196,150,64)
def F(w,s): return ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter-{w}.otf",int(s))
clamp=lambda x,a=0,b=1: max(a,min(b,x))
def eio(x): x=clamp(x); return 3*x*x-2*x**3
def eo3(x): return 1-(1-clamp(x))**3
def eback(x,s=1.5): x=clamp(x); return 1+(s+1)*(x-1)**3+s*(x-1)**2
def page(kind,n):
    """kind: 'guide' (modèle à crochets) | 'exemple' (Gîte du Saule, fictif) | 'affiche'"""
    p={"guide":HD/f"01-Guide-mobile-a-personnaliser-{n}.png","exemple":HD/f"02-Exemple-gite-du-saule-{n}.png","affiche":HD/"03-Affiche-1.png"}[kind]
    return Image.open(p).convert("RGB")
def blur(im,r): return im.filter(ImageFilter.GaussianBlur(r))
def shadow(alpha,off,rad,op,col=(40,26,10)):
    a=blur(alpha,rad).point(lambda v:int(v*op)); S=Image.new("RGBA",alpha.size,col+(0,)); S.putalpha(a); return ImageChops.offset(S,int(off[0]),int(off[1]))
def rrect(size,r,fill,outline=None,w=0):
    L=Image.new("RGBA",size,(0,0,0,0)); ImageDraw.Draw(L).rounded_rectangle((0,0,size[0]-1,size[1]-1),r,fill=fill,outline=outline,width=w); return L
def phone(pg,width,ratio=1.95):
    """Téléphone de face : la vraie page occupe la largeur de l'écran ; bandeau haut vert (même teinte que l'en-tête) + bas crème pour compléter le format écran."""
    S=2; W=int(width*S); bez=int(W*.03); sw=W-2*bez; sh=int(sw*ratio); H=sh+2*bez
    scr=Image.new("RGB",(sw,sh),CREAM); ph=int(sw*pg.height/pg.width); pgs=pg.resize((sw,ph),Image.LANCZOS)
    top=int((sh-ph)*.56); scr.paste(pgs,(0,top)); d=ImageDraw.Draw(scr)
    d.rectangle((0,0,sw,top+3),fill=GREEN)                       # extension haute = couleur de l'en-tête
    d.rounded_rectangle((sw*.36,top*.26,sw*.64,top*.26+sw*.045),int(sw*.03),fill=(12,14,14))     # îlot caméra
    d.rounded_rectangle((sw*.37,sh-sw*.034,sw*.63,sh-sw*.022),int(sw*.01),fill=(70,84,78))      # barre d'accueil
    m=Image.new("L",(sw,sh),0); ImageDraw.Draw(m).rounded_rectangle((0,0,sw-1,sh-1),int(W*.095),fill=255)
    out=Image.new("RGBA",(W,H),(0,0,0,0)); body=Image.new("RGBA",(W,H),(0,0,0,0)); ImageDraw.Draw(body).rounded_rectangle((0,0,W-1,H-1),int(W*.125),fill=(30,33,33,255),outline=(86,92,90,255),width=max(2,int(W*.006)))
    out.alpha_composite(body); out.paste(scr,(bez,bez),m)
    # boutons latéraux
    d2=ImageDraw.Draw(out); d2.rounded_rectangle((-0,H*.20,int(W*.012),H*.27),3,fill=(60,64,62,255)); d2.rounded_rectangle((W-int(W*.012),H*.26,W-1,H*.36),3,fill=(60,64,62,255))
    # reflet de verre très léger
    g=Image.new("RGBA",(sw,sh),(0,0,0,0)); gd=ImageDraw.Draw(g); gd.polygon([(0,0),(sw*.55,0),(0,sh*.42)],fill=(255,255,255,16)); g=Image.composite(g,Image.new("RGBA",g.size,(0,0,0,0)),m); out.alpha_composite(g,(bez,bez))
    return out.resize((width,int(H/S)),Image.LANCZOS)
def sheet(pg,width):
    """Affiche A4 : page réelle + fine marge de papier."""
    im=pg.resize((width,int(width*pg.height/pg.width)),Image.LANCZOS).convert("RGBA"); return im
def with_shadow(im,off=(18,26),rad=18,op=.38,contact=True):
    pad=int(rad*3+max(off)+10); W,H=im.size; base=Image.new("RGBA",(W+2*pad,H+2*pad),(0,0,0,0)); a=Image.new("L",base.size,0); a.paste(im.getchannel("A"),(pad,pad))
    base=Image.alpha_composite(base,shadow(a,off,rad,op)); 
    if contact: base=Image.alpha_composite(base,shadow(a,(off[0]*.2,off[1]*.25),max(2,rad*.18),op*1.1))
    base.alpha_composite(im,(pad,pad)); return base,pad
def rot(im,ang): return im.rotate(ang,expand=True,resample=Image.BICUBIC)
def wrap(d,t,f,w):
    out=[];cur=""
    for wd in t.split():
        if d.textlength((cur+" "+wd).strip(),font=f)<=w: cur=(cur+" "+wd).strip()
        else: out.append(cur);cur=wd
    return out+[cur]
def wood(W,H,seed=3,scale=1.25):
    t=Image.open(K/"tex/maple_diff_2k.jpg").convert("RGB"); s=int(max(W,H)*scale/2048*2048); t=t.resize((int(2048*scale*1.0*max(W,H)/2048*1.0+1),)*2,Image.LANCZOS) if False else t
    r=max(W/2048,H/2048)*scale; t=t.resize((int(2048*r),int(2048*r)),Image.LANCZOS); return t.crop((0,0,W,H))
def dapple(W,H,seed=5,strength=.20):
    rng=np.random.default_rng(seed); m=Image.new("L",(W//4,H//4),0); d=ImageDraw.Draw(m)
    for _ in range(70):
        cx,cy=rng.uniform(0,W/4),rng.uniform(0,H/4); 
        for k in range(rng.integers(5,10)): 
            a=rng.uniform(0,6.28); r=rng.uniform(14,40); d.ellipse((cx+math.cos(a)*r*1.3-r*.55,cy+math.sin(a)*r*1.3-r*.28,cx+math.cos(a)*r*1.3+r*.55,cy+math.sin(a)*r*1.3+r*.28),fill=255)
    m=m.filter(ImageFilter.GaussianBlur(6)).resize((W,H),Image.BICUBIC); return m.point(lambda v:int(v*strength))
def key_prop(sz=300,ang=-28):
    S=3; W=sz*S; im=Image.new("RGBA",(W,int(W*.42)),(0,0,0,0)); d=ImageDraw.Draw(im); cy=im.height/2; r=im.height*.40
    d.ellipse((0,cy-r,2*r,cy+r),outline=BRASS+(255,),width=int(r*.36)); d.ellipse((r*.82,cy-r*.18,r*1.18,cy+r*.18),fill=(0,0,0,0))
    d.rounded_rectangle((2*r-6,cy-r*.16,W*.96,cy+r*.16),int(r*.16),fill=BRASS+(255,))
    for i,x in enumerate((.72,.82,.92)): d.rectangle((W*x,cy+r*.1,W*x+r*.2,cy+r*(.52 if i!=1 else .38)),fill=BRASS+(255,))
    hl=Image.new("RGBA",im.size,(0,0,0,0)); ImageDraw.Draw(hl).line((r*.3,cy-r*.8,r*1.5,cy-r*.85),fill=(255,236,170,150),width=int(r*.12)); im.alpha_composite(hl)
    return rot(im.resize((sz,int(sz*.42)),Image.LANCZOS),ang)
