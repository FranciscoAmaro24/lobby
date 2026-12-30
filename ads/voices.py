"""Records the voices of the animated ads: one file for each line, in ads/voices, and a list of what each says.

Run it after changing or adding a line. It needs Node, macOS (afconvert) and Piper, and fetches the voices it uses, once:

    python3 -m venv ~/.cache/lobby-voices/venv && ~/.cache/lobby-voices/venv/bin/pip install piper-tts
    ~/.cache/lobby-voices/venv/bin/python ads/voices.py              # or only some: ads/voices.py goldbarren judo

The voices are free to use: Bryce and John are in the public domain, Joe and Thorsten (German) are CC0.
In `speak`, [[...]] is how something sounds, in phonetic letters. End it with a full stop: they read other marks out loud.
"""
import json
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np
from piper import PiperVoice, SynthesisConfig

ADS, OUT = Path(__file__).resolve().parent, Path(__file__).resolve().parent / 'voices'
MODELS = Path.home() / '.cache/lobby-voices'
SITE = 'https://huggingface.co/rhasspy/piper-voices/resolve/main'
RATE = 22050
NARRATOR, FRIEND, CROWD = 'en_US-bryce-medium', 'en_US-john-medium', ('en_US-joe-medium', 'en_US-john-medium', 'en_US-joe-medium')
GERMAN, MOODS = 'de_DE-thorsten_emotional-medium', {'amused': 0, 'angry': 1, 'neutral': 4, 'surprised': 6}
# How slowly each mood is spoken, and how much deeper it is made.
GERMAN_STYLE = {'neutral': (1.1, 0.96), 'surprised': (1.15, 0.96), 'angry': (1.3, 0.84), 'amused': (1.1, 0.96)}
loaded = {}


def voice(name):
    if name not in loaded:
        file, (lang, who, quality) = MODELS / f'{name}.onnx', name.split('-')
        MODELS.mkdir(parents=True, exist_ok=True)
        for f in (file, Path(f'{file}.json')):
            if not f.exists():
                part = f.with_suffix('.part')
                subprocess.run(['curl', '-sfL', '-o', part, f'{SITE}/{lang[:2]}/{lang}/{who}/{quality}/{f.name}'], check=True)
                part.rename(f)
        loaded[name] = PiperVoice.load(str(file))
    return loaded[name]


def speak(name, text, slow=1.0, deep=1.0, speaker=None):
    """The sound of text, from -1 to 1. deep: below 1, it is played that much slower, and so lower."""
    config = SynthesisConfig(speaker_id=speaker, length_scale=slow)
    v = voice(name)
    sound = np.concatenate([c.audio_float_array for c in v.synthesize(text, syn_config=config)])
    n = int(len(sound) * RATE / v.config.sample_rate / deep)
    return np.interp(np.linspace(0, len(sound) - 1, n), np.arange(len(sound)), sound)


def record(line, pace=1.0):
    """The sound of a line. pace: below 1 is faster."""
    text, lang = line['say'], line.get('lang', 'en')
    if lang == 'de':
        mood = line.get('mood', 'neutral')
        slow, deep = GERMAN_STYLE[mood]
        return speak(GERMAN, text, slow * pace, deep, speaker=MOODS[mood])
    if line.get('crowd'):  # everyone at once, not quite together
        parts = [np.concatenate([np.zeros(int(RATE * 0.06 * i)), speak(v, text, 1.15 * pace, 0.92 + 0.06 * i)]) for i, v in enumerate(CROWD)]
        return sum(np.pad(p, (0, max(map(len, parts)) - len(p))) for p in parts)
    return speak(FRIEND if line.get('star') else NARRATOR, text, pace, 0.97)


def lines():
    code = "const out = {}; for (const n of process.argv.slice(1)) out[n] = require(`./${n}.js`).lines('X', []).map(l => ({ ...l, say: l.speak || l.say || l.text })); console.log(JSON.stringify(out))"
    names = [p.stem for p in sorted(ADS.glob('*.js')) if p.stem not in ('player', 'kit')]
    return json.loads(subprocess.run(['node', '-e', code, *names], cwd=ADS, check=True, capture_output=True, text=True).stdout)


def main():
    OUT.mkdir(exist_ok=True)
    file, only = OUT / 'voices.json', sys.argv[1:]
    listed, late = json.loads(file.read_text()) if only else {}, []
    with tempfile.TemporaryDirectory() as tmp:
        for ad, spoken in lines().items():
            if only and ad not in only:
                continue
            listed[ad] = []
            for i, line in enumerate(spoken):
                sound, room = record(line), line['to'] - line['at']
                for pace in (0.92, 0.85, 0.78, 0.72):  # a little faster, until it fits
                    if len(sound) / RATE <= room:
                        break
                    sound = record(line, pace)
                sound = sound / np.abs(sound).max() * 0.85
                seconds = round(len(sound) / RATE, 2)
                if seconds > room:
                    late.append(f'{ad} {i}: {seconds} s, and there are {room:.1f}')
                wav = Path(tmp) / 'line.wav'
                with wave.open(str(wav), 'wb') as w:
                    w.setnchannels(1), w.setsampwidth(2), w.setframerate(RATE)
                    w.writeframes((sound * 32767).astype('<i2').tobytes())
                subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '48000', wav, OUT / f'{ad}-{i}.m4a'], check=True)
                listed[ad].append({'say': line['say'], 'seconds': seconds})
    file.write_text(json.dumps(listed, ensure_ascii=False, indent=1) + '\n')
    if late:
        sys.exit('Too long for their place:\n' + '\n'.join(late))


if __name__ == '__main__':
    main()
