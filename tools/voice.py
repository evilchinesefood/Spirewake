"""Generate the original lead vocal using Kokoro. Run separately from soundbank.py."""
from pathlib import Path
import sys

# Every line uses the same lead. A performance from VoiceBosch supplies a
# second, rhythmically aligned texture on the marked phrases.
lines = {
    'three': ('Three!', None, '3 seconds to start'),
    'two': ('Two!', None, '2 seconds to start'),
    'one': ('One!', None, '1 second to start'),
    'start': ('Start!', '01._start.wav', 'Match start'),
    'blood': ('First blood!', '08._first_blood.wav', 'First elimination of the round'),
    'headshot': ('Headshot!', '09._headshot.wav', 'Lethal precision hit'),
    'doubleKill': ('Double kill!', '03._double_kill.wav', 'Two quick eliminations'),
    'tripleKill': ('Triple kill!', '04._triple_kill.wav', 'Three quick eliminations'),
    'quadKill': ('Quad kill!', None, 'Four quick eliminations'),
    'pentaKill': ('Penta kill!', None, 'Five quick eliminations'),
    'annihilation': ('Annihilation!', '24._annihilation.wav', 'Six or more quick eliminations'),
    'spree': ('Killing spree!', None, 'Five eliminations in one life'),
    'rampage': ('Rampage!', '02._rampage.wav', 'Ten eliminations in one life'),
    'dominating': ('Dominating!', '05._dominating.wav', 'Fifteen eliminations in one life'),
    'unstoppable': ('Unstoppable!', '06._unstoppable.wav', 'Twenty eliminations, then every five'),
    'ourTaken': ('Your flag taken!', None, 'Other team steals your flag'),
    'theirTaken': ('Enemy flag taken!', None, 'Your team steals a flag'),
    'ourDropped': ('Your flag dropped!', None, 'Your flag falls'),
    'theirDropped': ('Enemy flag dropped!', None, 'Enemy flag falls'),
    'ourReturned': ('Your flag returned!', None, 'Your flag returns to base'),
    'theirReturned': ('Enemy flag returned!', None, 'Enemy flag returns to base'),
    'ourCaptured': ('Your flag captured!', None, 'Enemy scores'),
    'theirCaptured': ('Enemy flag captured!', None, 'Your team scores'),
    'lead': ('You take the lead!', None, 'Your team pulls ahead'),
    'behind': ('They take the lead!', None, 'Opponents pull ahead'),
    'minute': ('One minute left!', None, '60 seconds remaining'),
    'thirty': ('Thirty seconds!', None, '30 seconds remaining'),
    'ten': ('Ten seconds!', None, '10 seconds remaining'),
    'overtime': ('Sudden death!', None, 'Tied when time expires'),
    'win': ('Victory!', None, 'Your team wins'),
    'loss': ('Defeat!', None, 'Opposing team wins'),
}

def generate(root):
    from kokoro_onnx import Kokoro
    import wave
    kokoro = Kokoro(str(root/'kokoro.onnx'),str(root/'voices.bin'))
    style = .6*kokoro.get_voice_style('am_fenrir') + .4*kokoro.get_voice_style('am_michael')
    (root/'lead').mkdir(exist_ok=True)
    for key,(words,_,_) in lines.items():
        data,hz = kokoro.create(words,voice=style,speed=1.04,lang='en-us',trim=False)
        print(key, round(len(data)/hz,2), kokoro.tokenizer.phonemize(words,'en-us'), flush=True)
        with wave.open(str(root/'lead'/(key+'.wav')), 'wb') as f:
            f.setparams((1,2,hz,0,'NONE','not compressed'))
            f.writeframes((data.clip(-1,1)*32767).astype('<i2').tobytes())

if __name__ == '__main__':
    generate(Path(sys.argv[1]))
