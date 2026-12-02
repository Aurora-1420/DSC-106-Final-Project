"""
Downloads Lake Oroville satellite images (NASA MODIS true color) for the website's "Downstream" section.

Run from your project folder:
    pip3 install requests pillow numpy
    python3 get_oroville_images.py

Saves images/oroville_<date>.jpg. For each date it tries nearby days and keeps the least cloudy one.
"""
import io, os, re, time, datetime as dt
import numpy as np, requests
from PIL import Image

WMS = "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi"
ORO = (39.45, -121.62, 39.85, -121.22)   # lat_min, lon_min, lat_max, lon_max (WMS 1.3.0 order)
TARGETS = ["2014-09-01", "2015-09-01", "2017-06-01", "2019-06-01",
           "2021-09-01", "2022-09-01", "2023-06-01", "2024-06-01"]
LAYERS = ["MODIS_Terra_CorrectedReflectance_TrueColor", "MODIS_Aqua_CorrectedReflectance_TrueColor"]
OUT = "images"
os.makedirs(OUT, exist_ok=True)


def fetch(layer, date):
    params = dict(SERVICE="WMS", REQUEST="GetMap", VERSION="1.3.0", LAYERS=layer, STYLES="",
                  CRS="EPSG:4326", BBOX=",".join(map(str, ORO)), WIDTH=600, HEIGHT=600,
                  FORMAT="image/jpeg", TIME=date)
    for attempt in range(3):
        try:
            r = requests.get(WMS, params=params, timeout=90)
            if r.ok and r.headers.get("content-type", "").startswith("image"):
                return Image.open(io.BytesIO(r.content)).convert("RGB")
            msg = re.findall(r"<ServiceException[^>]*>(.*?)</ServiceException>", r.text, re.S)
            err = msg[0].strip() if msg else r.text[:300]
        except Exception as e:
            err = repr(e)
        time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"{layer} {date}: {err}")


def cloudiness(img):
    a = np.asarray(img).astype(float)
    return (a.min(axis=2) > 200).mean()   # share of very bright (white) pixels ~ clouds


def is_blank(img):
    a = np.asarray(img)
    return a.std() < 3                    # a flat single-color image means no data for that day


for target in TARGETS:
    t = dt.date.fromisoformat(target)
    best = None
    for off in [0, 1, -1, 2, -2, 3, -3, 5, -5, 7, -7]:
        d = (t + dt.timedelta(days=off)).isoformat()
        for layer in LAYERS:
            try:
                img = fetch(layer, d)
            except Exception as e:
                print("  skip:", e)
                continue
            if is_blank(img):
                continue
            c = cloudiness(img)
            if best is None or c < best[0]:
                best = (c, d, img)
        if best and best[0] < 0.02:       # clear enough, stop searching
            break
    if best:
        path = os.path.join(OUT, f"oroville_{target}.jpg")
        best[2].save(path, quality=90)
        print(f"{target}: saved {path} (used {best[1]}, cloud share {best[0]:.1%})")
    else:
        print(f"{target}: no usable image found")

print("\nDone. Open the images/ folder and check none are cloudy before pushing.")
