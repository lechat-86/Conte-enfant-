import sys, pathlib, numpy as np
sys.path.insert(0,str(pathlib.Path(__file__).parent)); from gite_lib import *
OUT=pathlib.Path("/home/user/Conte-enfant-/LIVRAISON"); OUT.mkdir(exist_ok=True)
W,H=2400,1800
bg=wood(W,H).convert("RGBA")
a=np.asarray(bg).astype(np.float32); yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
light=1.10-0.30*((xx/W)*.55+(yy/H)*.45)                 # lumière de fenêtre venant du haut gauche
a[:,:,:3]*=light[:,:,None]*np.array([1.03,1.0,.94],np.float32); a[:,:,:3]=np.clip(a[:,:,:3]*1.02+6,0,255); bg=Image.fromarray(a.astype(np.uint8))
dp=dapple(W,H,7,.10); dk=Image.new("RGBA",(W,H),(40,34,18,0)); dk.putalpha(dp); bg=Image.alpha_composite(bg,dk)
# accessoire : clé en laiton
ky=key_prop(330,-24); kb,kp=with_shadow(ky,(10,14),9,.45); bg.alpha_composite(kb,(235-kp,1440-kp))
# affiche A4 (derrière) puis téléphone (devant)
ps=sheet(page("affiche",1),790); ps=rot(ps,3.5); pb,pp=with_shadow(ps,(22,30),22,.40); pcx,pcy=1600,1060; bg.alpha_composite(pb,(pcx-pb.width//2,pcy-pb.height//2))
ph=phone(page("exemple",2),590); ph=rot(ph,-4.0); hb,hp=with_shadow(ph,(24,34),24,.42); hcx,hcy=900,1045; bg.alpha_composite(hb,(hcx-hb.width//2,hcy-hb.height//2))
# carte titre
card=rrect((1760,400),56,(248,243,231,238)); cb,cp=with_shadow(card,(0,16),22,.30,contact=False); cx0,cy0=(W-1760)//2,70; bg.alpha_composite(cb,(cx0-cp,cy0-cp))
d=ImageDraw.Draw(bg); t1="Kit arrivée autonome"; f1=F("ExtraBold",168); w1=d.textlength(t1,font=f1); d.text(((W-w1)/2,cy0+36),t1,font=f1,fill=GREEN)
t2="Pour gîtes et locations saisonnières"; f2=F("SemiBold",70); w2=d.textlength(t2,font=f2); d.text(((W-w2)/2,cy0+262),t2,font=f2,fill=OLIVE)
# mention
t3="Guide mobile FR/EN + affiche Wi-Fi A4"; f3=F("ExtraBold",76); w3=d.textlength(t3,font=f3); px0=(W-w3)/2-70
pill=rrect((int(w3+140),132),66,GREEN+(255,)); pb2,pp2=with_shadow(pill,(0,12),16,.35,contact=False); bg.alpha_composite(pb2,(int(px0)-pp2,1646-pp2)); d=ImageDraw.Draw(bg); d.text(((W-w3)/2,1646+26),t3,font=f3,fill=CREAM)
bg.convert("RGB").save(OUT/"Couverture-Etsy-Kit-Arrivee-Autonome_2400x1800.jpg",quality=93,subsampling=0)
print("ok")
