import numpy as np
from scipy import signal
from scipy.io import wavfile
SR=44100; DUR=14.7
N=int(SR*DUR)
rng=np.random.default_rng(7)
dry=np.zeros((2,N)); send=np.zeros((2,N))   # dry bus, reverb send bus
def hz(m): return 440.0*2**((m-69)/12)
def add(bus,sig,t0,pan=0.0,gain=1.0):
    i=int(t0*SR); n=min(len(sig),N-i)
    if n<=0: return
    l=np.cos((pan+1)*np.pi/4); r=np.sin((pan+1)*np.pi/4)
    bus[0,i:i+n]+=sig[:n]*gain*l*1.414; bus[1,i:i+n]+=sig[:n]*gain*r*1.414
def tt(d): return np.arange(int(d*SR))/SR
def wob(t,ph=0.0): return 1+0.0012*np.sin(2*np.pi*0.55*t+ph)       # tiny tape pitch drift
def bell(f,d=3.0,tau=1.6,idx=2.0,ph=0.0):
    t=tt(d); fw=f*wob(t,ph)
    mod=idx*np.exp(-t/0.30)*np.sin(2*np.pi*fw*3.5*t)
    s=np.sin(2*np.pi*fw*t+mod)+0.22*np.sin(2*np.pi*fw*2*t)*np.exp(-t/0.5)
    e=np.exp(-t/tau)*np.minimum(1,t/0.004)
    return s*e
def musicbox(f,d=2.4,tau=0.85,ph=0.0):
    t=tt(d); fw=f*wob(t,ph)
    s=np.sin(2*np.pi*fw*t)+0.33*np.sin(2*np.pi*fw*2.0*t)*np.exp(-t/0.4)+0.16*np.sin(2*np.pi*fw*4.03*t)*np.exp(-t/0.18)+0.07*np.sin(2*np.pi*fw*6.1*t)*np.exp(-t/0.10)
    click=np.zeros_like(t); k=int(0.004*SR); click[:k]=rng.standard_normal(k)*np.linspace(1,0,k)*0.08
    return (s*np.exp(-t/tau)+click)*np.minimum(1,t/0.002)
def rhodes(f,d=3.0,tau=1.5,ph=0.0):
    t=tt(d); fw=f*wob(t,ph)
    s=np.sin(2*np.pi*fw*t+1.1*np.exp(-t/0.22)*np.sin(2*np.pi*fw*t))
    s=s*np.exp(-t/tau)+0.25*np.sin(2*np.pi*fw*t)*np.exp(-t/(tau*1.8))
    trem=1+0.12*np.sin(2*np.pi*4.2*t)*np.minimum(1,t/1.0)
    return s*trem*np.minimum(1,t/0.006)
def padnote(f,d,a=2.0,r=2.4):
    t=tt(d+r); out=np.zeros_like(t)
    for det,pan in ((-5,-.4),(0,0),(5,.4)):
        fd=f*2**(det/1200)*(1+0.0008*np.sin(2*np.pi*0.27*t+det))
        ph=2*np.pi*np.cumsum(fd)/SR
        s=sum(np.sin(h*ph)/(h**1.8) for h in range(1,8))
        out+=s/3
    e=np.minimum(1,t/a)**1.6; e=np.where(t>d,e*np.exp(-(t-d)/(r/3)),e)
    return out*e
def lp(x,fc,order=2): 
    b,a=signal.butter(order,fc/(SR/2)); return signal.lfilter(b,a,x)
def pad(notes,t0,d,vel,a=2.0,r=2.4):
    for k,m in enumerate(notes):
        s=lp(padnote(hz(m),d,a,r),1300 if m>55 else 700)*vel*(1.0 if m<60 else 0.8)
        add(dry,s,t0,pan=(-0.3+0.6*(k%3)/2),gain=0.26); add(send,s,t0,pan=0.0,gain=0.30)
def box(m,t0,vel=0.5,pan=0.0,ph=0.0,tau=0.85):
    s=musicbox(hz(m),tau=tau,ph=ph)*vel; add(dry,s,t0,pan,1.0); add(send,s,t0,pan,1.1)
def bl(m,t0,vel=0.3,pan=0.0,tau=1.8,ph=0.0):
    s=bell(hz(m),d=3.5,tau=tau,ph=ph)*vel; add(dry,s,t0,pan,0.8); add(send,s,t0,pan,1.1)
def rh(m,t0,vel=0.25,pan=0.0,ph=0.0,tau=1.5):
    s=rhodes(hz(m),tau=tau,ph=ph)*vel; add(dry,s,t0,pan,0.6); add(send,s,t0,pan,0.7)
CM9=[48,55,64,71,74]; AM9=[45,52,60,67,71]; FM7=[41,48,57,64,69]; G69=[43,50,57,59,64]; CF=[36,43,52,59,62,67]
# ---- scene 1: camera over the company picture (0 - 5.7 s)
pad(CM9,0.0,3.6,0.5,a=2.2); pad(AM9,3.4,2.5,0.5,a=1.2)
box(76,1.05,0.45,-0.25); box(79,1.85,0.42,0.2,0.4); box(74,2.65,0.40,-0.1,0.9)
rh(64,0.7,0.10,-0.3); rh(71,1.4,0.09,0.3)
box(84,3.6,0.38,0.25,0.2); box(83,4.4,0.36,-0.2,0.7); box(81,5.05,0.40,0.1,1.2)
# riser (4.6 - 5.75): soft filtered-noise swell
n=int(1.15*SR); noise=rng.standard_normal(n); tr=np.arange(n)/n
out=np.zeros(n); zi=None
blk=441
for i in range(0,n,blk):
    fc=500+4200*(tr[i]**2); b,a=signal.butter(2,min(fc,9000)/(SR/2))
    if zi is None: zi=signal.lfilter_zi(b,a)*0
    seg,zi=signal.lfilter(b,a,noise[i:i+blk],zi=zi); out[i:i+blk]=seg
out*=(tr**2.2)*0.16; out*=np.minimum(1,(1-tr)/0.03+0.0001)
add(dry,out,4.6,0,0.8); add(send,out,4.6,0,0.8)
# ---- logo hit (5.75 s): soft sub thump + shimmering chime chord
t=tt(1.6); f=56*np.exp(-t/2.5); ph=2*np.pi*np.cumsum(f)/SR
thump=np.sin(ph)*np.exp(-t/0.32)*np.minimum(1,t/0.01)*0.5
add(dry,thump,5.76,0,1.0); add(send,thump*0.5,5.76,0,0.5)
pad(FM7,5.7,3.0,0.5,a=0.6)
for k,m in enumerate((79,84,88,95)): bl(m,5.78+0.07*k,0.30-0.04*k,pan=(-0.4+0.27*k),tau=2.3,ph=k)
# ---- FYNZA wordmark (6.9 - 8.3 s): the signature motif, G - C - E - G rising
for k,(m,t0) in enumerate(((79,6.85),(84,7.15),(88,7.45))): box(m,t0,0.55,-0.15+0.15*k,0.3*k,tau=1.0); bl(m,t0,0.14,0.1)
box(91,7.85,0.55,0.15,1.0,tau=1.8); bl(91,7.85,0.20,0.2,tau=2.6)
rh(55,7.0,0.12,-0.2)
# ---- scene 5: logo docks, card appears (8.3 - 11.5 s)
pad(G69,8.3,2.9,0.5,a=1.4)
for k,m in enumerate((55,62,69,71)): rh(m,8.65+0.15*k,0.20,-0.3+0.2*k,ph=k*0.5,tau=1.8)
for k,(m,t0,tau) in enumerate(((72,10.2,0.9),(76,10.52,0.9),(79,10.84,1.6))): box(m,t0,0.50,-0.2+0.2*k,0.4*k,tau=tau); rh(m-12,t0,0.10,0)
# ---- WELCOME TO FYNZA (11.55 s): full warm chord, rising bell arpeggio, low C
pad(CF,11.5,2.7,0.62,a=0.9,r=3.0)
for k,m in enumerate((84,88,91,95,98)): bl(m,11.6+0.17*k,0.24,pan=-0.3+0.15*k,tau=2.2,ph=k)
t=tt(3.0); lowc=np.sin(2*np.pi*65.41*t)*np.minimum(1,t/1.0)*np.exp(-np.maximum(0,t-1.8)/0.5)*0.22
add(dry,lowc,11.55,0,1.0)
# ---- tape hiss, very soft
t=tt(DUR); hiss=lp(rng.standard_normal(len(t)),4500)*0.004*np.minimum(1,t/1.5)*np.minimum(1,(DUR-t)/1.5)
add(dry,hiss,0,-0.1,1.0); add(dry,hiss*0.9,0,0.1,1.0)
# ---- reverb: warm, dark, 2.8 s tail
irn=int(2.8*SR); ti=np.arange(irn)/SR
irs=[]
for c in range(2):
    ir=rng.standard_normal(irn)*np.exp(-ti/0.75); ir=lp(ir,3800); ir[:int(0.012*SR)]*=np.linspace(0,1,int(0.012*SR)); irs.append(ir/np.sqrt(np.sum(ir**2)))
wet=np.stack([signal.fftconvolve(send[c],irs[c])[:N] for c in range(2)])*0.55
mix=dry+wet
# ---- master: tape warmth, gentle band-limit, slow wobble, soft clip, fades
b,a=signal.butter(2,9000/(SR/2)); mix=signal.lfilter(b,a,mix,axis=1)
b,a=signal.butter(2,32/(SR/2),'high'); mix=signal.lfilter(b,a,mix,axis=1)
tm=np.arange(N)/SR; tw=tm+0.0006*np.sin(2*np.pi*0.4*tm)
mix=np.stack([np.interp(tw,tm,mix[c]) for c in range(2)])
b,a=signal.butter(2,2600/(SR/2),'high'); mix=mix+0.40*signal.lfilter(b,a,mix,axis=1)   # a little air
mix=np.tanh(mix*1.0)
fade=np.minimum(1,tm/0.5)*np.minimum(1,(DUR-tm)/1.6)
mix*=fade
mix*=0.40/np.max(np.abs(mix))
np.save('mix.npy',mix)
wavfile.write('fynza_intro.wav',SR,(mix.T*32767).astype(np.int16))
print('peak',np.max(np.abs(mix)),'rms',np.sqrt(np.mean(mix**2)))
