"""Turns the frames filmed by record.mjs into course select's clips.

  python3 tools/menu/clips.py <frames folder>

Makes src/assets/menu/courses/<course>.mp4 and .webp (its first frame), and turns.json: which way
the car was turned, ten times a second, so the car drawn over the clip can steer with it.
Needs ffmpeg and Pillow.
"""
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image

frames = Path(sys.argv[1])
out = Path(__file__).resolve().parents[2] / 'src/assets/menu/courses'
out.mkdir(parents=True, exist_ok=True)
SIZE = (640, 360)
# Lower is better and bigger. Rain at night goes blocky first
QUALITY = {'midnightExpress': '28'}

turns = {}
jobs = []
for track in sorted(frames.glob('*.json')):
    course = track.stem
    turns[course] = json.loads(track.read_text())
    Image.open(frames / f'{course}-0000.jpg').convert('RGB').resize(SIZE, Image.LANCZOS).save(out / f'{course}.webp', quality=80, method=6)
    jobs.append(subprocess.Popen([
        'ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', str(frames / f'{course}-%04d.jpg'),
        '-vf', f'scale={SIZE[0]}:{SIZE[1]}:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryslow',
        '-crf', QUALITY.get(course, '33'), '-movflags', '+faststart', '-an', str(out / f'{course}.mp4')]))
if any([job.wait() for job in jobs]):
    sys.exit('ffmpeg failed')
(out / 'turns.json').write_text(json.dumps(turns, separators=(',', ':')) + '\n')
for f in sorted(out.iterdir()):
    print(f.name, f.stat().st_size // 1024, 'KB')
