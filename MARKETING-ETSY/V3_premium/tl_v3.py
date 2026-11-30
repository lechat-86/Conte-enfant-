import json, pathlib, math
HERE=pathlib.Path(__file__).resolve().parent
def load(ver):
    TL=json.load(open(HERE/f"timeline_{ver}.json")); S={s["id"]:s for s in TL["segments"]}; return TL,S
def events(ver):
    TL,S=load(ver); c=S["coche"]; n=6; step=(c["dur"]-.5)/n
    ticks=[c["start"]+.25+i*step for i in range(n)]
    return dict(ticks=ticks,whoosh_in=S["prod"]["start"]-.15,whoosh_close=c["start"]-.35,whoosh_back=S["ben"]["start"]-.25,whoosh_cta=S["cta"]["start"]-.35,ding=S["cta"]["start"]+TL_chunk(S["cta"],2),total=TL["total"])
def TL_chunk(seg,i): return seg["chunks"][i]["start"]-seg["start"]
# caméra : (cx, cy, z)
WIDE=(0,170,.80); MED=(0,260,1.10); CLOSE_Z=1.52
def cam_keys(ver,close_c):
    TL,S=load(ver)
    k=[(0,(0,170,.66)),(S["prod"]["start"]-.25,(0,175,.70)),(S["prod"]["start"]+.75,(0,262,1.05)),
       (S["coche"]["start"]-.4,(0,270,1.17)),(S["coche"]["start"]+.5,(close_c[0],close_c[1],CLOSE_Z)),
       (S["coche"]["start"]+S["coche"]["dur"]+.2,(close_c[0],close_c[1],CLOSE_Z+.03)),
       (S["ben"]["start"]+.5,(0,250,1.0)),(S["cta"]["start"]-.3,(0,250,.98)),(S["cta"]["start"]+.75,(0,330,.70)),(TL["total"],(0,335,.72))]
    return k
