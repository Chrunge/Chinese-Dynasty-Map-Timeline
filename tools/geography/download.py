"""Download and verify the layers used in the offline map."""
from pathlib import Path
import concurrent.futures, urllib.request, time, hashlib, json
cache = Path('.validation/dem')
cache.mkdir(exist_ok=True, parents=True)
manifest = Path('tools/geography/elevations.json')
known = json.loads(manifest.read_text()) if manifest.exists() else {}

def fetch(item):
    name,url=item
    path = cache/name
    for retry in range(4):
        try:
            if path.exists():
                raw = path.read_bytes()
            else:
                with urllib.request.urlopen(url,timeout=50) as response:
                    raw = response.read()
            if name.endswith('.tif') and not raw.startswith(b'II*'):
                raise ValueError('Unexpected file')
            digest = hashlib.sha256(raw).hexdigest()
            if name in known and digest != known[name]:
                raise RuntimeError(f'Grid {name} changed, review before rebuilding')
            if not path.exists():path.write_bytes(raw)
            return name,digest
        except OSError as exc:
            if retry == 3:
                print(name,exc,flush=True)
                return name,None
            time.sleep(retry+1)

def grid(z,x,y):
    return f'{x}-{y}.tif',f'https://elevation-tiles-prod.s3.amazonaws.com/geotiff/{z}/{x}/{y}.tif'

if __name__ == '__main__':
    tiles = [('rivers.zip','https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_rivers_lake_centerlines.zip'),
             ('land.zip','https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_land.zip'),
             ('lakes.zip','https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_lakes.zip'),
             ('provinces.json','https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json'),
             ('cities.json','https://geo.datav.aliyun.com/areas_v3/bound/100000_full_city.json')]
    codes=[140100,140400,140500,140800,141000,320200,320300,330600,370300,370400,
           370800,370900,371100,371500,371700,410100,410200,410300,410500,410600,
           410700,410800,410900,411000,411400,411600,411700,421000,610100,610300]
    tiles += [(f'{code}.json',f'https://geo.datav.aliyun.com/areas_v3/bound/{code}_full.json') for code in codes]
    tiles += [grid(7,x,y) for x in range(100,109) for y in range(47,55)]
    tiles += [grid(5,x,y) for x in range(19,32) for y in range(8,18)]
    tiles += [grid(8,x,y) for x in range(206,213) for y in range(99,104)]
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        result = dict(pool.map(fetch, tiles))
    print('Verified',sum(bool(k) for k in result.values()),'files')
    if all(result.values()):manifest.write_text(json.dumps(result,indent=2)+'\n')
