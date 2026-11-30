"""Mixe voix + musique originale synthétisée + effets sonores (tout généré localement, sans droits). Écrit audio/mix.wav et events.json."""
import json, wave, numpy as np, pathlib, subprocess
from scipy import signal
HERE=pathlib.Path(__file__).resolve().parent; SR=44100
TL=json.load(open(HERE/"timeline.json")); S={s["id"]:s for s in TL["segments"]}; TOTAL=TL["total"]
N=int(TOTAL*SR); rng=np.random.default_rng(7)
def rd(p):
    with wave.open(str(p)) as w: return np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(np.float32)/32768
def add(buf,x,t,g=1.0):
    i=int(t*SR); j=min(N,i+len(x)); 
    if i<N: buf[i:j]+=x[:j-i]*g
env=lambda n,a,d: np.minimum(1,np.arange(n)/(a*SR+1))*np.exp(-np.arange(n)/(d*SR))
tt=lambda d: np.arange(int(d*SR))/SR
def ping(f=880,d=.35): x=tt(d); return (np.sin(2*np.pi*f*x)+.5*np.sin(2*np.pi*f*1.5*x))*env(len(x),.003,.09)*.5
def pop(): x=tt(.18); f=500*np.exp(-x*14)+120; return np.sin(2*np.pi*np.cumsum(f)/SR)*env(len(x),.002,.05)*.8
def tick(): x=tt(.25); a=np.sin(2*np.pi*1300*x)*env(len(x),.001,.04)*.45+np.sin(2*np.pi*(700+900*np.minimum(x*8,1))*x)*env(len(x),.002,.07)*.3; return a
def whoosh(d=.7):
    n=int(d*SR); x=rng.standard_normal(n); b,a=signal.butter(2,[500/(SR/2),5000/(SR/2)],"band"); y=signal.lfilter(b,a,x)
    e=np.sin(np.linspace(0,np.pi,n))**2; return y*e*.35
def thud(): x=tt(.4); return np.sin(2*np.pi*70*x)*env(len(x),.002,.1)*.9+np.sin(2*np.pi*140*x)*env(len(x),.002,.05)*.3
def ding(): x=tt(1.0); return (np.sin(2*np.pi*1046*x)+.4*np.sin(2*np.pi*2093*x)+.2*np.sin(2*np.pi*1568*x))*env(len(x),.002,.3)*.45
# --- événements visuels/sonores (repris par le moteur vidéo)
ev=dict(pings=[S["hook"]["start"]-.15,S["hook"]["start"]+1.25,S["hook"]["start"]+2.4,S["hook"]["start"]+3.2],
        whoosh_AB=S["idea"]["start"]-0.45, thud=S["idea"]["start"]+0.85,
        ticks=[S[f"t{i}"]["start"]+0.35 for i in range(1,7)], evening=[S["ben"]["start"]+0.2+0.28*i for i in range(6)],
        whoosh_zoom=S["prod"]["start"]+0.1, whoosh_cta=S["cta"]["start"]-0.25, ding=S["cta"]["start"]+0.15)
json.dump(ev,open(HERE/"events.json","w"),indent=1)
sfx=np.zeros(N,np.float32)
for t in ev["pings"]: add(sfx,ping(880 if t<ev["pings"][3] else 660),t,.6)
add(sfx,whoosh(.8),ev["whoosh_AB"],.7); add(sfx,thud(),ev["thud"],.8); add(sfx,whoosh(.6),ev["whoosh_zoom"],.45)
for t in ev["ticks"]+ev["evening"]: add(sfx,tick(),t,.7)
add(sfx,pop(),ev["ticks"][-1]+.1,.5); add(sfx,whoosh(.6),ev["whoosh_cta"],.5); add(sfx,ding(),ev["ding"],.6)
# --- musique : tendue (0 → idea), puis groove lumineux
mus=np.zeros(N,np.float32); bpm=104; beat=60/bpm; tB=S["idea"]["start"]-.3
def pluck(f,d=.5,g=.3): x=tt(d); return (np.sin(2*np.pi*f*x)+.35*np.sin(2*np.pi*2*f*x)+.12*np.sin(2*np.pi*3*f*x))*env(len(x),.004,.16)*g
def bass(f,d=.5,g=.5): x=tt(d); return np.sin(2*np.pi*f*x)*env(len(x),.01,.3)*g
def shk(g=.08): n=int(.07*SR); x=rng.standard_normal(n); b,a=signal.butter(2,6000/(SR/2),"high"); return signal.lfilter(b,a,x)*env(n,.001,.02)*g
mid=lambda m: 440*2**((m-69)/12)
# tendue : pouls grave + tic-tac
t=0
while t<tB:
    add(mus,bass(mid(45),.9,.35),t); add(mus,shk(.12),t+beat/2); add(mus,shk(.07),t+beat*.75); t+=beat*2 if False else beat
# groove lumineux : C–Am–F–G
prog=[(48,[60,64,67]),(45,[57,60,64]),(41,[57,60,65]),(43,[59,62,67])]
t=tB; bar=0
while t<TOTAL-1.0:
    root,ch=prog[bar%4]
    for k in range(4):
        add(mus,bass(mid(root),beat*.9,.45),t+k*beat)
        for j,m in enumerate([ch[0],ch[2],ch[1],ch[2]]): add(mus,pluck(mid(m+12),.4,.22),t+k*beat+j*beat/4)
        add(mus,shk(.1),t+k*beat+beat/2)
    t+=4*beat; bar+=1
mus*= np.minimum(1,np.arange(N)/(SR*.5)); mus[-int(1.2*SR):]*=np.linspace(1,0,int(1.2*SR))
# --- voix + ducking
voice=np.zeros(N,np.float32)
for s in TL["segments"]: add(voice,rd(HERE/f"audio/{s['id']}_44k.wav"),s["start"],1.0)
e=np.convolve(np.abs(voice),np.ones(int(.12*SR))/int(.12*SR),"same"); duck=1-.7*np.clip(e/.03,0,1); duck=np.convolve(duck,np.ones(int(.2*SR))/int(.2*SR),"same")
mix=voice*1.0+mus*.5*duck+sfx*.8
mix=np.tanh(mix*1.1)/1.0
pk=np.abs(mix).max(); mix=mix/pk*.89
with wave.open(str(HERE/"audio/mix.wav"),"wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype(np.int16).tobytes())
print("audio ok",TOTAL)
