# 10 sons originais do TradingMiu, sintetizados do zero (sem amostras nem gravações de terceiros)
import numpy as np, subprocess, json, base64
from scipy.signal import butter, sosfilt
from scipy.io import wavfile
SR=48000; rng=np.random.default_rng(7); O='/tmp/snd/novos/'; import os; os.makedirs(O,exist_ok=True)
T=lambda d:np.arange(int(d*SR))/SR
def env(t,a,d): return np.minimum(t/a,1)*np.exp(-t/d)
def place(buf,x,at,g=1.0,pan=0.0):
    i=int(at*SR); n=min(len(x),buf.shape[0]-i); th=(pan+1)*np.pi/4
    buf[i:i+n,0]+=x[:n]*g*np.cos(th)*1.414; buf[i:i+n,1]+=x[:n]*g*np.sin(th)*1.414
def new(d): return np.zeros((int(d*SR),2))
def bp(x,lo,hi): return sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),x)
def verb(buf,rt=1.0,mix=.2):
    n=int(rt*SR); t=np.arange(n)/SR; out=buf.copy()
    for c in (0,1):
        ir=rng.standard_normal(n)*np.exp(-t*5/rt); ir=sosfilt(butter(2,[250,6500],'band',fs=SR,output='sos'),ir); ir/=np.sqrt((ir**2).sum())
        L=len(buf)+n; w=np.fft.irfft(np.fft.rfft(buf[:,c],L)*np.fft.rfft(ir,L),L)[:len(buf)]; out[:,c]+=mix*w
    return out
N=lambda m:440*2**((m-69)/12)
def modal(f,parts,d,a=.002):
    t=T(d); return sum(g*np.sin(2*np.pi*f*r*t)*env(t,a,dd) for r,g,dd in parts if f*r<18000)
S=[]
def gota():
    b=new(.55)
    for at,f0,g in((0,520,1),(.13,760,.6)):
        t=T(.3); f=f0*(1+1.3*(1-np.exp(-t/.035))); place(b,np.sin(2*np.pi*np.cumsum(f)/SR)*env(t,.002,.055),at,g,-.2 if at==0 else .25)
    return verb(b,.5,.18)
def cristal():
    b=new(1.5); P=[(1,1,.5),(2.76,.5,.32),(5.4,.28,.16),(8.93,.12,.07)]
    place(b,modal(N(88),P,1.4),0,1,-.25); place(b,modal(N(95),P,1.3),.09,.7,.25); return verb(b,1.1,.2)
def marimba():
    b=new(1.0); P=[(1,1,.2),(3.93,.32,.05),(9.6,.1,.018)]
    for i,m in enumerate((67,71,74,79)): place(b,modal(N(m),P,.6),i*.105,.8+.07*i,-.3+.2*i)
    return verb(b,.5,.14)
def aurora():
    b=new(2.3); t=T(2.3); e=np.sin(np.pi*np.clip(t/2.3,0,1))**1.6
    for m,g,p,at in((57,.7,0,0),(64,.8,-.4,.1),(69,.7,.4,.2),(73,.6,-.2,.32),(76,.5,.3,.45)):
        x=sum(np.sin(2*np.pi*N(m)*dt*t+ph)+.22*np.sin(4*np.pi*N(m)*dt*t) for dt,ph in((.9985,0),(1.0015,1.3)))*e*np.clip((t-at)/.35,0,1); place(b,x,0,g,p)
    return verb(b,1.3,.25)
def radar():
    b=new(1.9); t=T(.5); x=np.sin(2*np.pi*1180*t+.35*np.sin(2*np.pi*1180*2*t))*env(t,.004,.13)
    for k,(at,g) in enumerate(((0,1),(.36,.42),(.72,.18),(1.08,.08))): place(b,x,at,g,(-.5,.5)[k%2] if k else 0)
    return verb(b,1.0,.22)
def coruja():
    b=new(1.35)
    def hoot(d,f0,f1):
        t=T(d); f=np.interp(t/d,[0,.18,.7,1],[f0*.86,f0,f1,f1*.88])*(1+.008*np.sin(2*np.pi*6*t)); ph=2*np.pi*np.cumsum(f)/SR; e=np.sin(np.pi*t/d)**.55
        return (np.sin(ph)+.24*np.sin(2*ph)+.1*np.sin(3*ph)+.05*bp(rng.standard_normal(len(t)),300,1200))*e
    place(b,hoot(.17,415,430),.0,.75,-.1); place(b,hoot(.17,415,430),.25,.8,.1); place(b,hoot(.52,430,372),.52,1,0); return verb(b,.8,.2)
def faisca():
    b=new(.75)
    for i,m in enumerate((76,79,83,86,91)):
        t=T(.22); f=N(m); x=(np.sin(2*np.pi*f*t)+.35*np.sin(2*np.pi*2*f*t)+.15*np.sin(2*np.pi*3*f*t))*env(t,.001,.05+.012*i); place(b,x,i*.048,.7+.08*i,-.5+.25*i)
    return verb(b,.5,.2)
def gongo():
    b=new(3.0); P=[(1,1,1.1),(1.48,.6,.9),(2.09,.5,.7),(2.56,.4,.5),(3.3,.28,.35),(4.2,.2,.22),(5.4,.14,.14)]
    x=modal(236,P,2.95,.006)*(1+.12*np.sin(2*np.pi*3.1*T(2.95))); place(b,x,0); t=T(.12); place(b,bp(rng.standard_normal(len(t)),200,1500)*env(t,.001,.02),0,.4); return verb(b,1.4,.18)
def urgente():
    b=new(1.05)
    for at,m in((0,81),(.13,81),(.26,86),(.55,81),(.68,81),(.81,86)):
        t=T(.105); f=N(m); x=sum(np.sin(2*np.pi*f*k*t)/k**1.25 for k in(1,3,5,7))*np.minimum(np.minimum(t/.004,1),np.clip((.105-t)/.02,0,1)); place(b,x,at)
    return b
def kalimba():
    b=new(1.7); P=[(1,1,.34),(2.0,.12,.2),(5.8,.22,.045),(10.2,.08,.02)]
    for i,m in enumerate((84,79,76,72)): place(b,modal(N(m),P,1.0),(0,.16,.32,.56)[i],1,.35-.23*i)
    return verb(b,.8,.18)
DEF=[('gota','Gota','Drop','Duas gotas curtas e suaves. Discreto, bom para alertas frequentes.',gota),
('cristal','Cristal','Crystal','Dois toques de vidro, agudos e limpos.',cristal),
('marimba','Marimba','Marimba','Quatro notas de madeira subindo. Animado, sem ser agressivo.',marimba),
('kalimba','Kalimba','Kalimba','Melodia curta descendo, com som de lâmina de metal.',kalimba),
('faisca','Faísca','Spark','Subida bem rápida de notas agudas.',faisca),
('coruja','Coruja','Owl','Três pios graves, inspirados no logo do app.',coruja),
('radar','Radar','Radar','Um pulso com ecos que se afastam.',radar),
('aurora','Aurora','Aurora','Acorde que cresce devagar. O mais calmo do conjunto.',aurora),
('gongo','Gongo','Gong','Batida grave com final longo.',gongo),
('urgente','Urgente','Urgent','Dois grupos de bipes firmes. Para avisos que não podem passar.',urgente)]
out=[]
for i,(k,pt,en,ds,fn) in enumerate(DEF,1):
    x=fn(); x-=x.mean(0); n=int(.012*SR); x[-n:]*=np.linspace(1,0,n)[:,None]
    m=(x**2).mean(1); w=int(.12*SR); r=np.sqrt(np.convolve(m,np.ones(w)/w,'same').max()); x*=.2/r      # mesmo volume percebido
    pk=np.abs(x).max(); lim=.84
    if pk>lim: x=np.tanh(x/lim*1.0)*lim if pk<lim*1.8 else x*lim/pk
    wf=f'/tmp/snd/{k}.wav'; wavfile.write(wf,SR,(x*32767).astype(np.int16)); mp=f'{O}{i:02d}-{k}.mp3'
    subprocess.run(['ffmpeg','-y','-v','error','-i',wf,'-b:a','128k','-map_metadata','-1',mp],check=True)
    e=np.abs(x).max(1); q=np.array_split(e,64); spec=np.abs(np.fft.rfft(x.mean(1))); f=np.fft.rfftfreq(len(x),1/SR)
    out.append(dict(key=k,pt=pt,en=en,ds=ds,dur=round(len(x)/SR,2),wave=[round(float(a.max()),3) for a in q],mp3=base64.b64encode(open(mp,'rb').read()).decode()))
    print(f"{i:2} {pt:8} {len(x)/SR:.2f}s pico {np.abs(x).max():.2f} rms120 {np.sqrt(np.convolve((x**2).mean(1),np.ones(w)/w,'same').max()):.3f} freq dominante {f[spec.argmax()]:.0f} Hz  {len(out[-1]['mp3'])*3//4//1024} KB")
json.dump(out,open('/tmp/snd/out.json','w'))
