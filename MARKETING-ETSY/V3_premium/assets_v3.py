"""Construit les couches fixes de la scène V3 : plan d'arrière-plan (photo HDRI Poly Haven CC0 floutée), porte de frigo + page réelle + aimants + dessin, en coordonnées 'monde'."""
import math, json, numpy as np, pathlib
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS=None
HERE=pathlib.Path(__file__).resolve().parent; SRC=HERE/"_src"; OUT=HERE/"scenes"; OUT.mkdir(exist_ok=True)
K=1.7                         # pixels de canevas par unité monde
X0,Y0,X1,Y1=-580,-940,620,1240   # étendue monde du canevas
CW,CH=int((X1-X0)*K),int((Y1-Y0)*K)
rng=np.random.default_rng(11)
def cv(x,y): return ((x-X0)*K,(y-Y0)*K)
def blur(im,r): return im.filter(ImageFilter.GaussianBlur(r))
def shadow_of(alpha,off,rad,op):
    a=blur(alpha,rad).point(lambda v:int(v*op)); S=Image.new("RGBA",alpha.size,(30,20,12,0)); S.putalpha(a); return ImageChops.offset(S,int(off[0]*K),int(off[1]*K))
# ============ 1. plan d'arrière-plan : vue rectilinéaire de la photo 360° ============
def build_bg():
    eq=np.asarray(Image.open(SRC/"brown_photostudio_04.jpg").convert("RGB")).astype(np.float32)
    H_,W_=eq.shape[:2]; ow,oh=1620,2880; hfov=math.radians(42); f=(ow/2)/math.tan(hfov/2)
    xs=(np.arange(ow)-ow/2)/f; ys=(np.arange(oh)-oh/2)/f; X,Y=np.meshgrid(xs,ys); Z=np.ones_like(X)
    yaw=math.radians(96); pitch=math.radians(-3)   # vers rideaux + coin cuisine
    cp,sp=math.cos(pitch),math.sin(pitch); y2=Y*cp-Z*sp; z2=Y*sp+Z*cp; cy_,sy_=math.cos(yaw),math.sin(yaw); x3=X*cy_+z2*sy_; z3=-X*sy_+z2*cy_
    lon=np.arctan2(x3,z3); lat=np.arctan2(-y2,np.sqrt(x3**2+z3**2))
    u=(lon/(2*math.pi)+.5)*W_; v=(.5-lat/math.pi)*H_
    out=np.stack([ndi.map_coordinates(eq[:,:,c],[v,u],order=1,mode="wrap") for c in range(3)],-1)
    im=Image.fromarray(np.clip(out,0,255).astype(np.uint8)); im.save(OUT/"bg_nette.jpg",quality=90)
    return im
# ============ 2. monde : porte de frigo, page, aimants, dessin ============
def rr_mask(w,h,r,box):
    m=Image.new("L",(CW,CH),0); ImageDraw.Draw(m).rounded_rectangle(box,r,fill=255); return m
def build_world():
    base=np.zeros((CH,CW,3),np.float32); 
    # --- porte ---
    dx0,dy0,dx1,dy1=-500,-860,500,1120
    b=[*cv(dx0,dy0),*cv(dx1,dy1)]; door=rr_mask(CW,CH,int(70*K),b)
    yy,xx=np.mgrid[0:CH,0:CW].astype(np.float32); wx=xx/K+X0; wy=yy/K+Y0
    col=np.array([250,246,238],np.float32)
    shade=1.04-0.14*((wx-dx0)/(dx1-dx0))+0.03*(1-(wy-dy0)/(dy1-dy0))
    refl=0.07*np.exp(-((wx+190)/70)**2)+0.035*np.exp(-((wx+90)/25)**2)      # reflet de fenêtre
    img=col[None,None,:]*(shade+refl)[:,:,None]
    img+=rng.normal(0,1.1,(CH,CW,1)).astype(np.float32)*np.array([1,1,1])
    d=Image.fromarray(np.clip(img,0,255).astype(np.uint8)).convert("RGBA"); dm=door
    # biseau : clair en haut-gauche, sombre bas-droite
    inner=door.filter(ImageFilter.MinFilter(9)); edge=ImageChops.subtract(door,inner)
    hl=ImageChops.multiply(edge,ImageChops.offset(inner.point(lambda v:255-v),-3,-3)); 
    dk=ImageChops.subtract(door,ImageChops.offset(door,-5,-5))
    D=d.copy(); D.putalpha(door)
    dkl=Image.new("RGBA",D.size,(120,110,100,0)); dkl.putalpha(dk.point(lambda v:int(v*.55))); D=Image.alpha_composite(D,dkl)
    # rainure congélateur / porte basse
    g=ImageDraw.Draw(D); gy=cv(0,-340)[1]
    g.line([(cv(dx0,0)[0]+8,gy),(cv(dx1,0)[0]-8,gy)],fill=(120,112,104,230),width=int(6*K)); g.line([(cv(dx0,0)[0]+8,gy+7*K),(cv(dx1,0)[0]-8,gy+7*K)],fill=(255,255,255,200),width=int(3*K))
    # panneau latéral droit (porte vue légèrement de côté)
    side=Image.new("RGBA",D.size,(0,0,0,0)); sd=ImageDraw.Draw(side); 
    sd.polygon([cv(dx1-6,dy0+40),cv(dx1+40,dy0+64),cv(dx1+40,dy1-64),cv(dx1-6,dy1-40)],fill=(196,190,180,255))
    gr=np.linspace(0,1,CW)[None,:]; sg=Image.fromarray((np.repeat(gr,CH,0)*255).astype(np.uint8)); 
    side=Image.alpha_composite(side,Image.new("RGBA",D.size,(0,0,0,40))) if False else side
    # ombre portée au sol
    W_=Image.new("RGBA",D.size,(0,0,0,0)); 
    plint=Image.new("RGBA",D.size,(0,0,0,0)); ImageDraw.Draw(plint).rounded_rectangle([*cv(dx0+20,dy1-6),*cv(dx1+20,dy1+50)],int(14*K),fill=(70,66,62,255))
    fl=Image.new("L",D.size,0); ImageDraw.Draw(fl).ellipse([*cv(dx0-60,dy1+10),*cv(dx1+120,dy1+120)],fill=255)
    floor_sh=Image.new("RGBA",D.size,(20,14,8,0)); floor_sh.putalpha(blur(fl,40*K/2).point(lambda v:int(v*.55)))
    world=Image.new("RGBA",D.size,(0,0,0,0)); world=Image.alpha_composite(world,floor_sh); world=Image.alpha_composite(world,plint); world=Image.alpha_composite(world,side); world=Image.alpha_composite(world,D)
    # --- motif de soleil à travers les rideaux (multiplicatif, ajouté dynamiquement au rendu) : sauvegardé à part
    # --- poignées ---
    def handle(x,y0,y1):
        nonlocal world
        L=Image.new("RGBA",world.size,(0,0,0,0)); hm=Image.new("L",world.size,0); ImageDraw.Draw(hm).rounded_rectangle([*cv(x-15,y0),*cv(x+15,y1)],int(15*K),fill=255)
        grad=np.zeros((CH,CW,3),np.float32); t=np.clip((wx-(x-15))/30,0,1)[:,:,None]; metal=np.array([226,226,228],np.float32)*(0.78+0.35*np.sin(t*math.pi)**2)+18*np.exp(-((t-.3)/.08)**2)
        H=Image.fromarray(np.clip(metal,0,255).astype(np.uint8)).convert("RGBA"); H.putalpha(hm); 
        world=Image.alpha_composite(world,shadow_of(hm,(9,12),9*K/2,.5)); world=Image.alpha_composite(world,H)
    handle(445,-760,-430); handle(445,-190,560)
    # --- dessin d'enfant ---
    dw,dh=300,400; DS=0.74; dr=Image.new("RGBA",(int(dw*K),int(dh*K)),(252,250,244,255)); dd=ImageDraw.Draw(dr); s=K
    dd.rectangle((0,int(dh*s*.7),dr.width,dr.height),fill=(120,190,90,255)); dd.ellipse((int(180*s),int(30*s),int(260*s),int(110*s)),fill=(255,205,40,255))
    for a in range(0,360,30): dd.line((int(220*s),int(70*s),int((220+62*math.cos(math.radians(a)))*s),int((70+62*math.sin(math.radians(a)))*s)),fill=(255,150,30,255),width=int(5*s))
    dd.rectangle((int(60*s),int(190*s),int(170*s),int(290*s)),fill=(214,70,60,255)); dd.polygon([(int(48*s),int(192*s)),(int(115*s),int(130*s)),(int(182*s),int(192*s))],fill=(120,70,50,255)); dd.rectangle((int(98*s),int(240*s),int(128*s),int(290*s)),fill=(250,230,150,255)); dd.rectangle((int(125*s),int(205*s),int(150*s),int(228*s)),fill=(120,190,235,255))
    dd.line((int(20*s),int(60*s),int(110*s),int(40*s),int(170*s),int(62*s)),fill=(90,160,230,255),width=int(7*s))
    n=Image.fromarray(np.clip(rng.normal(245,9,(dr.height,dr.width)),180,255).astype(np.uint8)).convert("RGB").convert("RGBA"); dr=Image.blend(dr,ImageChops.multiply(dr,n),.5)
    dm_=Image.new("L",dr.size,255); dr.putalpha(dm_); dr=dr.resize((int(dr.width*DS),int(dr.height*DS)),Image.LANCZOS).rotate(4.5,expand=True,resample=Image.BICUBIC)
    pos=(-330,968); px,py=cv(*pos); lay=Image.new("RGBA",world.size,(0,0,0,0)); lay.paste(dr,(int(px-dr.width/2),int(py-dr.height/2)),dr)
    world=Image.alpha_composite(world,shadow_of(lay.getchannel("A"),(8,11),7*K/2,.5)); world=Image.alpha_composite(world,lay)
    # --- page réelle ---
    pg=Image.open(SRC/"page_rect.png").convert("RGB"); PWW=760; PHW=int(PWW*pg.height/pg.width)
    pgk=pg.resize((int(PWW*K),int(PHW*K)),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2,70,2)); pgk=pgk.convert("RGBA")
    # relief papier : léger dégradé de lumière + gondolage basse fréquence (n'altère pas le contenu)
    ww,hh=pgk.size; gx,gy=np.meshgrid(np.linspace(0,1,ww),np.linspace(0,1,hh)); lum=1.0-0.05*gx*gy**1.5+0.018*np.sin(gy*5.5+gx*1.7)+0.004*(1-gy)
    arr=np.asarray(pgk).astype(np.float32); arr[:,:,:3]*=lum[:,:,None]; pgk=Image.fromarray(np.clip(arr,0,255).astype(np.uint8))
    pcx,pcy=0,262; rot=-1.2
    pr=pgk.rotate(rot,expand=True,resample=Image.BICUBIC); px,py=cv(pcx,pcy); lay=Image.new("RGBA",world.size,(0,0,0,0)); lay.paste(pr,(int(px-pr.width/2),int(py-pr.height/2)),pr)
    A=lay.getchannel("A")
    world=Image.alpha_composite(world,shadow_of(A,(22,26),20*K/2,.38)); world=Image.alpha_composite(world,shadow_of(A,(5,7),3.5*K/2,.42)); world=Image.alpha_composite(world,lay)
    # --- aimants ballon ---
    def magnet(x,y,r=25):
        nonlocal world
        s=int(2*r*K)+8; M=Image.new("RGBA",(s,s),(0,0,0,0)); md=ImageDraw.Draw(M); c=s/2; R=r*K
        for i in range(int(R),0,-1): v=int(255-60*(i/R)**2.2); md.ellipse((c-i,c-i,c+i,c+i),fill=(v,v,min(255,v+3),255))
        pent=[(c+R*.34*math.cos(math.radians(a-90)),c+R*.34*math.sin(math.radians(a-90))) for a in range(0,360,72)]; md.polygon(pent,fill=(30,30,34,255))
        for a in range(0,360,72):
            ax,ay=c+R*.78*math.cos(math.radians(a-54)),c+R*.78*math.sin(math.radians(a-54)); md.ellipse((ax-R*.18,ay-R*.18,ax+R*.18,ay+R*.18),fill=(36,36,40,255))
        md.ellipse((c-R*.55,c-R*.7,c-R*.05,c-R*.2),fill=(255,255,255,120)); mm=Image.new("L",M.size,0); ImageDraw.Draw(mm).ellipse((c-R,c-R,c+R,c+R),fill=255); M.putalpha(mm)
        px,py=cv(x,y); L=Image.new("RGBA",world.size,(0,0,0,0)); L.paste(M,(int(px-s/2),int(py-s/2)),M)
        world=Image.alpha_composite(world,shadow_of(L.getchannel("A"),(6,9),5*K/2,.55)); world=Image.alpha_composite(world,L)
    ptop=pcy-PHW/2; magnet(-300,ptop+20); magnet(300,ptop+26)
    # aimant du dessin (bleu)
    world=world
    world.save(OUT/"world.png")
    meta=dict(K=K,X0=X0,Y0=Y0,page=dict(cx=pcx,cy=pcy,w=PWW,h=PHW,rot=rot,tex_w=pg.width,tex_h=pg.height))
    json.dump(meta,open(OUT/"world.json","w"))
if __name__=="__main__":
    import sys
    if "bg" in sys.argv: build_bg()
    if "world" in sys.argv: build_world()
