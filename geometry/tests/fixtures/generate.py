"""Regenerates geodesy-reference.json from pyproj (PROJ and GeographicLib). Needs: pip install pyproj"""
import json, random
from pathlib import Path
from pyproj import Geod, Transformer

random.seed(7)
utm, ecef, area, dest, merc = [], [], [], [], []
to_ecef = Transformer.from_crs("EPSG:4979", "EPSG:4978", always_xy=True)
to_web = Transformer.from_crs("EPSG:4326", "EPSG:3857", always_xy=True)
sphere = Geod(a=6371008.8, f=0)
points = [[4.35, 50.85], [5.0, 60.0], [10.0, 75.0], [-70.6, -33.4], [179.5, 0.0], [-179.5, -79.0], [3.0, 84.0]]
points += [[random.uniform(-180, 180), random.uniform(-79, 83)] for _ in range(60)]
for lon, lat in points:
    zone = int((lon + 180) // 6) + 1
    if 56 <= lat < 64 and 3 <= lon < 12: zone = 32
    if 72 <= lat < 84 and 0 <= lon < 42: zone = 31 if lon < 9 else 33 if lon < 21 else 35 if lon < 33 else 37
    code = (32600 if lat >= 0 else 32700) + zone
    e, n = Transformer.from_crs("EPSG:4326", f"EPSG:{code}", always_xy=True).transform(lon, lat)
    utm.append({"point": [lon, lat], "zone": zone, "easting": e, "northing": n})
    h = random.uniform(-100, 9000)
    ecef.append({"point": [lon, lat], "height": h, "xyz": list(to_ecef.transform(lon, lat, h))})
    merc.append({"point": [lon, lat], "xy": list(to_web.transform(lon, lat))}) if abs(lat) < 85 else None
    bearing, distance = random.uniform(0, 360), random.uniform(1, 5_000_000)
    lon2, lat2, _ = sphere.fwd(lon, lat, bearing, distance)
    dest.append({"point": [lon, lat], "bearing": bearing, "distance": distance, "end": [lon2, lat2]})
rings = [[[0, 0], [10, 0], [10, 10], [0, 10]], [[170, -5], [-170, -5], [-170, 5], [170, 5]],
         [[0, 80], [90, 80], [180, 80], [-90, 80]], [[0, -70], [120, -70], [-120, -70]], [[4, 50], [5, 50], [4.5, 51]]]
for ring in rings:
    a, _ = sphere.polygon_area_perimeter([p[0] for p in ring], [p[1] for p in ring])
    area.append({"ring": ring, "area": abs(a)})
Path(__file__).with_name("geodesy-reference.json").write_text(json.dumps({"utm": utm, "ecef": ecef, "area": area, "destination": dest, "webMercator": merc}))
