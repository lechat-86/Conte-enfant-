"""Génère la voix off segmentée (Piper, gratuit, local) + timeline.json. Usage: python3 voix.py <dossier_modele>"""
import sys, wave, json, subprocess, pathlib
from piper import PiperVoice, SynthesisConfig
HERE=pathlib.Path(__file__).resolve().parent; v=PiperVoice.load(sys.argv[1]+"/fr_FR-siwis-medium.onnx")
SEG=[  # id, texte voix, légende (None = pas de légende), vitesse (length_scale), pause après
 ("hook","Sept heures quarante-deux. Mets tes chaussures ! Pour la quatrième fois.","7h42. « Mets tes chaussures ! »\nPour la 4e fois.",1.0,0.3),
 ("pb","Chaque matin, la même chanson.","Chaque matin,\nla même chanson.",1.0,0.4),
 ("idea","Et si tout était écrit, là, sur le frigo ?",None,1.0,0.4),
 ("prod","Voici la routine foot : six étapes le matin, six le soir.","La routine foot :\n6 étapes le matin, 6 le soir",1.0,0.35),
 ("t1","Il se lève.","Il se lève.",0.95,0.08),
 ("t2","Il s'habille.","Il s'habille.",0.95,0.08),
 ("t3","Il déjeune.","Il déjeune.",0.95,0.08),
 ("t4","Il se brosse les dents.","Il se brosse les dents.",0.95,0.08),
 ("t5","Il se coiffe.","Il se coiffe.",0.95,0.08),
 ("t6","Il prépare son cartable.","Il prépare son cartable.",0.95,0.3),
 ("self","Et c'est lui qui coche.","Et c'est lui qui coche.",1.0,0.5),
 ("ben","Moins de rappels pour vous. Un peu plus d'autonomie pour lui.",None,1.0,0.45),
 ("cta","Le tableau de routine foot, PDF à imprimer, dès trois euros vingt. Sur Etsy, chez Feuille Volante Cie.",None,1.0,0.0)]
t=0.25; out=[]
for sid,txt,cap,ls,gap in SEG:
    p=HERE/f"audio/{sid}.wav"
    with wave.open(str(p),"wb") as wf: v.synthesize_wav(txt,wf,syn_config=SynthesisConfig(length_scale=ls))
    subprocess.run(["ffmpeg","-y","-loglevel","error","-i",str(p),"-ar","44100","-ac","1",str(HERE/f"audio/{sid}_44k.wav")],check=True)
    with wave.open(str(p)) as r: d=r.getnframes()/r.getframerate()
    out.append(dict(id=sid,text=txt,caption=cap,start=round(t,3),dur=round(d,3))); t+=d+gap
json.dump(dict(segments=out,total=round(t+0.9,2)),open(HERE/"timeline.json","w"),ensure_ascii=False,indent=1)
for s in out: print(s["id"],s["start"],s["dur"])
print("fin voix",round(t,2))
