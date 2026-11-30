import sys, json, pathlib, subprocess, shutil
sys.path.insert(0,str(pathlib.Path(__file__).parent)); from donnees import P
ROOT=pathlib.Path(__file__).resolve().parents[1]; STUDIO=ROOT.parent/"studio"; MODEL=sys.argv[1]
MUSIC=STUDIO/"produits/tableau-missions-fratrie/musique/pad_original.wav"
for p in P:
    w=ROOT/"_generateur/work"/p["slug"]
    for d in ["scenes","voix","sous_titres","montage","photos_reference"]: (w/d).mkdir(parents=True,exist_ok=True)
    shutil.copy(ROOT/f"assets/p{p['n']}.jpg",w/"photos_reference/vignette_originale.jpg")
    v=p["video"]; pal=p["pal"]
    cfg=dict(src="vignette_originale.jpg",page=p["page"],title=[1440,215,2400,1000],top=p["page"],detail=p["detail"],
      bg=pal["bg"],accent=pal["accent"],blob=pal["blob"],steps=v["steps"],cta=v["cta"],
      scenes=[[v["hook"][0],v["hook"][1],"hook"],[v["pb"][0],v["pb"][1],"pb"],[v["page"][0],v["page"][1],"page"],
              [v["detail"][0],v["detail"][1],"detail"],["En 4 étapes, c'est prêt",v["stepsv"],"steps"],["x",v["ctav"],"cta"]])
    json.dump(cfg,open(w/"config_B.json","w"),ensure_ascii=False)
    subprocess.run(["python3",str(STUDIO/"tools/build_ad.py"),str(w),"B",MODEL],check=True)
    out=ROOT/"04_videos"/p["slug"]; out.mkdir(parents=True,exist_ok=True)
    clips=(w/"montage/clips_B.txt").read_text().split()
    subprocess.run(["python3",str(STUDIO/"tools/assemble.py"),"--out",str(out/f"{p['slug']}_video_1080x1920.mp4"),"--voice",str(w/"voix/B_voix.wav"),"--music",str(MUSIC),*clips],check=True)
    shutil.copy(w/"sous_titres/B.srt",out/f"{p['slug']}.srt")
    shutil.copy(w/"scenes/B_s0.png",out/f"{p['slug']}_miniature.png")
