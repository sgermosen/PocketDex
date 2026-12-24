"""Prints small copies of the pictures in smoke/ into the log, for reviewers (and agents) who cannot download artifacts."""
import base64
import glob
import io

from PIL import Image

for path in sorted(glob.glob("smoke/*.png")):
    picture = Image.open(path).convert("RGB")
    picture.thumbnail((400, 900))
    out = io.BytesIO()
    picture.save(out, "JPEG", quality=50)
    text = base64.b64encode(out.getvalue()).decode()
    print(f"PICTURE {path}")
    for start in range(0, len(text), 180):
        print(f"P|{text[start:start + 180]}")
