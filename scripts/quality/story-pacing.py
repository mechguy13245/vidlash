"""Compare saved short clips locally. Requires NumPy and FFmpeg with image2pipe."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess

import numpy as np


def measure(movie, script, binaries):
    env = dict(os.environ, DYLD_LIBRARY_PATH=str(binaries), LD_LIBRARY_PATH=str(binaries))
    seconds = float(subprocess.check_output([
        binaries / 'ffprobe', '-v', 'error', '-show_entries', 'format=duration',
        '-of', 'csv=p=0', movie,
    ], env=env))
    if not 0 < seconds <= 180:
        raise ValueError('Use a clip of at most three minutes')
    raw = subprocess.check_output([
        binaries / 'ffmpeg', '-v', 'error', '-xerror', '-i', movie, '-an',
        '-vf', 'scale=54:96', '-r', '4', '-pix_fmt', 'gray',
        '-c:v', 'rawvideo', '-f', 'image2pipe', '-',
    ], env=env)
    # Ignore the bottom caption band. Text elsewhere still contributes.
    frames = np.frombuffer(raw, dtype=np.uint8).reshape((-1, 96, 54))[:, :67, :].astype(np.int16)
    change = (abs(np.diff(frames, axis=0)) >= 12).mean(axis=(1, 2))
    active = change > .03
    pattern = ''.join('1' if v else '0' for v in active)
    words = len(re.findall(r"\b[\w’'-]+\b", script))
    return dict(seconds=round(seconds, 1), words=words, wpm=round(words * 60 / seconds),
                opening=round(active[:20].mean() * 100), active=round(active.mean() * 100),
                longestQuiet=max(map(len, pattern.split('1'))) / 4)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('references', type=Path, help='Numbered MP4 and timed transcript pairs')
    parser.add_argument('renders', type=Path, help='lesson.json plus one directory per cut')
    parser.add_argument('binaries', type=Path, help='Local FFmpeg and FFprobe directory')
    args = parser.parse_args()
    out = {}
    for movie in sorted(args.references.glob('[0-9]*.mp4')):
        transcript = movie.with_suffix('.txt').read_text()
        # Local transcripts use a seconds counter followed by two spaces.
        text = re.sub(r'(?:^| )\d+  ', ' ', transcript)
        out[movie.stem] = measure(movie, text, args.binaries)
    lesson = json.loads((args.renders / 'lesson.json').read_text())
    text = ' '.join(s['narration'] for s in lesson['scenes'])
    for movie in sorted(args.renders.glob('*/video.mp4')):
        out[movie.parent.name] = measure(movie, text, args.binaries)
    print(json.dumps(out, indent=2))


if __name__ == '__main__':
    main()
