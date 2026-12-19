"""Generate compact projected paths and a city gazetteer for the offline atlas."""
from pathlib import Path
from math import pi,sqrt,sin,cos,asinh,tan
import json,hashlib,sys
sys.path.insert(0,'.validation/packages')
import shapefile,shapely
from shapely.geometry import box, shape, Polygon
from shapely.ops import unary_union,transform
from download import cache,manifest

for name,digest in json.loads(manifest.read_text()).items():
    assert hashlib.sha256((cache/name).read_bytes()).hexdigest()==digest,name

def project(x,y):
    return round((x+180)*65536/360-51200),round((1-asinh(tan(y*pi/180))/pi)*32768-24064)

# Approximate inverse GCJ-02 offset for the DataV index. Natural Earth uses WGS84.
def unshift(lon,lat):
    x,y=lon-105,lat-35
    a=lat*pi/180
    m=1-0.006693421622965943*sin(a)**2
    common=(20*sin(6*x*pi)+20*sin(2*x*pi))*2/3
    dx=300+x+2*y+.1*x*x+.1*x*y+.1*sqrt(abs(x))+common
    dx+=(20*sin(x*pi)+40*sin(x*pi/3)+150*sin(x*pi/12)+300*sin(x*pi/30))*2/3
    dy=-100+2*x+3*y+.2*y*y+.1*x*y+.2*sqrt(abs(x))+common
    dy+=(20*sin(y*pi)+40*sin(y*pi/3)+160*sin(y*pi/12)+320*sin(y*pi/30))*2/3
    return lon-dx*180*sqrt(m)/(6378245*cos(a)*pi),lat-dy*180*m**1.5/(6378245*(1-.006693421622965943)*pi)

def parts(geom):
    if geom.is_empty:return
    if hasattr(geom,'geoms'):
        for g in geom.geoms:yield from parts(g)
    else:yield geom

def path(geo,tolerance=.007):
    chunks=[]
    for g in parts(geo.simplify(tolerance,preserve_topology=False)):
        if g.geom_type=='Polygon':
            lines=[g.exterior,*g.interiors]
        elif g.geom_type in ('LineString','LinearRing'):lines=[g]
        else:continue
        for line in lines:
            points=[]
            for xy in line.coords:
                p=project(*xy[:2])
                if not points or points[-1]!=p:points.append(p)
            if len(points)<2:continue
            chunks.append('M'+' '.join('%d,%d'%p for p in points)+('Z' if line.is_closed else ''))
    return ''.join(chunks)

bounds=box(33,-22,180,67)
def natural(name,area):
    polygons=[]
    with shapefile.Reader(str(cache/(name+'.zip'))) as reader:
        for feature in reader.iterShapes(bbox=bounds.bounds):
            geom=shape(feature.__geo_interface__)
            for poly in parts(geom):
                if poly.area>area and bounds.intersects(poly):
                    polygons.append(poly if poly.is_valid else poly.buffer(0))
    return unary_union(polygons).intersection(bounds)

def records(name):return json.loads((cache/(name+'.json')).read_bytes())['features']
def short(name):
    for suffix in ['特别行政区','维吾尔自治区','回族自治区','壮族自治区','自治区','省','市']:
        if name.endswith(suffix):return name[:-len(suffix)]
    return name
data={}
land=natural('land',.00032)
data['coast']=path(land,.005)
data['lakes']=path(natural('lakes',.003),.007)
provinces={}
capitals=[]
polys=[]
# Province labels are placed manually to avoid narrow peninsulas and city centres.
anchors=[[116.4,40.3],[117.5,39.3],[115,38.8],[112.25,37.55],[111.2,42.3],
 [122.65,41.32],[126.4,43.25],[128.2,47.75],[121.5,31.3],[119.5,33.15],
 [120.25,28.93],[117,32],[118.35,26.3],[115.7,27.75],[118.3,36.3],
 [113.7,33.9],[112.1,30.9],[111.6,27.45],[113.5,23.75],[108.5,23.8],
 [109.75,19.1],[107.65,29.98],[102.9,30.7],[106.6,26.9],[101.5,24.8],
 [88.1,31.4],[109.15,35.45],[103.25,36.5],[96.2,35.6],[106.1,37.25],
 [85.4,41.7],[120.96,23.65],[114.17,22.32],[113.55,22.19]]
names=[]
for item in records('provinces'):
    p=item['properties']
    if not p['name']:
        data['maritime']=path(shape(item['geometry']),.002)
        continue
    name=short(p['name'])
    names.append(name)
    provinces[p['adcode']//10000]=name
    poly=transform(unshift,shape(item['geometry'])).buffer(0)
    if name=='海南':
        data['reefs']=[project(g.centroid.x,g.centroid.y) for g in parts(poly) if g.centroid.y<18]
    polys.append(poly)
    capitals.append(unshift(*p['center']))
assert len(names)==len(anchors)==34
data['provinces']=[[name,*xy] for name,xy in zip(names,anchors)]
country=unary_union(polys)
# Keep a single coast even where the two data sets use different generalisations.
inner=unary_union([p.boundary for p in polys]).difference(country.boundary)
data['divisions']=path(shapely.line_merge(inner),.008)
data['country']=path(country,.012)
data['frontier']=path(country.boundary.intersection(land.buffer(-.048)),.005)
cities=[]
def city(name,xy,province,importance):
    cities.append([name,round(xy[0],4),round(xy[1],4),province,importance])
for item in records('cities'):
    p=item['properties']
    if p.get('level')!='city':continue
    xy=unshift(*p['center'])
    idx=p['adcode']//10000
    provincial=any(abs(xy[0]-a)<.25 and abs(xy[1]-b)<.25 for a,b in capitals)
    city(short(p['name']),xy,provinces[idx],1 if provincial else 2)
for name in ['北京','天津','上海','重庆','香港','澳门']:
    city(name,capitals[names.index(name)],name,1)
for name,x,y in [('台北',121.5654,25.033),('高雄',120.30,22.63),('台中',120.67,24.15)]:
    city(name,[x,y],'台湾',1 if name=='台北' else 2)
for filename in json.loads(manifest.read_text()):
    if filename.endswith('.json') and filename[:-5].isdigit():
        for record in records(filename[:-5]):
            p=record['properties']
            if p.get('center') and p.get('name'):
                city(p['name'],unshift(*p['center']),provinces[int(filename[:2])],3)
data['cities']=sorted(cities,key=lambda c:c[-1])
for k,v in data.items():print(k,len(v))
Path('data/geography/geography.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
