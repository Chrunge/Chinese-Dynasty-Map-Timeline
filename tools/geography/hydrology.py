"""Build both sets of geographic assets, reusing geography.py's land and projection."""
import json
from pathlib import Path
from geography import land, path, cache, shapefile, shapely, Polygon, unary_union, shape

data={}
# Interpretive estuary envelopes are clipped against actual land. Keep all
# other stretches identical so a view change does not move unrelated coasts.
envelopes=json.loads(Path('data/geography/coast.json').read_text(encoding='utf8'))
polygons=[]
for name,vertices in envelopes.items():
    poly=Polygon(vertices)
    if not poly.is_valid:raise ValueError(shapely.is_valid_reason(poly))
    assert poly.intersects(land) and poly.intersects(land.boundary)
    polygons.append(poly)
cuts=unary_union(polygons)
data['oldCoast']=path(land.difference(cuts),.005)
data['changed']=path(land.intersection(cuts),.004)
data['oldEdge']=path(cuts.boundary.intersection(land),.003)
data['nowEdge']=path(land.boundary.intersection(cuts),.005)
with shapefile.Reader(str(cache/'rivers.zip')) as rivers:
    records_in_view=[r for r in rivers.iterShapeRecords(bbox=[90,20,125,43])]
    def river_paths(names):
        return ''.join(path(shape(r.shape.__geo_interface__),.005)
                       for r in records_in_view if r.record['name_zh'] in names)
    data['mainRivers']=river_paths(['黄河','长江','金沙江','通天河','沱沱河'])
    # Only borrow the mountain valleys as reference. Downstream paths are hand drawn.
    upper=shapely.box(89,24,111.33,42)
    pieces=[]
    for r in records_in_view:
        name=r.record['name']
        if name in ('Tuotuo','Tongtian','Jinsha','Chang Jiang') or (name=='Huang' and r.shape.bbox[2]<112):
            geom=shape(r.shape.__geo_interface__)
            pieces.append(path(geom.intersection(upper) if name=='Chang Jiang' else geom,.012))
    data['uplands']=''.join(pieces)
    data['tributaries']=river_paths(['淮河','汉水','渭河','汾河','泾河','沁河','湘江','沅水','赣江','岷江','嘉陵江','漳河','海河','永定河','富春江','颍河','北江','東江','西江'])

assert all(data.values())
Path('data/geography/hydrology.json').write_text(json.dumps(data,separators=(',',':'))+'\n',encoding='utf8')
print('Water layers:', {k:len(v) for k,v in data.items()})
