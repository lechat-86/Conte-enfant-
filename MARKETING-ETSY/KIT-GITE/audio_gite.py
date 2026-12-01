"""Musique originale synthétisée localement (aucun échantillon, aucun droit tiers) pour les vidéos A et B. Usage: python3 audio_gite.py A|B"""
import sys, wave, numpy as np
from scipy import signal
VER=sys.argv[1]; T={"A":17.0,"B":14.2}[VER]; SR=44100; N=int(T*SR); rng=np.random.default_rng({"A":2,"B":9}[VER]); bpm={"A":84,"B":96}[VER]; beat=60/bpm
tt=lambda d: np.arange(int(d*SR))/SR; env=lambda n,a,d: np.minimum(1,np.arange(n)/(a*SR+1))*np.exp(-np.arange(n)/(d*SR))
mid=lambda m:440*2**((m-69)/12); mus=np.zeros(N,np.float32)
def add(x,t,g=1.0):
    i=int(t*SR); j=min(N,i+len(x))
    if 0<=i<N: mus[i:j]+=x[:j-i]*g
def mar(f,d=.8): x=tt(d); return (np.sin(2*np.pi*f*x)+.45*np.sin(2*np.pi*4*f*x)*np.exp(-x*14)+.2*np.sin(2*np.pi*2*f*x))*env(len(x),.003,.22)
def pad(fs,d): x=tt(d); y=sum(np.sin(2*np.pi*f*x+i*1.3) for i,f in enumerate(fs))/len(fs); return y*np.minimum(1,x/.5)*np.minimum(1,(d-x)/.6)
def shk(): n=int(.04*SR); x=rng.standard_normal(n); b,a=signal.butter(2,6500/(SR/2),"high"); return signal.lfilter(b,a,x)*env(n,.001,.012)
prog=[(48,[60,64,67,71]),(45,[57,60,64,67]),(41,[57,60,65,69]),(43,[59,62,67,69])]
t=0;bar=0
while t<T:
    root,ch=prog[bar%4]; add(pad([mid(m) for m in ch[:3]],4*beat+.4),t,.06); add(mar(mid(root),1.4),t,.20)
    for k in range(8):
        add(mar(mid(ch[[0,2,1,3,2,3,1,2][k]]+12),.7),t+k*beat/2,.10)
        if k%2: add(shk(),t+k*beat/2+beat/4,.035)
    t+=4*beat; bar+=1
mus*=np.minimum(1,np.arange(N)/(SR*.5)); mus[-int(1.2*SR):]*=np.linspace(1,0,int(1.2*SR)); mus/=np.abs(mus).max(); mus*=.8
with wave.open(f"out/{VER}_musique.wav","wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mus*32767).astype(np.int16).tobytes())
print("musique ok",VER)
