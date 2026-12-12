"""Build both game banks, cue boundaries and the license ledger from one set of recipes.

See CREDITS.md for source directories and build commands. Requires NumPy,
SciPy and ffmpeg. Source and voice model files are build-time inputs only.
"""
import functools
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from urllib.parse import quote

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt
from scipy.ndimage import uniform_filter1d
from voice import lines

root = Path(sys.argv[1])
rate = 44100
rng = np.random.default_rng(6619)
oga = 'https://opengameart.org/content/'
cc0 = '[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)'
by = '[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)'
sa = '[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)'
war = 'warlord-video-game-announcer'
sources = {
    war: ('VoiceBosch • WARLORD', sa, None),
    'metal-impact-sounds': ('Brian MacIntosh', cc0, None),
    'metal-footsteps-on-concrete': ('Thimras', cc0, 'metal_steps_48k24b.7z'),
    '2-high-quality-explosions': ('Michel Baradari • apollo-music.de', by, 'explosions.7z'),
    'grunts-male-death-and-pain': ('TheBardOfBlasphemy', cc0, None),
    '15-vocal-male-strainhurtpainjump-sounds': ('qubodup', cc0, 'slightscreams.7z'),
}
mirror = 'https://github.com/Boyquotes/kenney-sci-fi-sounds-for-godot/blob/c094967fe930c57ddb376f67c75f8aa0296690b7/'
files = {p.stem:p for p in (root/'raw').rglob('*') if p.suffix in ('.wav','.flac')}
files.update({p.stem:p for p in (root/'scifi'/'addons').rglob('*.ogg')})
used = {}
ledger = []
pad = lambda n: np.zeros(round(n*rate))
time = lambda n: np.arange(n)/rate
rms = lambda x: np.sqrt(np.mean(x*x)+1e-10)

def filt(x,kind,freq,order=2):
    return sosfilt(butter(order,freq,btype=kind,fs=rate,output='sos'),x)

def norm(x):
    return x / max(1e-6,abs(x).max())

def read(path,tempo=1):
    data=subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-af','atempo='+str(tempo),
        '-ac','1','-ar',str(rate),'-f','f32le','-'])
    return np.frombuffer(data,dtype='<f4').astype(float)

def trimmed(x,threshold=.012):
    loc=np.flatnonzero(abs(norm(x))>threshold)
    return norm(x[max(0,loc[0]-500):loc[-1]+1400])

@functools.cache
def raw(name):
    path=files[name]
    if path.suffix=='.ogg':
        src=mirror+quote(str(path.relative_to(root/'scifi')))
        credit='Kenney • Sci-Fi Sounds'
        license=cc0
        archive=None
    else:
        slug=path.relative_to(root/'raw').parts[0]
        credit,license,archive=sources[slug]
        src=oga+slug
    original=path.name.replace('%20',' ')
    key='S%02d'%(len(used)+1)
    desc=f'[{credit}]({src})'
    if archive: desc+=' • '+archive
    used[name]=(key,f'| {key} | `{original}` | {desc} | {license} |')
    return read(path)

def respeed(x,speed):
    return np.interp(np.arange(0,len(x)-1,speed),np.arange(len(x)),x)

def reflections(x,amount,decay):
    # Short irregular reflections and a diffuse, low-passed steel chamber.
    t=time(round(rate*decay))
    impulse=filt(rng.normal(size=len(t)),'lowpass',4100)*np.exp(-6.2*t/decay)
    impulse[:720]=0
    impulse*=.54/np.linalg.norm(impulse)
    for delay,g in [(.019,.38),(.032,-.29),(.057,.27),(.093,.14),(.134,-.09)]:
        impulse[int(rate*delay)]+=g
    return x+amount*fftconvolve(x,impulse)[:len(x)]

def master(x,level,fade=.12):
    x=filt(x,'highpass',32)
    # Local envelope control keeps quiet decays audible without flattening attacks.
    env=np.sqrt(np.maximum(0,uniform_filter1d(x*x,2400)))
    x=x/np.maximum(env,.085)**.46
    x*=level/max(.001,rms(x))
    x=.90*np.tanh(1.2*x)
    x[:48]*=np.linspace(0,1,48)
    n=min(len(x)//3,int(rate*fade))
    x[-n:]*=np.linspace(1,0,n)**1.5
    return x

class Bank:
    def __init__(self):
        self.audio=[]
        self.cues={}
        self.cursor=0

    def add(self,key,x):
        data=np.asarray(x,dtype='<f4')
        assert key not in self.cues and np.all(np.isfinite(data)) and rms(data)>.02
        self.cues[key]=[round(self.cursor/rate,6),round(len(data)/rate,6)]
        gap=pad(.12)
        self.cursor+=len(data)+len(gap)
        self.audio.extend([data,gap])

    def save(self,name):
        subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(rate),'-ac','1',
            '-i','-','-b:a','224k','public/'+name+'.mp3'],
            input=np.concatenate(self.audio).astype('<f4').tobytes(),check=True)

effects=Bank()
speech=Bank()

def hit(t,f,decay):
    # Membrane transient, inharmonic steel modes and a short grit burst.
    phase=2*np.pi*(f*t+f*.044*(1-np.exp(-t/.023)))
    x=np.sin(phase)*np.exp(-t/decay)
    for k,g in [(2.06,.4),(3.41,.33),(7.68,.14),(12.19,.12)]:
        x+=g*np.sin(2*np.pi*k*f*t)*np.exp(-t/(decay*.56))
    x+=rng.normal(0,.43,len(t))*np.exp(-t/.013)
    return np.tanh(1.6*x)

def cue(key,label,duration,layers,body=None,design=None,room=.31,level=.158):
    x=pad(duration)
    t=time(len(x))
    refs=[]
    # Each layer specifies source, playback speed, amplitude, offset and optional excerpt.
    for name,speed,amp,delay,*cut in layers:
        sample=raw(name)
        ref=used[name][0]
        if cut:
            sample=sample[round(rate*cut[0]):round(rate*cut[1])]
            ref+=f' ({cut[0]}–{cut[1]} s)'
        refs.append(ref)
        a=respeed(trimmed(sample),speed)
        i=round(rate*delay)
        n=min(len(x)-i,len(a))
        x[i:i+n]+=a[:n]*amp
    if body:
        x+=hit(t,*body[:2])*body[2]
    if design=='arc':
        # Discharge folds down through three harmonically unrelated oscillators.
        ph=2*np.pi*(79*t+82*(1-np.exp(-t/.038)))
        x+=.51*np.tanh(2*np.sin(ph+np.sin(ph*2.17)*.73))*np.exp(-t/.126)
    if design=='ion':
        x+=.37*np.sin(2*np.pi*(55*t+125*t*t)+2.3*np.sin(213*t))*np.exp(-t/.26)
    if design=='thrust':
        rumble=filt(rng.normal(size=len(t)),'bandpass',[69,780])
        x+=rumble*(1.4+.55*np.sin(t*119))
        x+=.18*np.sin(t*2*np.pi*67+np.sin(105*t))+.10*np.sin(t*2*np.pi*129)
    if design=='blast':
        roar=filt(rng.normal(size=len(t)),'bandpass',[38,254])
        x+=3.5*roar*np.exp(-t/.58)
        for i in [.047,.11,.21,.31,.45,.67]:
            k=int(i*rate)
            x[k:]+=hit(t[k:]-i,77+i*113,.10)*.34*np.exp(-i*2.7)
    x=reflections(np.tanh(x*1.5),room,min(duration,.95))
    x=master(x,level,.18)
    if design=='thrust':
        # Wrap a copy of the attack-free bed around the sustain loop seam.
        a,b,n=map(lambda v:round(rate*v),(.34,1.54,.12))
        x[b-n:b]=x[b-n:b]*np.linspace(1,0,n)+x[a-n:a]*np.linspace(0,1,n)
    effects.add(key,x)
    ledger.append(f'| `{key}` | {label} | Sourced + created | {", ".join(refs)} |')

# Firing, alternate fire and world impacts
cue('beam','Shock Rifle discharge',.62,[('laser_large_002',.61,.9,0),('thud2',.72,.81,0),('clink1_0',.58,.45,.046)],(69,.112,.76),'arc',.39)
cue('orb','Shock orb launch',.85,[('force_field_000',.73,.92,0),('door_close_002',1.12,.77,.016)],(52,.14,.55),'ion')
cue('sniper','Sniper Rifle crack and bolt',1.05,[('explodemini',1.32,.90,0),('bing1',.48,.31,.004),('thud3',1.2,1,0),('door_close_000',1.58,.6,.24)],(67,.14,.72),room=.52)
cue('rocket','Rocket ignition',.87,[('explodemini',.77,1,0),('thruster_fire_002',.62,.92,.038),('thud2',.62,.78,0)],(54,.18,.61))
cue('salvo','Three staggered rocket ignitions',1.04,[('explodemini',.95,.83,0),('explodemini',.76,.91,.065),('explode',1.24,.96,.131),('space_engine_003',.9,.65,.11)],(57,.24,.72))
cue('blast','Rocket detonation and debris',1.65,[('explode',.68,1,0),('explodemini',.49,.91,.069),('clink3',.39,.58,.22),('bong1',.61,.39,.39)],(44,.28,.95),'blast',.48,.177)
cue('orbBlast','Shock orb impact',1.04,[('explodemini',.75,1,0),('laser_retro_003',.42,.52,.02),('bong1',.34,.55,.02)],(65,.19,.67),'ion')
cue('combo','Shock combo implosion',1.91,[('force_field_004',.58,.71,0),('explode',.55,1,.058),('door_close_001',.63,.70,.12)],(48,.32,.87),'blast',.54,.19)
cue('ricochet','Sniper impact and spall',.52,[('clink2',.72,1,0),('bing1',.82,.37,.018),('thud3',1,.81,0)],(129,.057,.46))
cue('arc','Shock beam strike',.48,[('clink3',.6,.67,0),('computer_noise_003',2,.48,.01)],(121,.055,.42),'arc')
# Suit, traversal and surface contact
cue('jump','Boot push and exertion',.41,[('metal_steps_07',.82,.78,0),('slightscream-04',1.14,.77,.008),('clink2',.51,.3,.027)],(82,.07,.4))
cue('double','Midair booster',.56,[('thruster_fire_002',1.22,.91,0),('slightscream-10',1.09,.65,.025),('door_close_002',1.62,.69,.012)],(73,.102,.5),'ion')
cue('dash','Suit air brake',.54,[('space_engine_small_002',1.61,.84,.01),('thruster_fire_003',.79,1,.02),('thud3',.8,.7,0)],(59,.084,.6))
cue('jet','Jetpack turbine loop',1.96,[('space_engine_large_000',.66,.74,0),('space_engine_low_002',.78,.86,0),('thruster_fire_002',.68,.64,.01)],design='thrust',room=.18)
cue('jetOff','Jetpack purge',.46,[('door_close_002',1.64,.77,0),('space_engine_small_003',1.7,.33,0)],(93,.068,.36))
cue('hook','Grapple launch, chain and winch',.74,[('clink3',.71,.7,0),('door_open_001',1.28,.7,.04),('engine_circular_004',1.45,.88,.05),('clink2',.63,.68,.24)],(71,.09,.58))
cue('bounce','Wall rebound',.49,[('metal_steps_16',.73,1,0),('bong1',.68,.53,.017),('slightscream-05',1.23,.57,.035)],(78,.086,.59))
cue('land','Landing suspension',.56,[('metal_steps_21',.68,.86,0),('metal_steps_04',.82,.71,.064),('thud3',.65,.8,0)],(61,.093,.72))
for i,n in enumerate([1,6,12,19]):
    cue('step'+str(i),'Metal boot '+str(i+1),.285,[(f'metal_steps_{n:02}',.89,1,0),('thud2',.9,.32,.012)],(96+3*i,.041,.28),room=.11,level=.126)
# Gear, recovery and game feedback
cue('weapon','Weapon clamp release',.66,[('door_close_001',1.67,.84,0),('clink1_0',.56,.72,.073),('computer_noise_000',.81,.23,.08)],(86,.093,.37))
cue('health','Health injector',.71,[('door_open_002',1.74,.72,0),('force_field_003',1.19,.75,.042),('clink3',1,.32,.12)],(92,.087,.44),'ion')
cue('spawn','Suit reconstruction',.95,[('space_engine_002',1.58,.89,0),('door_open_002',1.3,.74,.073),('bong1',.58,.33,.19)],(50,.24,.6),'ion')
cue('resupply','Pickup pad reactivation',.52,[('computer_noise_001',1.04,.5,0),('clink2',.57,.74,.059)],(103,.063,.35))
grunt='death%20pain%20grunts'
cue('hit','Armor hit and pain',.52,[(grunt,.94,1,.02,6.89,7.41),('thud3',.68,.81,0),('clink2',.53,.47,.026)],(71,.091,.62))
cue('hurt','Heavy wound',.74,[('slightscream-09',.91,.96,.011),('thud2',.52,1,0),('clink3',.47,.56,.018)],(64,.12,.73))
cue('hurtOther','Opponent hit',.49,[('slightscream-07',1.06,.86,.01),('thud3',.58,.88,0)],(103,.078,.46))
cue('eliminated','Fatal impact, dying breath and suit collapse',1.62,[(grunt,.93,1,.014,.44,1.96),('metal_steps_22',.49,.71,.31),('door_close_000',.68,.74,.52)],(51,.24,.76))
cue('confirm','Hit marker',.185,[('clink3',1.32,1,0),('thud2',1.8,.53,0)],(234,.026,.32),room=.07)
cue('frag','Elimination confirmation',.52,[('bong1',.84,.75,0),('clink2',.96,.9,.051),('door_close_002',1.7,.75,.048)],(78,.103,.58))
cue('flag','Flag relay',.53,[('bing1',.54,.69,0),('door_open_002',1.62,.58,.041)],(121,.14,.4))
cue('score','Capture bell',1.08,[('bong1',.51,.92,0),('bong1',.76,.62,.22),('door_close_001',.71,.82,.02)],(49,.28,.65),room=.53)
cue('switch','Sound check and equipment latch',.26,[('clink3',.71,.9,.018),('thud3',1.36,.95,0)],(116,.032,.32))
effects.save('sounds')

def performance(key,recording):
    # One consistent, pitched-down center channel. Preserve consonants above the
    # parallel distortion band. Backing performances are compressed to the lead's
    # timing, mixed into the same file and always played as one indivisible cue.
    count=key in ('three','two','one')
    lead=trimmed(read(root/'lead'/(key+'.wav')),.009)
    # A short downwards inflection puts the weight on the end of the call.
    speed=.82 if len(lead)<rate*.85 else .89
    u=np.linspace(0,1,round(len(lead)/speed))
    lead=np.interp((u+.066*u*(1-u))*(len(lead)-1),np.arange(len(lead)),lead)
    lead=filt(lead,'highpass',69)
    dry=lead/rms(lead)*.156
    air=filt(dry,'bandpass',[1750,7900])
    grit=filt(np.tanh(7*dry),'bandpass',[235,3300])
    chest=filt(dry,'bandpass',[81,285])
    x=dry+.22*chest+.64*air+.15*grit
    if recording:
        name=Path(recording).stem
        original=trimmed(raw(name),.045)
        tempo=np.clip(len(original)/len(x),.65,2)
        bed=trimmed(read(files[name],tempo),.04)
        bed=filt(bed,'bandpass',[125,2800])
        n=min(len(bed),len(x))
        env=np.sqrt(np.maximum(0,uniform_filter1d(dry**2,2030)))
        x[:n]+=.081*np.minimum(1,env[:n]*12)*bed[:n]/rms(bed)
    x=np.concatenate([x,pad(.15 if count else .23)])
    # A dim body resonance and a short slap reflect the voice off the hangar.
    t=time(len(x))
    x+=.038*hit(t,62,.092)
    x+=filt(x,'lowpass',650)*(.14*np.sin(2*np.pi*34*t))
    # A slightly detuned, dirty parallel return stays behind the main attack.
    shadow=filt(np.tanh(x*7),'bandpass',[102,1290])
    shifted=np.interp(np.arange(len(x))*.944-330,np.arange(len(x)),shadow,left=0)
    x=reflections(x+.064*shifted,.30,.52)
    x=master(x,.224,.132)
    if count and len(x)>rate*.83: x=respeed(x,len(x)/(.83*rate))
    return x

voice_ledger=[]
for key,(text,recording,trigger) in lines.items():
    speech.add(key,performance(key,recording))
    credit='Sourced + created • '+used[Path(recording).stem][0] if recording else 'Created'
    voice_ledger.append(f'| `{key}` | {text} | {trigger} | {credit} |')
speech.save('announcer')
def table(name,values):
    return 'export const '+name+' = {\n'+''.join(
        f'  {key}: {json.dumps(value)},\n' for key,value in values.items())+'};\n'
Path('public/cues.js').write_text('// Generated by tools/soundbank.py\n'+table('cues',effects.cues)+
    table('calls',{k:[*v,lines[k][0]] for k,v in speech.cues.items()}))
intro="""# Twin Spire • Foundry audio credits

Each row identifies one playable cue. Source IDs point to the exact recordings and terms below.
Created elements include original text performances rendered with Kokoro, synthesized percussion,
resonant metal, turbine noise, discharge sweeps, room impulses and processing. No commercial game audio was used.

## Announcer

The same [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) lead runs through all calls.
The model weights use [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0).
Nine calls layer in VoiceBosch's [WARLORD](https://opengameart.org/content/warlord-video-game-announcer)
performances with timing, filtering, compression, saturation and reverb changes.
The adapted recordings and the assembled `public/announcer.mp3` are released under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Retain the credit and use
the same license when distributing adaptations of these recordings.

| ID | Words | Trigger | Origin |
| --- | --- | --- | --- |"""
fx_intro="""
## Combat, movement and interface

All effects in `public/sounds.mp3` are new edits. Recordings have been cut, retimed,
filtered, layered with original synthesis, compressed and given new room reflections.
Keep the Michel Baradari credit for the CC BY 3.0 explosion layers.

| ID | Use | Origin | Sources |
| --- | --- | --- | --- |"""
source_intro="""
## Recording index

Source links lead to the original download page or the exact file in a pinned mirror.
Each archive name follows its author. For archived recordings the hash identifies the extracted file.

| ID | Source file | Author and source | License |
| --- | --- | --- | --- |"""
out=[intro,*voice_ledger,fx_intro,*ledger,source_intro,*[row for _,row in used.values()]]
out+=['','## Build inputs','',
 'Start with an empty directory `$ROOT` outside the checkout. Install NumPy, SciPy, FFmpeg and `kokoro-onnx==0.6.1`.',
 'Download the linked OpenGameArt files under `$ROOT/raw/<page-slug>/`, unpack the 7z archives in place,',
 'and preserve the percent-encoded filename for `death%20pain%20grunts.wav`. Check out the',
 '[Kenney mirror]('+mirror.replace('blob','tree')+') as `$ROOT/scifi`.',
 'Download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the [ONNX v1.0 release](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0)',
 'as `$ROOT/kokoro.onnx` and `$ROOT/voices.bin`. Run `python3 tools/voice.py "$ROOT"` and then',
 '`python3 tools/soundbank.py "$ROOT"` from the repository. The game needs only the two MP3s and cue sheet.',
 '', '## SHA-256 of source files', '', '```']
for name,(key,_) in used.items():
    out.append(hashlib.sha256(files[name].read_bytes()).hexdigest()+'  '+key)
for name in ['kokoro.onnx','voices.bin']:
    out.append(hashlib.sha256((root/name).read_bytes()).hexdigest()+'  '+name)
Path('CREDITS.md').write_text('\n'.join(out+['```','']))
