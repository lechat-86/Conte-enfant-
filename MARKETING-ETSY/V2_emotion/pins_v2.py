import sys, pathlib, json, math, csv
sys.path.insert(0,str(pathlib.Path(__file__).parents[1]/"_generateur"))
from donnees import P
from visuels import F, wrap, put, base, text, rr, card
from PIL import Image, ImageDraw
ROOT=pathlib.Path(__file__).resolve().parents[1]; OUT=ROOT/"V2_emotion"
links={i["n"]:i["link"] for i in json.load(open(ROOT/"01_analyse/produits.json"))}
BEN={ # slug: (titre émotion, sous-titre, titre pin, description)
"routine-foot":("Des matins où l'on répète un peu moins","Une routine matin et soir que votre enfant coche lui-même","Routine matin et soir à imprimer : aider votre enfant à gagner en autonomie (thème foot)","Pour les parents qui répètent les mêmes consignes chaque matin : un tableau de routine foot, 6 étapes le matin, 6 le soir, que l'enfant coche lui-même. PDF A4 à imprimer, couleur ou économie d'encre, dès 3,20 € sur Etsy. Pour 6-10 ans."),
"tableau-missions-fratrie":("Chacun ses missions, tout le monde s'y retrouve","Un seul tableau pour 1 à 3 enfants","Tableau de tâches pour frères et sœurs : une feuille, chacun ses missions (PDF à imprimer)","Un seul tableau à imprimer pour la fratrie : chaque enfant écrit son prénom et ses 4 missions, puis les coche chaque jour. Pour éviter les « c'est pas juste ! ». PDF A4, dès 2,90 € sur Etsy. 6-10 ans."),
"recompenses-foot":("Célébrer chaque petite victoire","30 cases à colorier, 3 récompenses à choisir ensemble","Tableau de récompenses enfant thème foot : encourager au quotidien (PDF à imprimer)","Votre enfant colorie une case à chaque mission réussie et débloque une récompense toutes les 10 cases. Thème foot, 30 cases, 3 paliers. PDF A4 à imprimer, dès 2,90 € sur Etsy. 6-10 ans."),
"tables-multiplication":("Les tables de multiplication, étoile après étoile","Un suivi motivant + la table de Pythagore à compléter","Tables de multiplication : un suivi en étoiles pour rester motivé (PDF à imprimer)","Votre enfant colorie une étoile à chaque étape (avec aide, seul, dans le désordre) pour chaque table de 1 à 10, et complète la table de Pythagore. PDF A4 à imprimer, dès 3,50 € sur Etsy. 6-10 ans."),
"planning-vacances":("« Je m'ennuie ! » Vous avez 16 idées à portée de main","Activités sans écran à cocher + programme de la journée","Planning de vacances enfant : 16 idées d'activités sans écran à imprimer","Pour les jours de vacances à la maison : 16 idées d'activités simples sans écran à cocher et un programme de la journée (matin, après-midi, soir) à remplir avec votre enfant. PDF A4, dès 2,90 € sur Etsy. 6-10 ans.")}
def snow(d,W,H,n=34):
    import random; r=random.Random(3)
    for _ in range(n):
        x,y,s=r.randint(0,W),r.randint(0,H),r.randint(5,14); d.ellipse((x-s,y-s,x+s,y+s),fill=(255,255,255,210))
def pin(p,head,sub,fn,noel=False,tag=None,use_detail=False,badge=None):
    src=Image.open(ROOT/f"assets/p{p['n']}.jpg").convert("RGB"); pal=dict(p["pal"])
    if noel: pal=dict(bg=(24,62,48),accent=(235,60,50),blob=(33,82,62),dark=(255,255,255))
    W,H=1000,1500; c,d=base(W,H,pal); 
    if noel: d=ImageDraw.Draw(c,"RGBA"); snow(d,W,H)
    hc=(255,255,255) if noel else pal["accent"]
    y=text(d,head,F("ExtraBold",74),70,90,860,hc,center=True)+14
    y=text(d,sub,F("SemiBold",40),90,y,820,(235,245,238) if noel else pal["dark"],lh=1.25,center=True)+30
    img=src.crop(p["detail"] if use_detail else p["page"])
    avail=H-150-y-70; cw=int(avail*img.width/img.height); cw=min(cw,820 if use_detail else 700)
    put(c,img,cw,(W-cw)//2,y+20)
    d=ImageDraw.Draw(c); 
    if badge: 
        d.ellipse((730,y-10,930,y+190),fill=pal["accent"]); 
        for i,l in enumerate(badge.split("\n")): d.text((830-d.textlength(l,font=F("ExtraBold",40))/2,y+45+i*50),l,font=F("ExtraBold",40),fill="white")
    d.rectangle((0,H-110,W,H),fill=pal["accent"]); t=tag or "Feuille Volante Cie · à imprimer · dès "+p["prix"]
    d.text(((W-d.textlength(t,font=F("ExtraBold",33)))/2,H-72),t,font=F("ExtraBold",33),fill="white")
    c.save(fn)
rows=[]
for p in P:
    h,s,t,dsc=BEN[p["slug"]]; fn=OUT/"pinterest_benefices"/f"{p['slug']}_benefice.png"; pin(p,h,s,fn)
    rows.append([fn.name,t,dsc,links[p["n"]],p["pins"][0]["b"],p["pins"][0]["alt"]])
with open(OUT/"pinterest_benefices/pins_benefices.csv","w",newline="",encoding="utf-8") as f:
    w=csv.writer(f); w.writerow(["fichier","titre","description","lien","tableau_suggere","texte_alternatif"]); w.writerows(rows)
# campagne Noël (planning vacances)
pv=[p for p in P if p["slug"]=="planning-vacances"][0]
NOEL=[("Vacances de Noël en approche : prêts pour les jours à la maison ?","16 idées d'activités sans écran + un programme du jour à remplir ensemble","noel_1_pret",False,"Planning de vacances de Noël à imprimer : 16 idées d'activités sans écran","Les vacances de Noël approchent ? Un planning à imprimer avec 16 idées d'activités simples sans écran à cocher et un programme de la journée (matin, après-midi, soir) à remplir avec votre enfant. PDF A4, dès 2,90 € sur Etsy. 6-10 ans."),
 ("« Je m'ennuie ! » pendant les vacances ?","Cochez une idée, remplissez la journée : c'est prêt","noel_2_ennui",True,"Idées d'activités pour les vacances de Noël : liste à cocher pour enfants","Une liste de 16 idées d'activités sans écran (cabane, dessin, gâteau, chasse au trésor, puzzle, pâte à sel, lecture…) à cocher, pour occuper les jours de vacances à la maison. PDF A4 à imprimer, dès 2,90 € sur Etsy."),
 ("Une idée de cadeau utile pour un enfant de 6 à 10 ans ?","Un planning de vacances à imprimer, à remplir avec lui","noel_3_cadeau",False,"Idée cadeau enfant 6-10 ans : planning de vacances à imprimer","Une petite idée à glisser sous le sapin ou à offrir en version imprimée : un planning de vacances avec 16 idées d'activités sans écran et un programme du jour à remplir. PDF A4 à imprimer, dès 2,90 € sur Etsy. À imprimer vous-même (aucun envoi physique).")]
nr=[]
for h,s,fn,det,t,dsc in NOEL:
    pin(pv,h,s,OUT/"campagne_noel"/f"{fn}.png",noel=True,use_detail=det,tag="Planning de vacances · dès 2,90 € · Feuille Volante Cie",badge="PDF\nà imprimer" if fn=="noel_1_pret" else None); nr.append([fn+".png",t,dsc,links[pv["n"]],"activités enfants",s])
with open(OUT/"campagne_noel/pins_noel.csv","w",newline="",encoding="utf-8") as f:
    w=csv.writer(f); w.writerow(["fichier","titre","description","lien","tableau_suggere","texte_alternatif"]); w.writerows(nr)
print("ok")
