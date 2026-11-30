"""Mixage V3 : voix (Piper) traitée + musique originale synthétisée (sans droits) + effets (encre, whoosh, ding). Usage: python3 audio_v3.py A|B"""
import sys, wave, subprocess, numpy as np, pathlib
from scipy import signal
sys.path.insert(0,str(pathlib.Path(__file__).parent)); import tl_v3
HERE=pathlib.Path(__file__).resolve().parent; SR=44100; VER=sys.argv[1]; TL,S=tl_v3.load(VER); EV=tl_v3.events(VER); TOTAL=TL["total"]; N=int(TOTAL*SR); rng=np.random.default_rng(5)
def rd(p):
    with wave.open(str(p)) as w: return np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(np.float32)/32768
def add(buf,x,t,g=1.0):
    i=int(t*SR); j=min(N,i+len(x))
    if 0<=i<N: buf[i:j]+=x[:j-i]*g
tt=lambda d: np.arange(int(d*SR))/SR
env=lambda n,a,d: np.minimum(1,np.arange(n)/(a*SR+1))*np.exp(-np.arange(n)/(d*SR))
def scritch(d=.16):
    n=int(d*SR); x=rng.standard_normal(n); b,a=signal.butter(2,[1800/(SR/2),7000/(SR/2)],"band"); y=signal.lfilter(b,a,x)
    e=np.sin(np.linspace(0,np.pi,n))**1.2*(1+.5*np.sin(np.linspace(0,18,n))); return y*e*.30
def tap(): x=tt(.12); return np.sin(2*np.pi*(260+60*np.exp(-x*40))*x)*env(len(x),.001,.025)*.55
def whoosh(d=.65,g=.22):
    n=int(d*SR); x=rng.standard_normal(n); b,a=signal.butter(2,[400/(SR/2),4200/(SR/2)],"band"); y=signal.lfilter(b,a,x); return y*np.sin(np.linspace(0,np.pi,n))**2*g
def ding(): x=tt(1.4); return (np.sin(2*np.pi*1318*x)+.35*np.sin(2*np.pi*2637*x)+.15*np.sin(2*np.pi*1975*x))*env(len(x),.003,.35)*.32
sfx=np.zeros(N,np.float32)
for t in EV["ticks"]: add(sfx,scritch(),t-.02,1.0); add(sfx,tap(),t+.17,.8)
for k in ("whoosh_in","whoosh_close","whoosh_back","whoosh_cta"): add(sfx,whoosh(),EV[k],1.0)
add(sfx,ding(),EV["ding"],1.0)
# musique : accords doux, 92 bpm
bpm=92; beat=60/bpm; mus=np.zeros(N,np.float32); mid=lambda m:440*2**((m-69)/12)
def pluck(f,d=.9,g=.2): x=tt(d); return (np.sin(2*np.pi*f*x)+.4*np.sin(2*np.pi*2*f*x)*np.exp(-x*5)+.15*np.sin(2*np.pi*3*f*x)*np.exp(-x*9))*env(len(x),.004,.35)*g
def pad(fs,d,g=.07):
    x=tt(d); y=sum(np.sin(2*np.pi*f*x+i)*1.0 for i,f in enumerate(fs))/len(fs); return y*np.minimum(1,x/.4)*np.minimum(1,(d-x)/.5)*g
def shk(g=.05): n=int(.05*SR); x=rng.standard_normal(n); b,a=signal.butter(2,7000/(SR/2),"high"); return signal.lfilter(b,a,x)*env(n,.001,.015)*g
prog=[(48,[60,64,67,71]),(55,[59,62,67,71]),(57,[60,64,69,72]),(53,[60,65,69,72])]
t=.0;bar=0
while t<TOTAL-.5:
    root,ch=prog[bar%4]; add(mus,pad([mid(m) for m in ch[:3]],4*beat+.3),t)
    add(mus,pluck(mid(root),1.2,.28),t)
    for k in range(8):
        add(mus,pluck(mid(ch[[0,2,1,3,2,1,3,2][k]]+12),.7,.15),t+k*beat/2)
        add(mus,shk(.05 if k%2 else .03),t+k*beat/2+beat/4)
    t+=4*beat; bar+=1
mus*=np.minimum(1,np.arange(N)/(SR*.4)); mus[-int(1.3*SR):]*=np.linspace(1,0,int(1.3*SR))
# voix traitée
voice=np.zeros(N,np.float32)
for sg in TL["segments"]: add(voice,rd(HERE/f"audio/{VER}/{sg['id']}_44k.wav"),sg["start"])
def wav(p,x):
    with wave.open(str(p),"wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x,-1,1)*32767).astype(np.int16).tobytes())
wav(HERE/f"audio/{VER}_voice_raw.wav",voice*.9)
subprocess.run(["ffmpeg","-y","-loglevel","error","-i",str(HERE/f"audio/{VER}_voice_raw.wav"),"-af","highpass=f=85,equalizer=f=3200:t=q:w=1.1:g=2.5,acompressor=threshold=0.08:ratio=3:attack=5:release=90:makeup=2,aecho=0.8:0.88:35:0.12","-ar","44100","-ac","1",str(HERE/f"audio/{VER}_voice.wav")],check=True)
voice=rd(HERE/f"audio/{VER}_voice.wav"); voice=np.pad(voice,(0,max(0,N-len(voice))))[:N]
e=np.convolve(np.abs(voice),np.ones(int(.12*SR))/int(.12*SR),"same"); duck=1-.6*np.clip(e/.03,0,1); duck=np.convolve(duck,np.ones(int(.25*SR))/int(.25*SR),"same")
mix=voice*1.0+mus*.55*duck+sfx*.85; mix=np.tanh(mix*1.05); mix=mix/np.abs(mix).max()*.89
wav(HERE/f"audio/{VER}_mix.wav",mix); print("audio ok",VER,TOTAL)
