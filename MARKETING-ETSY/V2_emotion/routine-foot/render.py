"""Rendu de la pub 'routine foot' (motion design 1080x1920, 30 i/s) à partir de la VRAIE image de la fiche. Usage: python3 render.py [t_debut t_fin sortie_png_dir] ou sans argument = rendu complet MP4."""
import json, math, sys, subprocess, pathlib, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as ndi
HERE=pathlib.Path(__file__).resolve().parent; ROOT=HERE.parents[1]
W,H,FPS=1080,1920,30
TL=json.load(open(HERE/"timeline.json")); S={s["id"]:s for s in TL["segments"]}; TOTAL=TL["total"]; EV=json.load(open(HERE/"events.json"))
FONT=lambda w,s: ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter-{w}.otf",s)
GREEN=(30,90,52); MINT=(235,245,236); WALL=(250,222,172); ORANGE=(255,96,64); DARK=(36,33,45)
clamp=lambda x,a=0,b=1: max(a,min(b,x))
def eo3(x): x=clamp(x); return 1-(1-x)**3
def eio(x): x=clamp(x); return 3*x*x-2*x**3
def eback(x,s=1.7): x=clamp(x); return 1+(s+1)*(x-1)**3+s*(x-1)**2
# ---------- source réelle (image de la fiche Etsy, non retouchée) ----------
src=Image.open(ROOT/"assets/p7.jpg").convert("RGB"); PX0,PY0,PX1,PY1=118,150,1150,1655
page=src.crop((PX0,PY0,PX1,PY1)); PW,PH=page.size
a=np.asarray(src).astype(int); sub=a[190:1655,118:1150]; lab,n=ndi.label(sub.max(axis=2)<120); boxes=[]
for i,s in enumerate(ndi.find_objects(lab)):
    h=s[0].stop-s[0].start; w=s[1].stop-s[1].start
    if 22<=h<=48 and 22<=w<=48 and abs(h-w)<=8 and (lab[s]==i+1).sum()<.6*h*w: boxes.append(((s[1].start+s[1].stop)/2+118,(s[0].start+s[0].stop)/2+190))
boxes.sort(key=lambda b:b[1]); rows=[sorted(boxes[i*7:(i+1)*7],key=lambda b:b[0]) for i in range(12)]
assert len(boxes)==84
MORN=[r[0] for r in rows[:6]]; EVE=[r[0] for r in rows[6:]]
morn_c=(np.mean([b[0] for b in MORN]),np.mean([b[1] for b in MORN])); eve_c=(np.mean([b[0] for b in EVE]),np.mean([b[1] for b in EVE]))
PC=(634,902)  # centre de la page en coordonnées source
# ---------- utilitaires dessin ----------
_tc={}
def txt_layer(t,font,fill,stroke=0,sc=(0,0,0),spacing=1.15,align="center"):
    k=(t,id(font),fill,stroke)
    if k in _tc: return _tc[k]
    d=ImageDraw.Draw(Image.new("RGBA",(4,4))); bb=d.multiline_textbbox((0,0),t,font=font,spacing=int(font.size*(spacing-1)),stroke_width=stroke,align=align)
    L=Image.new("RGBA",(int(bb[2]-bb[0])+20,int(bb[3]-bb[1])+20),(0,0,0,0)); ImageDraw.Draw(L).multiline_text((10-int(bb[0]),10-int(bb[1])),t,font=font,fill=fill,spacing=int(font.size*(spacing-1)),stroke_width=stroke,stroke_fill=sc,align=align)
    _tc[k]=L; return L
def paste_c(img,L,cx,cy,scale=1.0,alpha=1.0):
    if scale<=0.01 or alpha<=0: return
    if abs(scale-1)>.005: L=L.resize((max(1,int(L.width*scale)),max(1,int(L.height*scale))),Image.BICUBIC)
    if alpha<1: L=L.copy(); L.putalpha(L.getchannel("A").point(lambda v:int(v*alpha)))
    img.paste(L,(int(cx-L.width/2),int(cy-L.height/2)),L)
def pop(img,L,cx,cy,t,t0,dur=.35):
    if t<t0: return
    paste_c(img,L,cx,cy,.55+.45*eback((t-t0)/dur),clamp((t-t0)/.12))
def rrect_layer(w,h,fill,r,outline=None):
    L=Image.new("RGBA",(w,h),(0,0,0,0)); ImageDraw.Draw(L).rounded_rectangle((0,0,w-1,h-1),r,fill=fill,outline=outline,width=4 if outline else 0); return L
def shadow(w,h,r,blur=16,off=10,op=90):
    L=Image.new("RGBA",(w+blur*4,h+blur*4),(0,0,0,0)); ImageDraw.Draw(L).rounded_rectangle((blur*2,blur*2+off,blur*2+w,blur*2+h+off),r,fill=(0,0,0,op)); return L.filter(ImageFilter.GaussianBlur(blur))
BG_A=np.zeros((H,W,3),np.uint8); g=np.linspace(0,1,H)[:,None]; 
for c,(c0,c1) in enumerate(zip((44,40,56),(20,18,26))): BG_A[:,:,c]=(c0+(c1-c0)*g).astype(np.uint8)
vig=np.zeros((H,W),np.float32); yy,xx=np.mgrid[0:H,0:W]; vig=np.clip(((xx-W/2)**2/(W/2)**2+(yy-H/2)**2/(H/2)**2),0,1.4)
BG_A=(BG_A*(1-.35*vig[:,:,None])).astype(np.uint8); BG_A_IMG=Image.fromarray(BG_A)
# ---------- légendes ----------
CAPF=FONT("ExtraBold",62)
def caption(img,t,skip=()):
    for s in TL["segments"]:
        if s["caption"] and s["id"] not in skip and s["start"]-.05<=t<=s["start"]+s["dur"]+.25:
            if s["id"]=="self":
                tl=txt_layer(s["caption"],FONT("ExtraBold",58),(255,255,255)); P=rrect_layer(tl.width+90,tl.height+50,GREEN,60); P.alpha_composite(tl,(45,25)); pop(img,P,W/2,1540,t,s["start"]-.05,.3)
            else:
                L=txt_layer(s["caption"],CAPF,(255,255,255),stroke=9,sc=(20,25,22)); pop(img,L,W/2,1500,t,s["start"]-.05,.25)
# ---------- SCÈNE A : le matin qui dérape ----------
BUB=[("Mets tes chaussures.","7:42",EV["pings"][0]),("Tu as brossé tes dents ?","7:45",EV["pings"][1]),("On va être en retard !","7:49",EV["pings"][2]),("METS TES CHAUSSURES !!","7:53",EV["pings"][3])]
def scene_A(t):
    img=BG_A_IMG.copy().convert("RGBA"); d=ImageDraw.Draw(img)
    mins=42+min(14,int(max(0,t-.3)*2.4)); late=clamp((t-3.2)/1.0)
    col=(255,255-int(140*late),255-int(160*late))
    L=txt_layer(f"7:{mins:02d}",FONT("ExtraBold",300),col); 
    if late>0:
        glow=L.filter(ImageFilter.GaussianBlur(26)); gl=Image.new("RGBA",glow.size,(255,70,40,0)); gl.putalpha(glow.getchannel("A").point(lambda v:int(v*.8*late))); img.paste(gl,(int(W/2-gl.width/2),int(300-gl.height/2)),gl)
    paste_c(img,L,W/2,300,1+.02*math.sin(t*9)*late)
    rem=60-mins; paste_c(img,txt_layer(f"Départ à l'école dans {rem} min",FONT("SemiBold",44),(185,182,200)),W/2,500)
    ys=[690,880,1070,1270]
    for i,(tx,hh,t0) in enumerate(BUB):
        big=i==3; f=FONT("ExtraBold" if big else "SemiBold",58 if big else 50)
        tl=txt_layer(tx,f,(255,255,255) if big else (35,33,45)); w=tl.width+90; h=tl.height+70+(20 if big else 0)
        B=rrect_layer(w,h,ORANGE if big else (236,236,244),42); B.alpha_composite(tl,((w-tl.width)//2,(h-tl.height)//2))
        if big:
            bd=ImageDraw.Draw(B)
        cx=70+w/2+(math.sin(t*38)*5 if big and t>t0+.3 else 0); 
        pop(img,B,cx,ys[i],t,t0,.3)
        if t>t0+.15: paste_c(img,txt_layer(f"Vous · {hh}",FONT("SemiBold",28),(150,147,165)),70+120,ys[i]+h/2+24,1,clamp((t-t0-.15)/.2)) if not big else None
        if big and t>t0+.25:
            bw=140; bg=rrect_layer(bw,bw,(255,255,255),70); ImageDraw.Draw(bg).text((bw/2,bw/2),"×4",font=FONT("ExtraBold",64),fill=ORANGE,anchor="mm")
            pop(img,bg,70+w-20,ys[i]-h/2-10,t,t0+.25,.3)
    return img.convert("RGB")
# ---------- SCÈNE B/C : le frigo + la page réelle, caméra mobile ----------
FR=(-80,-170,1360,2020)  # frigo en coords source
def cam_map(cam):
    cx,cy,z,oy=cam
    return (lambda x:(x-cx)*z+W/2),(lambda y:(y-cy)*z+H/2+oy)
def draw_page(img,cam,dy=0.0,alpha=1.0):
    cx,cy,z,oy=cam; mx,my=cam_map(cam)
    x0,y0=mx(PX0),my(PY0+dy); w,h=PW*z,PH*z
    vx0,vy0=max(0,-x0),max(0,-y0); vx1,vy1=min(w,W-x0),min(h,H-y0)
    if vx1<=vx0 or vy1<=vy0: return
    box=(vx0/z,vy0/z,vx1/z,vy1/z); out=page.resize((max(1,int(vx1-vx0)),max(1,int(vy1-vy0))),Image.LANCZOS,box=box)
    img.paste(out,(int(x0+vx0),int(y0+vy0)))
def scene_B(t,cam,dy=0.0,magnets=0.0,ticks=(),evticks=(),extra=None):
    img=Image.new("RGB",(W,H),WALL); d=ImageDraw.Draw(img,"RGBA"); mx,my=cam_map(cam); z=cam[2]
    # mur : plinthe + ombre douce
    if my(1990)<H: d.rectangle((0,my(1990),W,H),fill=(214,186,140))
    x0,y0,x1,y1=mx(FR[0]),my(FR[1]),mx(FR[2]),my(FR[3])
    sh=shadow(int(x1-x0),int(y1-y0),int(60*z),blur=int(30*z)+2,off=int(24*z),op=95); img.paste(sh,(int(x0-sh.width/2+(x1-x0)/2),int(y0-sh.height/2+(y1-y0)/2)),sh)
    d.rounded_rectangle((x0,y0,x1,y1),int(60*z),fill=MINT,outline=(196,214,198),width=max(2,int(8*z)))
    d.line((x0+10*z,my(1830),x1-10*z,my(1830)),fill=(205,222,207),width=max(2,int(6*z)))
    d.rounded_rectangle((mx(1250),my(80),mx(1292),my(560)),int(20*z),fill=(176,196,180)); d.rounded_rectangle((mx(1250),my(1500),mx(1292),my(1760)),int(20*z),fill=(176,196,180))
    draw_page(img,cam,dy)
    d=ImageDraw.Draw(img,"RGBA")
    # aimants
    if magnets>0:
        for (X,Y,c) in ((300,214,(224,60,50)),(1010,238,(245,190,40))):
            r=int(34*z*eback(magnets)); 
            if r>1:
                d.ellipse((mx(X)-r,my(Y+dy)-r+3,mx(X)+r,my(Y+dy)+r+3),fill=(0,0,0,70)); d.ellipse((mx(X)-r,my(Y+dy)-r,mx(X)+r,my(Y+dy)+r),fill=c); d.ellipse((mx(X)-r*.55,my(Y+dy)-r*.6,mx(X)-r*.05,my(Y+dy)-r*.1),fill=(255,255,255,110))
    for (bx,by),tk in ticks: draw_tick(img,cam,bx,by,tk)
    if extra: extra(img,cam)
    return img
def draw_tick(img,cam,bx,by,k):
    if k<=0: return
    cx,cy,z,oy=cam; mx,my=cam_map(cam); s=int(70*z)+8; SS=4
    P=Image.new("RGBA",(s*SS,s*SS),(0,0,0,0)); d=ImageDraw.Draw(P); c=s*SS/2
    f=clamp(k/.25); d.rounded_rectangle((c-17*z*SS,c-17*z*SS,c+17*z*SS,c+17*z*SS),int(7*z*SS),fill=(130,215,150,int(120*f)))
    pts=[(-9,0),(-2,8),(11,-10)]; seg=[math.dist(pts[0],pts[1]),math.dist(pts[1],pts[2])]; tot=sum(seg); run=eo3(k/.35)*tot; path=[pts[0]]
    if run<=seg[0]: u=run/seg[0]; path.append((pts[0][0]+(pts[1][0]-pts[0][0])*u,pts[0][1]+(pts[1][1]-pts[0][1])*u))
    else: u=(run-seg[0])/seg[1]; path+= [pts[1],(pts[1][0]+(pts[2][0]-pts[1][0])*u,pts[1][1]+(pts[2][1]-pts[1][1])*u)]
    q=[(c+px*z*SS,c+py*z*SS) for px,py in path]; d.line(q,fill=(22,150,70,255),width=int(6.5*z*SS),joint="curve")
    for p in (q[0],q[-1]): r=3.2*z*SS; d.ellipse((p[0]-r,p[1]-r,p[0]+r,p[1]+r),fill=(22,150,70,255))
    P=P.resize((s,s),Image.LANCZOS); img.paste(P,(int(mx(bx)-s/2),int(my(by)-s/2)),P)
# ---------- caméra (keyframes) ----------
T_AB=S["idea"]["start"]-.35; T_DROP=EV["thud"]-.5
def cam_at(t):
    z0=.54; base=(PC[0],PC[1]+60,z0,70)
    kf=[(0,base),(S["prod"]["start"]-.3,base),(S["prod"]["start"]+.9,(PC[0],PC[1]+20,.93,0)),
        (S["t1"]["start"]-.4,(PC[0],PC[1]+20,.93,0)),(S["t1"]["start"]+.7,(690,morn_c[1]+110,1.24,-30)),
        (S["t6"]["start"]+S["t6"]["dur"],(690,morn_c[1]+110,1.28,-30)),(S["self"]["start"]+.2,(690,morn_c[1]+110,1.28,-30)),
        (S["ben"]["start"]-.1,(690,morn_c[1]+110,1.24,-30)),(S["ben"]["start"]+.9,(PC[0],PC[1]-40,.80,120)),
        (S["cta"]["start"]-.35,(PC[0],PC[1]-40,.80,120)),(S["cta"]["start"]+.7,(PC[0],PC[1]+0,.5,-130)),(TOTAL,(PC[0],PC[1]-30,.56,-120))]
    for (t0,c0),(t1,c1) in zip(kf,kf[1:]):
        if t0<=t<=t1:
            u=eio((t-t0)/(t1-t0) if t1>t0 else 1); return tuple(a+(b-a)*u for a,b in zip(c0,c1))
    return kf[-1][1]
def tick_progress(t):
    out=[]
    for i,tt in enumerate(EV["ticks"]): out.append((MORN[i],clamp((t-tt)/.5)))
    for i,tt in enumerate(EV["evening"]): out.append((EVE[i],clamp((t-tt)/.5)))
    return out
def confetti(img,t):
    t0=EV["ticks"][-1]+.15; u=t-t0
    if not(0<u<1.1): return
    d=ImageDraw.Draw(img,"RGBA"); cols=[(255,96,64),(245,190,40),(30,150,70),(70,140,230)]
    for i in range(26):
        ang=i*2.399; sp=380+(i%5)*90; x=W/2+math.cos(ang)*sp*u; y=1150+math.sin(ang)*sp*u+700*u*u; r=10+(i%3)*4
        d.ellipse((x-r,y-r,x+r,y+r),fill=cols[i%4]+(int(255*(1-u/1.1)),))
# ---------- composition finale ----------
HEAD=FONT("ExtraBold",84); CHIP=FONT("ExtraBold",64)
def frame(t):
    t=min(t,TOTAL-.01); 
    if t<T_AB+.7:
        A=scene_A(t); zA=1+.05*clamp(t/T_AB)
        if zA>1: A=A.resize((int(W*zA),int(H*zA)),Image.BICUBIC).crop((int((W*zA-W)/2),int((H*zA-H)/2),int((W*zA-W)/2)+W,int((H*zA-H)/2)+H))
    cam=cam_at(t); cam=(cam[0]+7*math.sin(t*1.3)/max(cam[2],.4)*.8,cam[1]+6*math.sin(t*1.7+1)/max(cam[2],.4)*.8,cam[2],cam[3]); dy=0.0
    if t<T_DROP+.6:
        u=clamp((t-T_DROP)/.5); dy=-2800*(1-u*u)-0 if t<EV["thud"] else -70*math.exp(-(t-EV["thud"])*8)*abs(math.sin((t-EV["thud"])*12))
    shake=0
    if EV["thud"]<=t<EV["thud"]+.35: shake=10*math.exp(-(t-EV["thud"])*14)*math.sin((t-EV["thud"])*60)
    cam=(cam[0],cam[1]+shake/ max(cam[2],.1),cam[2],cam[3])
    mag=clamp((t-EV["thud"]-.1)/.4)
    ticks=tick_progress(t)
    B=scene_B(t,cam,dy,mag,ticks)
    # titres
    s_idea=S["idea"]; 
    T_H=max(s_idea["start"]-.1,T_AB+.75)
    if T_H<=t<S["prod"]["start"]+.2:
        L=txt_layer("Et si tout était écrit…\nsur le frigo ?",HEAD,GREEN); pop(B,L,W/2,330,t,T_H,.4)
    if S["prod"]["start"]+.9<=t<S["t1"]["start"]+.3:
        for k,(txt,c,xx) in enumerate((("MATIN · 6 étapes",(70,140,230),290),("SOIR · 6 étapes",GREEN,790))):
            Bk=rrect_layer(480,96,c,48); tl=txt_layer(txt,FONT("ExtraBold",42),(255,255,255)); Bk.alpha_composite(tl,((480-tl.width)//2,(96-tl.height)//2)); pop(B,Bk,xx,150,t,S["prod"]["start"]+1.0+k*.35,.3)
        pass
    if S["ben"]["start"]+.1<=t<S["cta"]["start"]-.1:
        for k,(txt,yy) in enumerate((("Moins de rappels",190),("Plus d'autonomie",330))):
            tl=txt_layer("✓  "+txt if False else txt,CHIP,(255,255,255)); w=tl.width+120; Bk=rrect_layer(w,120,GREEN,60); d=ImageDraw.Draw(Bk); d.ellipse((24,28,88,92),fill=(255,255,255)); d.line((40,60,52,72,72,46),fill=GREEN,width=9,joint="curve"); Bk.alpha_composite(tl,(104,(120-tl.height)//2)); pop(B,Bk,W/2,yy,t,S["ben"]["start"]+.15+k*1.5,.3)
    if t>=S["cta"]["start"]-.1:
        u=t-S["cta"]["start"]
        pop(B,txt_layer("Tableau de routine foot",FONT("ExtraBold",88),GREEN),W/2,180,t,S["cta"]["start"]+.1,.4)
        pop(B,txt_layer("PDF à imprimer · 6-10 ans",FONT("SemiBold",50),(60,100,70)),W/2,290,t,S["cta"]["start"]+.3,.4)
        Cd=Image.new("RGBA",(900,330),(0,0,0,0)); ImageDraw.Draw(Cd).rounded_rectangle((0,0,899,329),56,fill=(255,255,255)); 
        for tx,f,yy,c in (("Feuille Volante Cie",FONT("ExtraBold",70),95,GREEN),("sur Etsy · dès 3,20 €",FONT("ExtraBold",62),200,ORANGE)): 
            tl=txt_layer(tx,f,c); Cd.alpha_composite(tl,((900-tl.width)//2,yy-tl.height//2))
        pop(B,Cd,W/2,1480,t,S["cta"]["start"]+.5,.4) if t<S["cta"]["start"]+1.0 else paste_c(B,Cd,W/2,1480,1+.015*math.sin((t-S["cta"]["start"])*4.5))
    confetti(B,t)
    # légendes
    caption(B,t,skip=("idea","ben","cta","prod","t1","t2","t3","t4","t5","t6"))
    if S["prod"]["start"]<=t<S["prod"]["start"]+S["prod"]["dur"]+.2 and t<S["prod"]["start"]+.9: pass
    if t<T_AB: out=A
    elif t<T_AB+.7:
        r=eio((t-T_AB)/.7)*1500; m=Image.new("L",(W,H),0); ImageDraw.Draw(m).ellipse((W/2-r,H/2-r,W/2+r,H/2+r),fill=255); out=Image.composite(B,A,m)
        caption(out,t,skip=("idea","ben","cta","prod","t1","t2","t3","t4","t5","t6"))
    else: out=B
    if t<T_AB:
        out=A; caption(out,t,skip=("idea","ben","cta","prod","t1","t2","t3","t4","t5","t6"))
    # fondu d'ouverture / fermeture
    if t>TOTAL-.4: out=Image.blend(out,Image.new("RGB",(W,H),(250,222,172)),(t-(TOTAL-.4))/.4*.0)
    return out
if __name__=="__main__":
    if len(sys.argv)>1:
        a,b,od=float(sys.argv[1]),float(sys.argv[2]),pathlib.Path(sys.argv[3]); od.mkdir(exist_ok=True,parents=True); n=int(sys.argv[4]) if len(sys.argv)>4 else 6
        for i,t in enumerate(np.linspace(a,b,n)): frame(float(t)).save(od/f"t{t:05.2f}.png")
    else:
        N=int(TOTAL*FPS); out=ROOT/"V2_emotion/routine-foot/export/routine-foot_V2_sans_audio.mp4"
        p=subprocess.Popen(["ffmpeg","-y","-loglevel","error","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),"-i","-","-c:v","libx264","-crf","16","-preset","medium","-pix_fmt","yuv420p","-movflags","+faststart",str(out)],stdin=subprocess.PIPE)
        for i in range(N):
            p.stdin.write(frame(i/FPS).tobytes())
            if i%90==0: print("frame",i,"/",N,flush=True)
        p.stdin.close(); p.wait(); print("rendu ok")
