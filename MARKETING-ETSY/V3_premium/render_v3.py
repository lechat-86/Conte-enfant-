"""Rendu V3 : compositing photoréaliste (fond photo CC0 flouté, porte de frigo, page réelle) + caméra à parallaxe, lumière animée, encre, sous-titres.
Usage: python3 render_v3.py <A|B> [t0 t1 n dossier]  (stills)  |  python3 render_v3.py <A|B>  (MP4 sans audio)"""
import sys, json, math, subprocess, pathlib, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
from scipy import ndimage as ndi
sys.path.insert(0,str(pathlib.Path(__file__).parent)); import tl_v3
HERE=pathlib.Path(__file__).resolve().parent; W,H,FPS=1080,1920,30
VER=sys.argv[1]; TL,S=tl_v3.load(VER); EV=tl_v3.events(VER); TOTAL=TL["total"]; META=json.load(open(HERE/"scenes/world.json")); K=META["K"]; X0,Y0=META["X0"],META["Y0"]
FONT=lambda w,s: ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter-{w}.otf",s)
clamp=lambda x,a=0,b=1: max(a,min(b,x)); eio=lambda x:(lambda u:3*u*u-2*u**3)(clamp(x)); eo3=lambda x:1-(1-clamp(x))**3
def eback(x,s=1.6): x=clamp(x); return 1+(s+1)*(x-1)**3+s*(x-1)**2
# ---- ressources ----
bgim=Image.open(HERE/"scenes/bg_nette.jpg").convert("RGB"); bgim=bgim.filter(ImageFilter.GaussianBlur(15))
a=np.asarray(bgim).astype(np.float32); a*=np.array([1.06,1.0,.88],np.float32); a=np.clip(a*1.10+8,0,255); g=a.mean(axis=2,keepdims=True); a=np.clip(g+(a-g)*1.10,0,255); BG=Image.fromarray(a.astype(np.uint8))
WORLD=Image.open(HERE/"scenes/world.png"); CW,CH=WORLD.size
# ---- positions des cases (détectées sur la page redressée) ----
pg=np.asarray(Image.open(HERE/"_src/page_rect.png").convert("RGB")).astype(int); lab,n=ndi.label(pg.max(axis=2)<120); bx=[]
for i,s in enumerate(ndi.find_objects(lab)):
    h=s[0].stop-s[0].start; w=s[1].stop-s[1].start
    if 22<=h<=48 and 22<=w<=48 and abs(h-w)<=8 and (lab[s]==i+1).sum()<.6*h*w: bx.append(((s[1].start+s[1].stop)/2,(s[0].start+s[0].stop)/2))
bx.sort(key=lambda b:b[1]); assert len(bx)==84,len(bx)
ROWS=[sorted(bx[i*7:(i+1)*7]) for i in range(12)]; P=META["page"]; TW,TH=P["tex_w"],P["tex_h"]
def page2world(u,v):
    x=(u-TW/2)*P["w"]/TW; y=(v-TH/2)*P["h"]/TH; th=math.radians(-P["rot"]); return (P["cx"]+x*math.cos(th)-y*math.sin(th), P["cy"]+x*math.sin(th)+y*math.cos(th))
MORN=[page2world(*r[0]) for r in ROWS[:6]]
mc=np.mean([page2world(*r[3]) for r in ROWS[:6]],axis=0); CLOSE_C=(0.0,float(mc[1])+55)
CAMK=tl_v3.cam_keys(VER,CLOSE_C)
def cam_at(t):
    for (t0,c0),(t1,c1) in zip(CAMK,CAMK[1:]):
        if t0<=t<=t1: u=eio((t-t0)/(t1-t0)); return tuple(a+(b-a)*u for a,b in zip(c0,c1))
    return CAMK[-1][1]
def speed(t): c0,c1=cam_at(t-.017),cam_at(t+.017); return abs(math.log(c1[2]/c0[2]))/.034+math.hypot(c1[0]-c0[0],c1[1]-c0[1])*c0[2]/.034/1500
# ---- couches ----
def draw_bg(cam,t):
    cx,cy,z=cam; s=1.10*(z/.8)**.30; bw,bh=BG.width/s,BG.height/s
    px=BG.width/2+clamp(cx*.20,-1,1)*0+cx*.25*1.5; py=BG.height/2+(cy-170)*.18*1.5
    l=clamp(px-bw/2,0,BG.width-bw); tp=clamp(py-bh/2,0,BG.height-bh)
    return BG.resize((W,H),Image.BICUBIC,box=(l,tp,l+bw,tp+bh))
def draw_world(cam):
    cx,cy,z=cam; l=(cx-540/z-X0)*K; t=(cy-960/z-Y0)*K; r=l+W/z*K; b=t+H/z*K
    vl,vt,vr,vb=max(0,l),max(0,t),min(CW,r),min(CH,b)
    out=Image.new("RGBA",(W,H),(0,0,0,0))
    if vr<=vl or vb<=vt: return out
    sx0,sy0=(vl-l)*z/K,(vt-t)*z/K; sw,sh=(vr-vl)*z/K,(vb-vt)*z/K
    crop=WORLD.resize((max(1,round(sw)),max(1,round(sh))),Image.LANCZOS,box=(vl,vt,vr,vb)); out.paste(crop,(round(sx0),round(sy0))); return out
def sun_pattern(cam,t):
    cx,cy,z=cam; gw,gh=W//9,H//9; xs=(np.arange(gw)*9-540)/z+cx; ys=(np.arange(gh)*9-960)/z+cy; X,Y=np.meshgrid(xs,ys)
    u=X*.93+Y*.37-34*t; v=Y*.93-X*.37-20*t; cu,cv_=230,290
    def sm(a,b,x): q=np.clip((x-a)/(b-a),0,1); return q*q*(3-2*q)
    fu=(u/cu)%1; fv=(v/cv_)%1; pane=(sm(.07,.22,fu)*(1-sm(.86,.99,fu)))*(sm(.07,.22,fv)*(1-sm(.86,.99,fv)))
    env=np.exp(-((X+220)/760)**2-((Y-120)/1000)**2); breath=1+.06*math.sin(t*.9)
    L=1.06+.09*breath*env*(pane*1.0-.22)
    L=np.asarray(Image.fromarray((L*128).astype(np.float32),mode="F").resize((W,H),Image.BICUBIC))/128
    return L[:,:,None]*np.array([1.01,1.0,.97],np.float32)[None,None,:]
def tick_overlay(img,cam,t):
    cx,cy,z=cam; sc=z*1.0
    for i,t0 in enumerate(EV["ticks"]):
        k=clamp((t-t0)/.45)
        if k<=0: continue
        wx,wy=MORN[i]; sxp,syp=(wx-cx)*z+540,(wy-cy)*z+960; sz=int(80*z)+10; SS=4
        Pm=Image.new("RGBA",(sz*SS,sz*SS),(0,0,0,0)); d=ImageDraw.Draw(Pm); c=sz*SS/2; rng=np.random.default_rng(i*7+3); ang=math.radians(rng.uniform(-6,6)); size=rng.uniform(.9,1.1)
        pts=[(-9,1),(-2.5,8),(12,-11)]; pts=[(c+(px*math.cos(ang)-py*math.sin(ang))*size*z*SS*1.15,c+(px*math.sin(ang)+py*math.cos(ang))*size*z*SS*1.15) for px,py in pts]
        segl=[math.dist(pts[0],pts[1]),math.dist(pts[1],pts[2])]; run=eo3(k)*sum(segl); path=[pts[0]]
        if run<=segl[0]: u=run/segl[0]; path.append((pts[0][0]+(pts[1][0]-pts[0][0])*u,pts[0][1]+(pts[1][1]-pts[0][1])*u))
        else: u=(run-segl[0])/segl[1]; path+=[pts[1],(pts[1][0]+(pts[2][0]-pts[1][0])*u,pts[1][1]+(pts[2][1]-pts[1][1])*u)]
        wd=int(5.6*z*SS*1.15); d.line(path,fill=(24,86,58,235),width=wd,joint="curve")
        for p in (path[0],path[-1]): d.ellipse((p[0]-wd*.5,p[1]-wd*.5,p[0]+wd*.5,p[1]+wd*.5),fill=(24,86,58,235))
        Pm=Pm.resize((sz,sz),Image.LANCZOS); sh=Pm.filter(ImageFilter.GaussianBlur(1.6)); sh=Image.merge("RGBA",(sh.getchannel("A").point(lambda v:0),)*3+(sh.getchannel("A").point(lambda v:int(v*.25)),))
        img.alpha_composite(sh,(int(sxp-sz/2+1.5),int(syp-sz/2+2.5))); img.alpha_composite(Pm,(int(sxp-sz/2),int(syp-sz/2)))
def dust(img,t):
    d=ImageDraw.Draw(img,"RGBA")
    for i in range(34):
        r=np.random.default_rng(i+90); x=(r.uniform(0,W)+16*math.sin(t*.4+i))%W; y=(r.uniform(0,H)-t*(10+r.uniform(0,18)))%H; rad=r.uniform(1.6,4.2); al=int(70*(.5+.5*math.sin(t*1.3+i*2.1)))
        d.ellipse((x-rad,y-rad,x+rad,y+rad),fill=(255,244,220,al))
# ---- légendes ----
CAP=FONT("ExtraBold",92); _tc={}
def cap_layer(text,hl):
    k=(text,hl)
    if k in _tc: return _tc[k]
    words=text.split(" "); d=ImageDraw.Draw(Image.new("RGBA",(4,4))); lines=[]; cur=""
    for w_ in words:
        if d.textlength((cur+" "+w_).strip(),font=CAP)<=900: cur=(cur+" "+w_).strip()
        else: lines.append(cur); cur=w_
    lines.append(cur); lh=int(CAP.size*1.12); L=Image.new("RGBA",(960,lh*len(lines)+50),(0,0,0,0)); dd=ImageDraw.Draw(L)
    col=(255,206,64,255) if hl else (255,255,255,255)
    for i,l in enumerate(lines): dd.text(((960-d.textlength(l,font=CAP))/2,10+i*lh),l,font=CAP,fill=col)
    sh=Image.new("RGBA",L.size,(0,0,0,0)); sd=ImageDraw.Draw(sh)
    for i,l in enumerate(lines): sd.text(((960-d.textlength(l,font=CAP))/2,10+i*lh+7),l,font=CAP,fill=(40,22,8,170))
    sh=sh.filter(ImageFilter.GaussianBlur(7)); out=Image.alpha_composite(sh,L)
    bb=out.getchannel("A").point(lambda v:255 if v>120 else 0).getbbox()
    if bb:
        pill=Image.new("RGBA",out.size,(0,0,0,0)); ImageDraw.Draw(pill).rounded_rectangle((bb[0]-34,bb[1]-16,bb[2]+34,bb[3]+16),44,fill=(34,20,8,118)); out=Image.alpha_composite(pill,out)
    _tc[k]=out; return out
def captions(img,t):
    for sg in TL["segments"]:
        if sg["id"]=="cta": continue
        for c in sg["chunks"]:
            if c["start"]-.02<=t<=c["end"]:
                hl=any(h==c["text"] or h in c["text"] for h in sg["hl"]); L=cap_layer(c["text"],hl); u=t-c["start"]; sc=.82+.18*eback(u/.2,2.2); al=clamp(u/.08)*clamp((c["end"]-t)/.07)
                im=L.resize((int(L.width*sc),int(L.height*sc)),Image.BICUBIC); 
                if al<1: im.putalpha(im.getchannel("A").point(lambda v:int(v*al)))
                img.alpha_composite(im,(int(W/2-im.width/2),int(1380-im.height/2+14*(1-eo3(u/.2)))))
def cta_card(img,t):
    s=S["cta"]; t0=s["start"]+.02
    if t<t0: return
    u=eback((t-t0)/.55,1.3); yc=1500+(1-u)*520; w,h=960,380
    box=(int(W/2-w/2),int(yc-h/2),int(W/2+w/2),int(yc+h/2)); cl=(max(0,box[0]),max(0,box[1]),min(W,box[2]),min(H,box[3]))
    if cl[2]<=cl[0] or cl[3]<=cl[1]: return
    reg=img.crop(box).filter(ImageFilter.GaussianBlur(26)).convert("RGBA"); wh=Image.new("RGBA",reg.size,(255,250,242,196)); reg=Image.alpha_composite(reg,wh)
    m=Image.new("L",reg.size,0); ImageDraw.Draw(m).rounded_rectangle((0,0,w-1,h-1),56,fill=255)
    sh=Image.new("RGBA",(w+120,h+120),(0,0,0,0)); ImageDraw.Draw(sh).rounded_rectangle((60,76,60+w,76+h),56,fill=(40,22,8,110)); sh=sh.filter(ImageFilter.GaussianBlur(24)); img.alpha_composite(sh,(box[0]-60,box[1]-60))
    d=ImageDraw.Draw(reg); DK=(42,30,22)
    def cen(txt,f,y,fill,al=1.0): d.text(((w-d.textlength(txt,font=f))/2,y),txt,font=f,fill=fill)
    ch=s["chunks"]; 
    cen("À télécharger et à imprimer chez soi",FONT("SemiBold",43),44,DK)
    if t>=ch[1]["start"]-.05: cen("Disponible sur Etsy",FONT("ExtraBold",84),108,(24,86,58))
    if t>=ch[2]["start"]-.05:
        pu=eback((t-ch[2]["start"]+.05)/.35,2.0); pw,ph=int(270*pu),int(92*pu)
        if pw>10: d.rounded_rectangle((w/2-pw/2-150,262-ph/2+44,w/2+pw/2-150,262+ph/2+44),ph//2,fill=(255,106,60)); d.text((w/2-150-d.textlength("3,20 €",font=FONT("ExtraBold",66))/2*pu,262+44-34*pu),"3,20 €",font=FONT("ExtraBold",int(66*max(pu,.1))),fill="white") if pu>.6 else None
        cen("Feuille Volante Cie",FONT("SemiBold",36),0,DK) if False else d.text((w/2+10,262+44-22),"Feuille Volante Cie",font=FONT("ExtraBold",38),fill=DK)
    reg.putalpha(m); img.alpha_composite(reg,(box[0],box[1]))
# ---- composition ----
def core(t):
    cam=cam_at(t); cx,cy,z=cam
    cam=(cx+6*math.sin(t*1.1)/z,cy+5*math.sin(t*1.5+1)/z,z*(1+.003*math.sin(t*.8)))
    img=draw_bg(cam,t).convert("RGBA"); wl=draw_world(cam); arr=np.asarray(wl).astype(np.float32)
    L=sun_pattern(cam,t); rgb=arr[:,:,:3]*L; wl=Image.fromarray(np.dstack([np.clip(rgb,0,255),arr[:,:,3]]).astype(np.uint8),"RGBA")
    img.alpha_composite(wl); tick_overlay(img,cam,t); return img
def frame(t):
    t=min(t,TOTAL-.01); sp=speed(t); n=1
    if sp>.9: n=3
    if n==1: img=core(t)
    else:
        dt=min(.016,sp*.012); acc=sum(np.asarray(core(t+k*dt).convert("RGB")).astype(np.float32) for k in (-1,0,1))/3; img=Image.fromarray(acc.astype(np.uint8)).convert("RGBA")
    dust(img,t)
    f=np.asarray(img.convert("RGB")).astype(np.float32)/255
    # bloom
    sm=Image.fromarray((f*255).astype(np.uint8)).resize((W//4,H//4),Image.BILINEAR); lum=np.asarray(sm).astype(np.float32).mean(axis=2)/255
    hi=np.clip((np.asarray(sm).astype(np.float32)/255-.86)*3.2,0,1); bl=np.asarray(Image.fromarray((hi*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)).resize((W,H),Image.BICUBIC)).astype(np.float32)/255; f=f+bl*.10
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); r2=((xx-W/2)/(W/2))**2+((yy-H*.48)/(H/2))**2; f*=(1-.14*np.clip(r2,0,1.3))[:,:,None]
    f=np.clip(f,0,1); f=f**(1/1.10); g_=f.mean(axis=2,keepdims=True); f=np.clip(g_+(f-g_)*1.12,0,1); f=f*np.array([1.01,1.0,.97],np.float32)
    # scrim bas (lisibilité des sous-titres)
    sc=np.clip((yy-1050)/450,0,1)**1.4*.34; f=f*(1-sc[:,:,None])+np.array([.10,.06,.03],np.float32)*sc[:,:,None]
    f+=np.random.default_rng(int(t*FPS)).normal(0,.012,(H,W,1)).astype(np.float32)
    img=Image.fromarray((np.clip(f,0,1)*255).astype(np.uint8)).convert("RGBA")
    captions(img,t); cta_card(img,t)
    return img.convert("RGB")
if __name__=="__main__":
    if len(sys.argv)>2:
        a,b,n,od=float(sys.argv[2]),float(sys.argv[3]),int(sys.argv[4]),pathlib.Path(sys.argv[5]); od.mkdir(parents=True,exist_ok=True)
        for t in np.linspace(a,b,n): frame(float(t)).save(od/f"{VER}_t{t:05.2f}.png")
    else:
        N=int(TOTAL*FPS); out=HERE/f"export/V3_{VER}_sans_audio.mp4"
        p=subprocess.Popen(["ffmpeg","-y","-loglevel","error","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","-","-c:v","libx264","-crf","15","-preset","medium","-pix_fmt","yuv420p","-movflags","+faststart",str(out)],stdin=subprocess.PIPE)
        for i in range(N):
            p.stdin.write(frame(i/FPS).tobytes())
            if i%60==0: print("frame",i,"/",N,flush=True)
        p.stdin.close(); p.wait(); print("rendu ok")
