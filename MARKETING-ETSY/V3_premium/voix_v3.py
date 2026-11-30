"""Voix off V3 (Piper, gratuit — le quota ElevenLabs du compte est épuisé) + timelines A/B. Usage: python3 voix_v3.py <dossier_modele_piper>"""
import sys, wave, json, subprocess, pathlib
from piper import PiperVoice, SynthesisConfig
HERE=pathlib.Path(__file__).resolve().parent; v=PiperVoice.load(sys.argv[1]+"/fr_FR-siwis-medium.onnx")
CTA="À télécharger et à imprimer chez soi. Disponible sur Etsy à trois euros vingt."
VER={
"A":[("hook","Marre de répéter dix fois les mêmes choses chaque matin ?",["Marre de répéter","10 fois","les mêmes choses","chaque matin ?"],["10 fois"]),
     ("prod","Voici le tableau de routine : six étapes le matin, six le soir.",["Le tableau de routine","6 étapes le matin","6 le soir"],["6 étapes","6 le soir"]),
     ("coche","Votre enfant coche lui-même chaque mission réussie.",["Votre enfant","coche lui-même","chaque mission réussie"],["coche lui-même"]),
     ("ben","Moins de rappels pour vous, un peu plus d'autonomie pour lui.",["Moins de rappels","pour vous","un peu plus d'autonomie","pour lui"],["Moins de rappels","autonomie"]),
     ("cta",CTA,["À télécharger et à imprimer chez soi","Disponible sur Etsy","à 3,20 €"],["3,20 €"])],
"B":[("hook","Et si votre enfant savait quoi faire, sans que vous ayez à le répéter ?",["Et si votre enfant","savait quoi faire,","sans que vous","ayez à le répéter ?"],["savait quoi faire,"]),
     ("prod","Une feuille sur le frigo : six étapes le matin, six le soir.",["Une feuille sur le frigo","6 étapes le matin","6 le soir"],["6 étapes","6 le soir"]),
     ("coche","Il coche lui-même chaque mission réussie.",["Il coche lui-même","chaque mission réussie"],["coche lui-même"]),
     ("ben","Moins de rappels pour vous, un peu plus d'autonomie pour lui.",["Moins de rappels","pour vous","un peu plus d'autonomie","pour lui"],["Moins de rappels","autonomie"]),
     ("cta",CTA,["À télécharger et à imprimer chez soi","Disponible sur Etsy","à 3,20 €"],["3,20 €"])]}
GAP={"hook":.22,"prod":.2,"coche":.2,"ben":.25,"cta":0}
for ver,segs in VER.items():
    out=HERE/f"audio/{ver}"; out.mkdir(parents=True,exist_ok=True); t=0.1; tl=[]
    for sid,txt,chunks,hl in segs:
        p=out/f"{sid}.wav"
        with wave.open(str(p),"wb") as wf: v.synthesize_wav(txt,wf,syn_config=SynthesisConfig(length_scale=.98))
        subprocess.run(["ffmpeg","-y","-loglevel","error","-i",str(p),"-af","silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,aresample=44100","-ac","1",str(out/f"{sid}_44k.wav")],check=True)
        with wave.open(str(out/f"{sid}_44k.wav")) as r: d=r.getnframes()/r.getframerate()
        L=[len(c) for c in chunks]; tot=sum(L); a=t; cs=[]
        for c,l in zip(chunks,L): cs.append(dict(text=c,start=round(a,3),end=round(a+d*l/tot,3))); a+=d*l/tot
        tl.append(dict(id=sid,text=txt,start=round(t,3),dur=round(d,3),chunks=cs,hl=hl)); t+=d+GAP[sid]
    json.dump(dict(segments=tl,total=round(t+1.0,2)),open(HERE/f"timeline_{ver}.json","w"),ensure_ascii=False,indent=1)
    print(ver,[ (s["id"],s["start"],s["dur"]) for s in tl],"total",round(t+1.0,2))
