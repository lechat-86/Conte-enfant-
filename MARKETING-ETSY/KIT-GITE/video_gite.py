"""Vidéos Kit arrivée autonome (A = problème, B = démo). Pages réelles du kit uniquement. Usage: python3 video_gite.py A|B [t0 t1 n dossier]  (stills)  |  A|B (MP4 sans audio)"""
import sys, math, json, subprocess, pathlib, numpy as np
from scipy import ndimage as ndi
sys.path.insert(0,str(pathlib.Path(__file__).parent)); from gite_lib import *
VER=sys.argv[1]; W,H,FPS=1080,1920,30; TOTAL={"A":17.0,"B":14.2}[VER]
# ---------- pages & cartes ----------
_pc={}
def PG(kind,n):
    k=(kind,n)
    if k not in _pc: _pc[k]=page(kind,n)
    return _pc[k]
def cards_pts(img):
    a=np.asarray(img).astype(int); s=a.shape[1]/360.0; tint=np.array([228,238,230])
    m=(np.abs(a-tint).sum(axis=2)<14); lab,n=ndi.label(m); out=[]
    for i,sl in enumerate(ndi.find_objects(lab)):
        h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start
        if w>a.shape[1]*.6 and h>a.shape[0]*.08: out.append((sl[1].start/s,sl[0].start/s,sl[1].stop/s,sl[0].stop/s))
    return sorted(out,key=lambda r:r[1])
CARDS=cards_pts(PG("exemple",2)); assert len(CARDS)>=2,CARDS
# ---------- téléphone ----------
_fc={}
def frame_only(width):
    if width in _fc: return _fc[width]
    S=2; Wd=width*S; bez=int(Wd*.03); sw=Wd-2*bez; sh=int(sw*1.95); Hh=sh+2*bez
    fr=Image.new("RGBA",(Wd,Hh),(0,0,0,0)); d=ImageDraw.Draw(fr); d.rounded_rectangle((0,0,Wd-1,Hh-1),int(Wd*.125),fill=(30,33,33,255),outline=(86,92,90,255),width=max(2,int(Wd*.006)))
    hole=Image.new("L",(Wd,Hh),0); ImageDraw.Draw(hole).rounded_rectangle((bez,bez,bez+sw-1,bez+sh-1),int(Wd*.095),fill=255)
    fr.putalpha(ImageChops.subtract(fr.getchannel("A"),hole)); d2=ImageDraw.Draw(fr); d2.rounded_rectangle((0,Hh*.20,int(Wd*.012),Hh*.27),3,fill=(60,64,62,255)); d2.rounded_rectangle((Wd-int(Wd*.012),Hh*.26,Wd-1,Hh*.36),3,fill=(60,64,62,255))
    # îlot + reflet : dessinés sur le cadre (au-dessus de l'écran)
    isl=Image.new("RGBA",fr.size,(0,0,0,0)); ImageDraw.Draw(isl).rounded_rectangle((Wd*.36,bez+sh*.012,Wd*.64,bez+sh*.012+sw*.045),int(sw*.03),fill=(12,14,14,255)); 
    gl=Image.new("RGBA",fr.size,(0,0,0,0)); ImageDraw.Draw(gl).polygon([(bez,bez),(bez+sw*.55,bez),(bez,bez+sh*.42)],fill=(255,255,255,15)); gl=Image.composite(gl,Image.new("RGBA",gl.size,(0,0,0,0)),hole)
    _fc[width]=(fr,hole,isl,gl,bez,sw,sh,S); return _fc[width]
def screen_pg(pg,sw,sh):
    ph=int(sw*pg.height/pg.width); top=int((sh-ph)*.56); scr=Image.new("RGB",(sw,sh),CREAM); scr.paste(pg.resize((sw,ph),Image.LANCZOS),(0,top)); d=ImageDraw.Draw(scr)
    d.rectangle((0,0,sw,top+3),fill=GREEN); d.rounded_rectangle((sw*.37,sh-sw*.034,sw*.63,sh-sw*.022),int(sw*.01),fill=(70,84,78)); return scr,top,sw/360.0
def phone_img(width,screen_fn,ang=0.0):
    """screen_fn(sw,sh,scale,top) -> RGB écran complet ; renvoie RGBA téléphone (rotation ang)."""
    fr,hole,isl,gl,bez,sw,sh,S=frame_only(width)
    scr=screen_fn(sw,sh); out=Image.new("RGBA",fr.size,(0,0,0,0)); out.paste(scr,(bez,bez),hole.crop((bez,bez,bez+sw,bez+sh))); out.alpha_composite(fr); out.alpha_composite(isl); out.alpha_composite(gl)
    out=out.resize((width,out.height//S),Image.LANCZOS); return rot(out,ang) if ang else out
def scr_single(kind,n,glow=None,glow_k=0.0):
    def fn(sw,sh):
        pg=PG(kind,n); scr,top,s=screen_pg(pg,sw,sh)
        if glow is not None and glow_k>0: draw_glow(scr,glow,top,s,glow_k)
        return scr
    return fn
def draw_glow(scr,card,top,s,k,col=(196,150,64)):
    x0,y0,x1,y1=card; r=(x0*s-6,top+y0*s-6,x1*s+6,top+y1*s+6); ov=Image.new("RGBA",scr.size,col+(0,)); d=ImageDraw.Draw(ov)
    a=int(255*clamp(k)); d.rounded_rectangle(r,int(26*s),outline=col+(a,),width=max(4,int(3.2*s)))
    g=ov.filter(ImageFilter.GaussianBlur(10*s)); ga=g.getchannel('A').point(lambda v:int(v*.55)); g.putalpha(ga); base=scr.convert('RGBA'); base.alpha_composite(g); base.alpha_composite(ov); scr.paste(base.convert('RGB'),(0,0))
def scr_swipe(kA,nA,kB,nB,p,glowB=None,gk=0.0,glowA=None,gkA=0.0):
    """glissement horizontal de la page A vers la page B (p 0→1)"""
    def fn(sw,sh):
        a,ta,s=screen_pg(PG(kA,nA),sw,sh); b,tb,_=screen_pg(PG(kB,nB),sw,sh)
        if glowA is not None and gkA>0: draw_glow(a,glowA,ta,s,gkA)
        if glowB is not None and gk>0: draw_glow(b,glowB,tb,s,gk)
        o=Image.new("RGB",(sw,sh)); off=int(eio(p)*sw); o.paste(a,(-off,0)); o.paste(b,(sw-off,0)); return o
    return fn
def scr_wipe(kA,nA,kB,nB,p,glow=None,gk=0.0):
    def fn(sw,sh):
        a,ta,s=screen_pg(PG(kA,nA),sw,sh); b,tb,_=screen_pg(PG(kB,nB),sw,sh)
        if glow is not None and gk>0: draw_glow(b,glow,tb,s,gk)
        x=int(eio(p)*(sw+sw*.2)-sw*.1); o=a.copy(); 
        if x>0: o.paste(b.crop((0,0,min(sw,x),sh)),(0,0))
        d=ImageDraw.Draw(o,"RGBA")
        if 0<p<1: d.rectangle((x-int(sw*.012),0,x+int(sw*.012),sh),fill=(255,230,160,230)); gl=o.crop((max(0,x-int(sw*.1)),0,min(sw,x+int(sw*.1)),sh)).filter(ImageFilter.GaussianBlur(0))
        return o
    return fn
def paste_c(cv,im,cx,cy,alpha=1.0):
    if alpha<=0: return
    if alpha<1: im=im.copy(); im.putalpha(im.getchannel("A").point(lambda v:int(v*alpha)))
    cv.alpha_composite(im,(int(cx-im.width/2),int(cy-im.height/2))) if (cv.width>int(cx-im.width/2)>-im.width and cv.height>int(cy-im.height/2)>-im.height) else None
def paste_clip(cv,im,x,y):
    x,y=int(x),int(y); cx0,cy0=max(0,x),max(0,y); cx1,cy1=min(cv.width,x+im.width),min(cv.height,y+im.height)
    if cx1<=cx0 or cy1<=cy0: return
    cv.alpha_composite(im.crop((cx0-x,cy0-y,cx1-x,cy1-y)),(cx0,cy0))
def shadowed(im,off=(16,24),rad=16,op=.38,contact=True): 
    b,p=with_shadow(im,off,rad,op,contact); return b,p
def place(cv,im,cx,cy,alpha=1.0,sh=True,off=(16,24),rad=16,op=.38):
    if sh: im,p=shadowed(im,off,rad,op)
    if alpha<1: im=im.copy(); im.putalpha(im.getchannel("A").point(lambda v:int(v*alpha)))
    paste_clip(cv,im,cx-im.width/2,cy-im.height/2)
_tc={}
def tlayer(text,font,fill,maxw=None,align="center",lh=1.16,stroke=0,sc=(0,0,0)):
    k=(text,id(font),fill,maxw,stroke)
    if k in _tc: return _tc[k]
    d=ImageDraw.Draw(Image.new("RGBA",(4,4))); lines=wrap(d,text,font,maxw) if maxw else text.split("\n"); lhh=int(font.size*lh); wmax=max(int(d.textlength(l,font=font)) for l in lines)+24
    L=Image.new("RGBA",(wmax,lhh*len(lines)+24),(0,0,0,0)); dd=ImageDraw.Draw(L)
    for i,l in enumerate(lines):
        tw=d.textlength(l,font=font); x=(wmax-tw)/2 if align=="center" else 12; dd.text((x,10+i*lhh),l,font=font,fill=fill,stroke_width=stroke,stroke_fill=sc)
    _tc[k]=L; return L
def popt(cv,L,cx,cy,t,t0,dur=.35,alpha=1.0):
    if t<t0: return
    u=clamp((t-t0)/dur); sc=.7+.3*eback(u,1.6); a=clamp((t-t0)/.14)*alpha
    im=L.resize((max(1,int(L.width*sc)),max(1,int(L.height*sc))),Image.BICUBIC)
    if a<1: im=im.copy(); im.putalpha(im.getchannel("A").point(lambda v:int(v*a)))
    paste_clip(cv,im,cx-im.width/2,cy-im.height/2)
def card_with(text_layers,w,h,r=44,fill=(248,243,231,238)):
    return rrect((w,h),r,fill)
# ---------- fonds ----------
_WOOD=wood(1080,1920,scale=1.3).convert("RGBA"); _DAP=dapple(1500,2400,9,.12)
def bg_wood(t):
    cv=_WOOD.copy(); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); a=np.asarray(cv).astype(np.float32); light=1.10-0.26*((xx/W)*.45+(yy/H)*.55)
    a[:,:,:3]*=light[:,:,None]*np.array([1.03,1.0,.95],np.float32); cv=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    ox,oy=int(40+22*math.sin(t*.35)),int(60+18*math.cos(t*.3)); dp=_DAP.crop((ox,oy,ox+W,oy+H)); dk=Image.new("RGBA",(W,H),(40,34,18,0)); dk.putalpha(dp); cv.alpha_composite(dk); return cv
def bg_green(t):
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); g=np.zeros((H,W,3),np.float32); k=np.clip(1-((xx-W*.5)/(W*.8))**2-((yy-H*.4)/(H*.7))**2,0,1)
    base=np.array([20,58,50],np.float32); g[:]=base*(.78+.34*k[:,:,None]); g+=np.random.default_rng(3).normal(0,2.0,(H,W,1)); return Image.fromarray(np.clip(g,0,255).astype(np.uint8)).convert("RGBA")
_GR=None
def bg_wall(t):
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); g=np.zeros((H,W,3),np.float32); k=1.03-.12*(xx/W)*.6-.10*(yy/H)*.4; g[:]=np.array([241,234,219],np.float32)*k[:,:,None]; g+=np.random.default_rng(4).normal(0,1.6,(H,W,1)); return Image.fromarray(np.clip(g,0,255).astype(np.uint8)).convert("RGBA")
def post(cv):
    a=np.asarray(cv.convert("RGB")).astype(np.float32); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); r2=((xx-W/2)/(W/2))**2+((yy-H*.5)/(H/2))**2; a*=(1-.06*np.clip(r2,0,1.3))[:,:,None]; return Image.fromarray(np.clip(a,0,255).astype(np.uint8))
# ======================= géométrie téléphone (position de la page dans l'écran) =======================
def page_top_off(width):
    S=2; Wd=width*S; bez=int(Wd*.03); sw=Wd-2*bez; sh=int(sw*1.95); ph=int(sw*640/360); return (bez+int((sh-ph)*.56))/S, (sh+2*bez)/S, sw/S/360.0   # (décalage page/haut tél, hauteur tél, px/pt)
def y_for_pagetop(width,ptop): off,hh,s=page_top_off(width); return ptop-off+hh/2
GLOWC=[CARDS[1],CARDS[0],CARDS[0]]
def pulse(t,t0): return clamp((t-t0)/.35)*(.78+.22*math.sin((t-t0)*5))
def chip(text,fg=GREEN,bg=(248,243,231,240),num=None,size=58,pad=34):
    f=F("ExtraBold",size); d=ImageDraw.Draw(Image.new("RGBA",(4,4))); tw=int(d.textlength(text,font=f)); h=int(size*1.9); left=pad+(int(size*1.25)+16 if num else 0); w=tw+left+pad
    L=rrect((w,h),h//2,bg); dd=ImageDraw.Draw(L)
    if num:
        r=int(size*.62); dd.ellipse((pad,h/2-r,pad+2*r,h/2+r),fill=BRASS+(255,)); nf=F("ExtraBold",int(size*.8)); dd.text((pad+r-dd.textlength(str(num),font=nf)/2,h/2-nf.size*.62),str(num),font=nf,fill="white")
    dd.text((left,h/2-size*.64),text,font=f,fill=fg); return L
# ======================= VIDÉO A : le problème =======================
QA=[("Où sont les clés ?",-.10,(LEAF,0)),("On se gare où ?",1.0,(BRASS,1)),("C'est quoi le Wi-Fi ?",1.9,(OLIVE,2))]
def bubble(q,col):
    w,h=880,196; B=rrect((w,h),52,(250,246,236,246)); d=ImageDraw.Draw(B)
    d.ellipse((34,h/2-46,126,h/2+46),fill=col+(255,)); d.ellipse((62,h/2-32,98,h/2+4),fill=(250,246,236,255)); d.pieslice((52,h/2-4,108,h/2+60),180,360,fill=(250,246,236,255))
    d.text((152,26),"Voyageur",font=F("SemiBold",32),fill=OLIVE); d.text((152,70),q,font=F("ExtraBold",64),fill=GREEN); return B
def phoneA(t):
    s_zoom=eio((t-6.4)/.6)-eio((t-13.0)/.8)           # 0 →1 (zoom) → 0 (retour)
    w=int(600+300*clamp(s_zoom,0,1)); fin=eio((t-13.0)/.8)
    # pages affichées
    if t<6.7: fn=scr_single("exemple",1)
    elif t<7.05: fn=scr_swipe("exemple",1,"exemple",2,(t-6.7)/.35)
    elif t<8.9: fn=scr_single("exemple",2,GLOWC[0],pulse(t,7.4))
    elif t<9.2: fn=scr_swipe("exemple",2,"exemple",3,(t-8.9)/.3,glowA=GLOWC[0],gkA=1.0)
    elif t<10.9: fn=scr_single("exemple",3,GLOWC[1],pulse(t,9.5))
    elif t<11.2: fn=scr_swipe("exemple",3,"exemple",4,(t-10.9)/.3,glowA=GLOWC[1],gkA=1.0)
    elif t<13.0: fn=scr_single("exemple",4,GLOWC[2],pulse(t,11.5))
    else: fn=scr_single("exemple",2)
    # position
    idle=(540,1065+6*math.sin(t*1.6)); ycl=y_for_pagetop(900,170); close=(540,ycl)
    zz=clamp(s_zoom,0,1); cx=idle[0]+(close[0]-idle[0])*zz; cy=idle[1]+(close[1]-idle[1])*zz
    ang=-3.0*(1-zz)
    if fin>0:
        w=int(900+(380-900)*fin); cx=540+(352-540)*fin; cy=ycl+(835-ycl)*fin; ang=-4.0*fin
    if t<3.0: return None
    ent=eback((t-3.0)/.7,1.2) if t<3.7 else 1.0
    cy+= (1-ent)*1100
    return phone_img(w,fn,ang),cx,cy
def frame_A(t):
    cv=bg_wood(t)
    # bulles
    for i,(q,t0,(col,_)) in enumerate(QA):
        if t<t0: continue
        B=bubble(q,col); u=eback((t-t0)/.42,1.6); sc=.62+.38*u; a=clamp((t-t0)/.12); out=eio((t-3.0)/.42)
        im=B.resize((int(B.width*sc),int(B.height*sc)),Image.BICUBIC); yy=560+i*236-out*500; xx=540+(-26 if i%2==0 else 26)
        if a<1 or out>0: im=im.copy(); im.putalpha(im.getchannel("A").point(lambda v:int(v*a*(1-out))))
        if out<1: place(cv,im,xx,yy,1.0,True,(10,16),14,.30)
    # affiche (fin)
    if t>13.0:
        ps=rot(sheet(PG("affiche",1),420),4.0); u=eio((t-13.2)/.65); place(cv,ps,1300+(768-1300)*u,850,1.0,True,(14,20),16,.36)
    pr=phoneA(t)
    if pr: im,cx,cy=pr; place(cv,im,cx,cy,1.0,True,(20,30),20,.40)
    # texte principal
    if 3.3<=t<6.5:
        L=tlayer("Toutes les infos d'arrivée\nau même endroit",F("ExtraBold",68),GREEN); card=rrect((L.width+90,L.height+50),52,(248,243,231,240)); card.alpha_composite(L,(45,25)); a=clamp((6.5-t)/.3)
        im=card; 
        sc=.8+.2*eback((t-3.3)/.4,1.5); im=im.resize((int(im.width*sc),int(im.height*sc)),Image.BICUBIC)
        if a<1: im=im.copy(); im.putalpha(im.getchannel("A").point(lambda v:int(v*a)))
        place(cv,im,540,330,1.0,True,(0,12),14,.28)
    if t>=13.4:
        L=tlayer("Guide mobile FR/EN\n+ affiche Wi-Fi A4",F("ExtraBold",76),GREEN); card=rrect((L.width+80,L.height+44),54,(248,243,231,242)); card.alpha_composite(L,(40,22)); popt(cv,card,540,330,t,13.4,.4)
    if t>=15.2:
        t1=tlayer("FeuilleVolanteCie",F("ExtraBold",78),GREEN); t2=tlayer("sur Etsy",F("SemiBold",56),(120,86,24)); card=rrect((860,230),56,(248,243,231,246)); card.alpha_composite(t1,((860-t1.width)//2,22)); card.alpha_composite(t2,((860-t2.width)//2,128)); 
        u=eback((t-15.2)/.5,1.3); im=card.resize((int(card.width*(.7+.3*u)),int(card.height*(.7+.3*u))),Image.BICUBIC); place(cv,im,540,1340,clamp((t-15.2)/.2),True,(0,14),16,.30)
    return post(cv)
# ======================= VIDÉO B : la démo =======================
def frB_phone(t):
    """(image, cx, cy) selon l'étape"""
    # états : hook (0-2.4) | FR/EN (2.4-4.8) | étape 1 (4.8-7.2) | étape 2 (7.2-9.8) | étape 3 (9.8-12.2) pas de téléphone | fin (12.2-)
    fr_geo=lambda w: (page_top_off(w),)
    if t<2.4:
        w=620; fn=scr_single("exemple",2); cx,cy=540,1090+8*math.sin(t*2.0); ang=3.0*(1-eio((t-2.0)/.4)); w=int(620+140*eio((t-2.0)/.5)); 
        return phone_img(w,fn,ang),cx,cy
    if t<4.8:
        w=760; u=eio((t-2.4)/.5); fn=scr_fren(t); yc=1090+(y_for_pagetop(760,395)-1090)*u
        return phone_img(w,fn,0),540,yc
    if t<7.2:
        w=int(760+(600-760)*eio((t-4.8)/.5)); yc=y_for_pagetop(760,395); yt=1090
        cy=yc+(yt-yc)*eio((t-4.8)/.5)
        if t<5.5: fn=scr_single("guide",2)
        else: fn=scr_wipe("guide",2,"exemple",2,(t-5.5)/.9)
        return phone_img(w,fn,0),540,cy
    if t<9.8:
        u=eio((t-7.2)/.5); w=int(600+(300-600)*u); cx=540; cy=1050+(640-1050)*u
        return phone_img(w,scr_single("exemple",2),0),cx,cy
    if t<12.2: return None
    u=eio((t-12.2)/.5); w=int(380); return phone_img(w,scr_single("exemple",2),-4),330,620
def scr_fren(t):
    def fn(sw,sh):
        pg=PG("exemple",2); scr,top,s=screen_pg(pg,sw,sh); ov=Image.new("RGBA",scr.size,(0,0,0,0)); d=ImageDraw.Draw(ov)
        def hl(y0,y1,col,label,t0,x1=307):
            k=clamp((t-t0)/.3)
            if k<=0: return
            r=(34*s,top+y0*s,x1*s,top+y1*s); d.rounded_rectangle(r,int(9*s),fill=col+(int(70*k),),outline=col+(int(255*k),),width=max(3,int(2.4*s)))
            f=F("ExtraBold",int(15*s)); tw=d.textlength(label,font=f); bx=(x1+6)*s; d.rounded_rectangle((bx,top+(y0+y1)/2*s-11*s,bx+tw+16*s,top+(y0+y1)/2*s+11*s),int(11*s),fill=col+(int(255*k),)); d.text((bx+8*s,top+(y0+y1)/2*s-9*s),label,font=f,fill="white")
        hl(396.5,427.5,(196,128,28),"FR",2.9); hl(429,459,(46,126,86),"EN",3.5,x1=300)
        base=scr.convert("RGBA"); base.alpha_composite(ov); return base.convert("RGB")
    return fn
def pdf_chip():
    L=rrect((470,110),30,(255,255,255,255),outline=(210,200,180,255),w=3); d=ImageDraw.Draw(L)
    d.rounded_rectangle((22,18,82,92),8,fill=(200,60,50,255)); d.polygon([(62,18),(82,38),(62,38)],fill=(240,150,140,255)); d.text((26,56),"PDF",font=F("ExtraBold",24),fill="white")
    d.text((104,24),"Guide-arrivee.pdf",font=F("ExtraBold",36),fill=GREEN); d.text((104,66),"Guide mobile FR/EN",font=F("SemiBold",26),fill=OLIVE); return L
def message_card(t,t0):
    w,h=920,420; C=rrect((w,h),52,(248,243,231,248)); d=ImageDraw.Draw(C)
    d.text((44,30),"Message au voyageur",font=F("ExtraBold",36),fill=OLIVE); d.line((44,92,w-44,92),fill=(210,200,180,255),width=3)
    k=clamp((t-(t0+.55))/.35)
    if k>0:
        bw,bh=720,86; B=rrect((bw,bh),40,GREEN+(255,)); dd=ImageDraw.Draw(B); dd.text((34,20),"Bonjour ! Voici votre guide d'arrivée.",font=F("SemiBold",36),fill=CREAM); 
        Bs=B.resize((int(bw*(.8+.2*eback(k))),int(bh*(.8+.2*eback(k)))),Image.BICUBIC); C.alpha_composite(Bs,(w-44-Bs.width,112))
    k2=clamp((t-(t0+.8))/.35)
    if k2>0:
        P=pdf_chip(); P=P.resize((int(P.width*(.8+.2*eback(k2))),int(P.height*(.8+.2*eback(k2)))),Image.BICUBIC); C.alpha_composite(P,(w-44-P.width,222))
    if t>=t0+1.35:
        f=F("ExtraBold",40); d.text((w-44-d.textlength("Envoyé  ✓",font=f),345),"Envoyé  ",font=f,fill=(46,126,86))
        d.line((w-44-62,372,w-44-48,386,w-44-22,356),fill=(46,126,86),width=8,joint="curve")
    return C
def tape(): 
    T=Image.new("RGBA",(150,46),(0,0,0,0)); ImageDraw.Draw(T).rectangle((0,0,150,46),fill=(236,218,160,190)); return rot(T,-5)
def frame_B(t):
    # fond
    cv=bg_green(t)
    if 9.6<=t<12.4:
        k=eio((t-9.6)/.5)*(1-eio((t-12.0)/.4)); w_=bg_wall(t); m=Image.new("L",(W,H),0); ImageDraw.Draw(m).rectangle((0,int(H*(1-k)),W,H),fill=255); cv.paste(w_,(0,0),m)
    # hook
    if t<2.4:
        L=tlayer("Ton voyageur\narrive ce soir ?",F("ExtraBold",98),CREAM); a=clamp((2.4-t)/.25); 
        im=L.copy(); im.putalpha(im.getchannel("A").point(lambda v:int(v*a))); paste_clip(cv,im,540-im.width/2,340-im.height/2-(1-a)*40)
    pr=frB_phone(t)
    if pr:
        im,cx,cy=pr; place(cv,im,cx,cy,1.0,True,(0,26),24,.45)
    # chips d'étape
    def top_chip(txt,num,t0,t1,col=(GREEN),bg=(248,243,231,242),y=300):
        if t0<=t<t1: 
            c=chip(txt,col,bg,num,56); a=clamp((t1-t)/.2); 
            im=c; 
            if a<1: im=im.copy(); im.putalpha(im.getchannel("A").point(lambda v:int(v*a)))
            popt(cv,im,540,y,t,t0,.35,a)
    if 2.4<=t<4.8:
        top_chip("Français + anglais",None,2.45,4.8)
        L=tlayer("Chaque page du guide est bilingue",F("SemiBold",50),CREAM,820); pl=rrect((L.width+60,L.height+30),44,GREEN+(238,)); pl.alpha_composite(L,(30,15)); popt(cv,pl,540,1395,t,2.9,.35,clamp((4.8-t)/.2))
    top_chip("Personnalise le guide",1,4.8,7.2)
    if 5.4<=t<7.2:
        L=tlayer("Remplace les [champs] par les infos de ton logement",F("SemiBold",48),CREAM,820); popt(cv,L,540,430,t,5.45,.35,clamp((7.2-t)/.2))
    top_chip("Envoie le PDF au voyageur",2,7.2,9.8)
    if 7.2<=t<9.8:
        t0=8.0; u=clamp((t-7.9)/.7); 
        if t<8.6:
            P=pdf_chip().resize((300,70),Image.LANCZOS); x=540+(540-540)*eio(u); y=640+(1060-640)*eio(u)-60*math.sin(u*math.pi); place(cv,P,x,y,clamp(u*3),True,(6,10),8,.35)
        C=message_card(t,8.2); k=eio((t-7.8)/.5); place(cv,C,540,1180+(1-k)*300,clamp(k*2)*clamp((9.8-t)/.2),True,(0,18),22,.35)
    if 9.9<=t<12.2:
        k=eback((t-10.1)/.7,1.2); ps=rot(sheet(PG("affiche",1),560),-1.5+1.2*math.sin(t*1.8)*clamp((t-10.8)/.6)); im,p=shadowed(ps,(14,22),16,.34); 
        T=tape(); im2=im.copy(); im2.alpha_composite(T,(p+30,p-20)); im2.alpha_composite(rot(T,10),(p+ps.width-170,p-18))
        cyy=900-(1-clamp(k,0,1.2))*900; paste_clip(cv,im2,540-im2.width/2,cyy-im2.height/2)
        L=tlayer("QR code à ajouter : emplacement prévu",F("SemiBold",46),(60,78,66),820); popt(cv,L,540,1385,t,10.9,.35,clamp((12.2-t)/.2))
    top_chip("Affiche le Wi-Fi dans le gîte",3,9.8,12.2,col=CREAM,bg=GREEN+(246,))
    # fin
    if t>=12.2:
        u=eio((t-12.2)/.5); pp=sheet(PG("affiche",1),420); pp=rot(pp,4.0); place(cv,pp,740+(1-u)*500,640,clamp(u*2),True,(12,18),14,.4)
        pr2=frB_phone(t)
        if pr2: place(cv,pr2[0],pr2[1],pr2[2],clamp(u*3),True,(12,22),14,.4)
        L=tlayer("Kit arrivée autonome · FeuilleVolanteCie sur Etsy",F("ExtraBold",62),CREAM,900); popt(cv,L,540,1090,t,12.5,.4)
        L2=tlayer("Guide mobile FR/EN + affiche Wi-Fi A4",F("SemiBold",46),(226,196,128),860); popt(cv,L2,540,1300,t,12.8,.4)
    return post(cv)
if __name__=="__main__":
    fr={"A":frame_A,"B":frame_B}[VER]
    if len(sys.argv)>2:
        a,b,n,od=float(sys.argv[2]),float(sys.argv[3]),int(sys.argv[4]),pathlib.Path(sys.argv[5]); od.mkdir(parents=True,exist_ok=True)
        for t in np.linspace(a,b,n): fr(float(t)).save(od/f"{VER}_{t:05.2f}.png")
    else:
        N=int(TOTAL*FPS); out=pathlib.Path("/home/user/Conte-enfant-/MARKETING-ETSY/KIT-GITE/out")/f"{VER}_sans_audio.mp4"; out.parent.mkdir(exist_ok=True)
        p=subprocess.Popen(["ffmpeg","-y","-loglevel","error","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","-","-c:v","libx264","-crf","17","-preset","medium","-pix_fmt","yuv420p","-movflags","+faststart",str(out)],stdin=subprocess.PIPE)
        for i in range(N):
            p.stdin.write(fr(i/FPS).tobytes())
            if i%60==0: print("frame",i,"/",N,flush=True)
        p.stdin.close(); p.wait(); print("rendu ok")
