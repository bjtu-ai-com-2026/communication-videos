"""Download the original release films and verify SHA-256."""
from pathlib import Path
import hashlib
import json
import urllib.request

root = Path(__file__).resolve().parent
films = json.loads((root / 'films.json').read_text(encoding='utf-8'))
destinations = {
    'astra-duck-radio.mp4': root / 'astra-duck-radio' / 'out' / 'astra-duck-radio.mp4',
    'claude-notebook-full.mp4': root / 'claude-notebook' / 'out' / 'notebook_full.mp4',
}
for film in films:
    destination = destinations[film['name']]
    destination.parent.mkdir(parents=True, exist_ok=True)
    if destination.exists():
        if hashlib.sha256(destination.read_bytes()).hexdigest() == film['sha256']:
            print(f'Already verified: {destination.name}')
            continue
        raise RuntimeError(f'Existing file differs; rename it before downloading: {destination}')
    print(f'Downloading {film["name"]} ...', flush=True)
    temporary = destination.with_suffix('.download')
    urllib.request.urlretrieve(film['download'], temporary)
    if hashlib.sha256(temporary.read_bytes()).hexdigest() != film['sha256']:
        raise RuntimeError(f'Checksum mismatch: {temporary}')
    temporary.rename(destination)
    print(f'Verified: {destination.name}', flush=True)
