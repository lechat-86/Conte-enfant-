import sys, pathlib, csv
from PIL import Image, ImageDraw, ImageFont, ImageFilter
sys.path.insert(0,str(pathlib.Path(__file__).parent)); from donnees import P, COMMUN
ROOT=pathlib.Path(__file__).resolve().parents[1]
F=lambda w,s: ImageFont.truetype(f"/usr/share/fonts/opentype/inter/Inter-{w}.otf",s)
def wrap(d,t,f,w):
    out=[];cur=""
    for wd in t.split():
        if d.textlength((cur+" "+wd).strip(),font=f)<=w: cur=(cur+" "+wd).strip()
        else: out.append(cur);cur=wd
    return out+[cur]
def card(img,w,r=26):
    im=img.resize((w,int(img.height*w/img.width)),Image.LANCZOS)
    sh=Image.new("RGBA",(im.width+90,im.height+90),(0,0,0,0)); ImageDraw.Draw(sh).rounded_rectangle((45,58,im.width+45,im.height+58),r,fill=(0,0,0,75))
    sh=sh.filter(ImageFilter.GaussianBlur(18)); m=Image.new("L",im.size,0); ImageDraw.Draw(m).rounded_rectangle((0,0,*im.size),r,fill=255)
    return sh,im,m
def put(c,img,w,x,y):
    sh,im,m=card(img,w); c.paste(sh,(x-45,y-45),sh); c.paste(im,(x,y),m); return im.height
def base(W,H,pal):
    c=Image.new("RGB",(W,H),pal["bg"]); d=ImageDraw.Draw(c)
    d.ellipse((W*0.55,-W*0.25,W*1.25,W*0.45),fill=pal["blob"]); d.ellipse((-W*0.3,H-W*0.35,W*0.4,H+W*0.35),fill=pal["blob"]); return c,d
def text(d,t,f,x,y,w,fill,lh=1.22,center=False):
    for l in wrap(d,t,f,w):
        xx=x+(w-d.textlength(l,font=f))/2 if center else x
        d.text((xx,y),l,font=f,fill=fill); y+=int(f.size*lh)
    return y
def rr(d,box,fill,r=24): d.rounded_rectangle(box,r,fill=fill)
def run():
    rows=[]
    for p in P:
        src=Image.open(ROOT/f"assets/p{p['n']}.jpg").convert("RGB"); pal=p["pal"]
        page=src.crop(p["page"]); det=src.crop(p["detail"])
        pd=ROOT/"02_produits_top5"/p["slug"]; pd.mkdir(parents=True,exist_ok=True)
        # --- visuel principal 2000x1500
        W,H=2000,1500; c,d=base(W,H,pal)
        y=text(d,p["titre"].split(",")[0].replace(" à imprimer",""),F("ExtraBold",96),110,170,900,pal["accent"])
        d.rounded_rectangle((110,110,520,160),25,fill=(52,120,200)); d.text((135,118),"PDF À IMPRIMER",font=F("ExtraBold",28),fill="white")
        y+=10
        if p.get("sous"): d.text((110,y),p["sous"],font=F("ExtraBold",44),fill=pal["dark"]); y+=70
        for b in (p["pins"][1].get("bul") or COMMUN)[:4]:
            d.ellipse((115,y+12,145,y+42),fill=pal["accent"]); d.text((165,y),b,font=F("SemiBold",44),fill=pal["dark"]); y+=78
        d.text((110,H-120),f"Téléchargement immédiat · dès {p['prix']}",font=F("ExtraBold",40),fill=pal["accent"])
        h=put(c,page,640 if page.width/page.height>0.7 else 600,1180,110) if False else None
        cw=int(1250*page.width/page.height); put(c,page,cw,W-cw-90,110)
        c.save(pd/"visuel_principal_2000x1500.jpg",quality=92)
        # --- pins 1000x1500
        for k,pin in enumerate(p["pins"],1):
            W,H=1000,1500; c,d=base(W,H,pal)
            if k==1:
                y=text(d,pin["h"],F("ExtraBold",80),70,80,860,pal["accent"],center=True)
                cw=int((1500-y-190)*page.width/page.height); cw=min(cw,700); put(c,page,cw,(W-cw)//2,y+40)
            elif k==2:
                y=text(d,pin["h"],F("ExtraBold",70),70,80,860,pal["accent"],center=True)+30
                rr(d,(70,y,930,y+len(pin["bul"])*92+40),"white")
                yy=y+30
                for b in pin["bul"]:
                    d.ellipse((105,yy+14,135,yy+44),fill=pal["accent"]); d.text((155,yy),b,font=F("SemiBold",44),fill=pal["dark"]); yy+=92
                cw=min(840,int((H-130-yy-90)*det.width/det.height)); put(c,det,cw,(W-cw)//2,yy+50)
            else:
                y=text(d,pin["h"],F("ExtraBold",80),70,80,860,pal["accent"],center=True)+20
                for i,s in enumerate(p["video"]["steps"],1):
                    rr(d,(70,y,930,y+100),"white"); d.ellipse((90,y+17,156,y+83),fill=pal["accent"])
                    d.text((123-d.textlength(str(i),font=F("ExtraBold",40))/2,y+27),str(i),font=F("ExtraBold",40),fill="white")
                    d.text((180,y+28),s,font=F("SemiBold",42),fill=pal["dark"]); y+=120
                cw=min(760,int((H-130-y-90)*det.width/det.height)); put(c,det,cw,(W-cw)//2,y+50)
            d.rectangle((0,H-110,W,H),fill=pal["accent"])
            t="Feuille Volante Cie · PDF à imprimer · dès "+p["prix"]; d.text(((W-d.textlength(t,font=F("ExtraBold",34)))/2,H-73),t,font=F("ExtraBold",34),fill="white")
            fn=f"{p['slug']}_pin{k}.png"; c.save(ROOT/"03_pinterest"/fn)
            rows.append([fn,pin["t"],pin["d"],p["link"] if "link" in p else "",pin["b"],pin["alt"]])
    return rows
if __name__=="__main__":
    import json; links={i["n"]:i["link"] for i in json.load(open(ROOT/"01_analyse/produits.json"))}
    for p in P: p["link"]=links[p["n"]]
    rows=run()
    with open(ROOT/"03_pinterest/pins.csv","w",newline="",encoding="utf-8") as f:
        w=csv.writer(f); w.writerow(["fichier","titre","description","lien","tableau_suggere","texte_alternatif"]); w.writerows(rows)
    print(len(rows),"pins")
