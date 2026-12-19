"""Build the western expedition's overview from the atlas Natural Earth cache."""
import hashlib
import json
import math
from pathlib import Path
import sys
sys.path.insert(0, '.validation/packages')
import shapefile
from shapely.geometry import box, shape
from shapely.ops import unary_union

cache = Path('.validation/dem')
hashes = json.loads(Path('tools/geography/elevations.json').read_text())
bounds = box(-5, -22, 180, 67)

def features(name):
    file = cache / (name + '.zip')
    assert hashlib.sha256(file.read_bytes()).hexdigest() == hashes[file.name]
    with shapefile.Reader(str(file)) as reader:
        for item in reader.iterShapeRecords(bbox=bounds.bounds):
            if name == 'rivers' and item.record['scalerank'] > 6:
                continue
            g = shape(item.shape.__geo_interface__)
            if not g.is_valid:
                g = g.buffer(0)
            yield g.intersection(bounds)

def point(x, y, *_):
    return '%d,%d' % (round((x + 180) * 65536 / 360 - 51200),
                      round((1 - math.asinh(math.tan(math.radians(y))) / math.pi) * 32768 - 24064))

def paths(g):
    if g.is_empty:
        return
    if hasattr(g, 'geoms'):
        for part in g.geoms:
            yield from paths(part)
    elif g.geom_type == 'Polygon':
        if g.area > .06:
            for ring in [g.exterior, *g.interiors]:
                yield from paths(ring)
    elif g.geom_type in ['LineString', 'LinearRing']:
        yield 'M' + ' '.join(point(*p) for p in g.coords) + ('Z' if g.is_closed else '')

def make(name):
    shapes = features(name)
    if name != 'rivers':
        shapes = [unary_union([g for g in shapes if g.area > .06])]
    return ''.join(p for g in shapes for p in paths(g.simplify(.055, preserve_topology=False)))

out = {name: make(name) for name in ['land', 'lakes', 'rivers']}
Path('data/geography/eurasia.json').write_text(json.dumps(out, separators=(',', ':')) + '\n', encoding='utf8')
