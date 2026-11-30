"""Voix off ElevenLabs (clé injectée par le proxy de l'environnement, jamais lue ici). Usage: python3 voix_eleven.py A|B"""
import sys, json, base64, subprocess, pathlib, urllib.request
HERE=pathlib.Path(__file__).resolve().parent; VOICE="sANWqF1bCMzR6eyZbCGw"  # Marie (fr)
SCRIPT={
"A":[("hook","Marre de répéter dix fois les mêmes choses chaque matin ?"),
     ("prod","Voici le tableau de routine : six étapes le matin, six le soir."),
     ("coche","Votre enfant coche lui-même chaque mission réussie."),
     ("ben","Moins de rappels pour vous, un peu plus d'autonomie pour lui."),
     ("cta","À télécharger et à imprimer chez soi. Disponible sur Etsy à trois euros vingt.")],
"B":[("hook","Et si votre enfant savait quoi faire, sans que vous ayez à le répéter ?"),
     ("prod","Une feuille sur le frigo : six étapes le matin, six le soir."),
     ("coche","Il coche lui-même chaque mission réussie."),
     ("ben","Moins de rappels pour vous, un peu plus d'autonomie pour lui."),
     ("cta","À télécharger et à imprimer chez soi. Disponible sur Etsy à trois euros vingt.")]}
v=sys.argv[1]; out=HERE/f"audio/{v}"; out.mkdir(parents=True,exist_ok=True)
for sid,txt in SCRIPT[v]:
    body=json.dumps({"text":txt,"model_id":"eleven_multilingual_v2","language_code":"fr","voice_settings":{"stability":.42,"similarity_boost":.78,"style":.4,"use_speaker_boost":True,"speed":1.06}}).encode()
    req=urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps?output_format=mp3_44100_128",data=body,headers={"Content-Type":"application/json"})
    try: r=json.load(urllib.request.urlopen(req,timeout=120))
    except Exception as e: print("ERREUR",sid,e, getattr(e,'read',lambda:b'')()[:300]); sys.exit(1)
    (out/f"{sid}.mp3").write_bytes(base64.b64decode(r["audio_base64"])); json.dump(r["alignment"],open(out/f"{sid}.align.json","w"))
    subprocess.run(["ffmpeg","-y","-loglevel","error","-i",str(out/f"{sid}.mp3"),"-ar","44100","-ac","1",str(out/f"{sid}.wav")],check=True)
    d=float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",str(out/f"{sid}.wav")]))
    print(sid,round(d,2),"s")
