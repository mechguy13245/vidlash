"""Fetch a pinned, data-only MLX snapshot for local VidLash generation."""
import concurrent.futures
import hashlib
import os
from pathlib import Path
import subprocess
import sys

small = "--small" in sys.argv
if small:
    MODEL = "mlx-community/Qwen3-4B-Instruct-2507-4bit"
    REV = "50d427756c6b1b2fe0c0a10f67fbda1fc8e82c1b"
    files = ["added_tokens.json", "chat_template.jinja", "config.json", "generation_config.json",
             "merges.txt", "model.safetensors.index.json", "special_tokens_map.json", "tokenizer.json",
             "tokenizer_config.json", "vocab.json"]
    weights = [("model.safetensors", 2263022417, "2a73c6c248601ab904e035548abd8e6abb65ea27dcb5f342fb0a8910eb44173f")]
else:
    MODEL = "mlx-community/Qwen3.5-9B-4bit"
    REV = "8b2b98c00a6b4d291155e4890773ca8f769aee53"
    files = ["chat_template.jinja", "config.json", "model.safetensors.index.json", "tokenizer.json",
             "tokenizer_config.json", "vocab.json"]
    weights = [
        ("model-00001-of-00002.safetensors", 5349771222, "a68b87558c6ef43f74c2bd63ce7e9092ceddc3101f3def0030774bae5f42aadd"),
        ("model-00002-of-00002.safetensors", 600449850, "b0a770bf8469c7f3f18756a0e0283f1c1174344a83e059a4e483f6af4907352d"),
    ]
root = Path.home() / ".cache" / "vidlash"
folder = root / REV
folder.mkdir(parents=True, exist_ok=True)
url = "https://huggingface.co/" + MODEL + "/resolve/" + REV + "/"

def download(file, target, *args):
    temp = target.with_suffix(target.suffix + ".partial")
    subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location",
                    "--retry", "5", "--retry-all-errors", "--max-time", "240",
                    *args, url + file, "-o", str(temp)], check=True)
    temp.replace(target)

def part(interval):
    name, start, end = interval
    path = folder / (name + "-part-" + str(start))
    if not path.exists() or path.stat().st_size != end - start:
        download(name, path, "--range", f"{start}-{end-1}")
    if path.stat().st_size != end-start:
        raise RuntimeError("Model download size mismatch")
    return path

def install(name, size, checksum):
    print("Checking", name, flush=True)
    final = folder / name
    if final.exists() and final.stat().st_size == size:
        check = hashlib.sha256()
        with final.open("rb") as weights:
            for data in iter(lambda: weights.read(1024*1024), b""):
                check.update(data)
        if check.hexdigest() == checksum:
            return
    chunk = 16*1024*1024
    intervals = [(name, i, min(i+chunk,size)) for i in range(0,size,chunk)]
    tmp = folder / "weights.partial"
    digest = hashlib.sha256()
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool, tmp.open("wb") as out:
        paths = []
        for index, path in enumerate(pool.map(part, intervals)):
            paths.append(path)
            data = path.read_bytes()
            digest.update(data)
            out.write(data)
            if index % 10 == 0:
                print(f"Model download {out.tell() / size:.0%}", flush=True)
    if digest.hexdigest() != checksum:
        raise RuntimeError("Model digest mismatch")
    tmp.replace(final)
    for path in paths:
        path.unlink()

if __name__ == "__main__":
    if sys.platform != "darwin" or os.uname().machine != "arm64":
        sys.exit("MLX requires Apple silicon. Use the local chat endpoint on other hosts.")
    python = root / "venv" / "bin" / "python"
    if not python.exists():
        subprocess.run(["uv", "venv", "--python", "3.12", str(root/"venv")], check=True)
    subprocess.run(["uv", "pip", "install", "--python", str(python), "mlx-lm==0.32.2",
                    "mlx==0.33.0", "transformers==5.27.1"], check=True)
    for file in files:
        if not (folder / file).exists():
            download(file, folder / file)
    for weight in weights:
        install(*weight)
    subprocess.run([str(python), "-I", "-c", "import mlx_lm"], check=True)
    (folder / "ready").touch()
    print("Verified model in", folder)
