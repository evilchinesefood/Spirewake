"""Remix the CC0 Kenney samples from CREDITS.md. Pass both unpacked directories as arguments.
Requires numpy, scipy and FFmpeg. The runtime only needs the shipped bank and cue sheet.
"""
import json
import pathlib
import subprocess
import sys

import numpy as np
from scipy.signal import butter, sosfilt

rate = 44100
files = {f.stem:f for root in sys.argv[1:] for f in pathlib.Path(root).rglob('*.ogg')}
bank = []
cues = {}
cache = {}

def sample(name):
    if name not in cache:
        data = subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(files[name]),'-ar',str(rate),'-ac','1','-f','f32le','-'])
        x = np.frombuffer(data, np.float32)
        x = x[np.argmax(abs(x) > 0.012):]
        cache[name] = x / np.max(abs(x))
    return cache[name]

def cue(kind, duration, *layers):
    n = round(rate * duration)
    mix = np.zeros(n)
    for name, speed, level, delay in layers:
        src = sample(name)
        start = int(rate*delay)
        mix[start:] += np.interp(np.arange(n-start)*speed, np.arange(len(src)), src, right=0)*level
    mix = sosfilt(butter(2, 42, btype='highpass', fs=rate, output='sos'),mix)
    # Short early reflections and a soft limiter retain the transients.
    for delay, gain in [(1091,.17),(2015,.10),(3301,.063)]:
        mix[delay:] += gain*mix[:-delay]
    mix = np.tanh(mix*min(4,.2/(np.mean(mix**2)**.5)))
    mix[:48] *= np.linspace(0,1,48)
    fade = min(int(n*.4),8820)
    mix[-fade:] *= np.linspace(1,0,fade)**2
    cues[kind] = [round(sum(len(x) for x in bank)/rate,5), duration]
    bank.extend([mix*.88, np.zeros(4410)])

bass='low_frequency_explosion_000'
steel='impact_metal_001'
jet='thruster_fire_001'
snap='metalLatch'
crack='explosion_crunch_003'
cue('beam',.46,('laser_large_003',1.14,1,0),(bass,1.8,.64,0),(steel,1.86,.34,.012))
cue('orb',.73,('force_field_001',1.15,.83,0),('laser_large_000',.69,.85,0))
cue('sniper',.88,('explosion_crunch_001',1.6,1,0),(bass,1.7,.89,.01),('laser_small_001',.66,.5,0),(snap,.78,.43,.21))
cue('rocket',.68,(crack,1.18,.9,0),(jet,.73,.54,.022),(bass,1.29,.76,0))
cue('salvo',.82,('explosion_crunch_002',1.14,.86,0),(crack,.96,.74,.05),(bass,1,.95,.09),(jet,.82,.36,0))
cue('blast',1.23,('explosion_crunch_004',.87,.82,0),(bass,.92,1,0),(steel,.6,.36,.097))
cue('combo',1.44,('laser_large_004',.82,.71,0),('low_frequency_explosion_001',.88,1,.015),(crack,.72,.7,.035))
cue('ricochet',.38,('impact_metal_002',1.5,1,0),('laser_small_000',.72,.48,.02))
cue('arc',.31,('laser_small_003',1.08,.64,0),('impact_metal_003',1.41,1,0))
cue('jump',.38,('footstep08',1.22,.8,0),('cloth2',1,.6,.01),(jet,1.66,.55,.026))
cue('double',.38,('laser_small_004',.67,.53,0),('thruster_fire_003',1.26,.84,0))
cue('dash',.44,('thruster_fire_004',.75,1,0),('knifeSlice2',.55,.8,0),('door_open_001',1.5,.34,.01))
cue('jet',1.5,('space_engine_large_004',1,.6,0),(jet,.78,.72,0),('thruster_fire_000',1,.31,.12))
cue('hook',.69,('metalClick',1,.96,0),('door_open_000',1.53,.81,.02),(snap,1.22,.85,.19),('engine_circular_001',1,.25,.07))
cue('bounce',.43,(steel,1.3,.75,0),('footstep06',.8,.93,0),('thruster_fire_000',1,.59,.08))
cue('land',.4,('footstep01',.75,1,0),('impact_metal_004',.84,.73,0),('cloth4',1,.49,.05))
for i in range(4):
    cue('step'+str(i),.24,('footstep0'+str(2*i),1,.95,0),('cloth1',.97,.42,.01),(steel,1.7,.26,0))
cue('weapon',.52,(snap,1,.87,0),('powerUp4',1.3,.66,.05))
cue('health',.68,('powerUp5',1.22,.75,0),('force_field_003',1.43,.37,0))
cue('spawn',.88,('force_field_004',1,.82,0),('door_open_002',.95,.53,.04))
cue('hit',.37,('impact_metal_000',.75,.85,0),('explosion_crunch_000',1.63,.66,.012))
cue('confirm',.18,('metalClick',1.6,.92,0),('switch25',1.12,.57,.018))
cue('eliminated',1.27,('explosion_crunch_000',.62,.88,0),('phaserDown1',.68,.48,.15),(steel,.57,.66,.29))
cue('frag',.44,('switch17',1.04,.7,0),('powerUp2',1.5,.6,.032))
cue('flag',.55,('powerUp7',1.1,.63,0),(snap,.94,.7,.024))
cue('score',1,('powerUp1',.94,.88,0),('force_field_002',1.44,.7,.13))
pathlib.Path('public/cues.js').write_text('export const cues = '+json.dumps(cues,indent=2)+';\n')
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(rate),'-ac','1','-i','-','-b:a','192k','public/sounds.mp3'],input=np.concatenate(bank).astype('float32').tobytes(),check=True)
