"""Render a north-up Mercator hypsometric relief from AWS Open Data terrain heights."""
from pathlib import Path
import sys
sys.path.insert(0, '.validation/packages')
import numpy as np
from PIL import Image
from download import cache
import json, hashlib

manifest = json.loads(Path('tools/geography/elevations.json').read_text())
def heights(x,y):
    tile=cache/f'{x}-{y}.tif'
    if hashlib.sha256(tile.read_bytes()).hexdigest()!=manifest[tile.name]:
        raise ValueError(tile)
    return np.asarray(Image.open(tile),dtype=np.float32)

def render(x0,x1,y0,y1,scale,name):
    z=np.block([[heights(x,y) for x in range(x0,x1)] for y in range(y0,y1)])
    height,width=z.shape
    z=np.maximum(z,0)
    def shade(grid,step):
        rows,cols=height//step,width//step
        grid=grid.reshape(rows,step,cols,step).mean(axis=(1,3)) if step>1 else grid
        dy,dx=np.gradient(grid,step)
        # Northwest illumination and a low-amplitude fill from the north.
        light=(dy*0.67+dx*0.75)/np.sqrt(dx*dx+dy*dy+(80*scale)**2)
        if step==1:return light
        return np.asarray(Image.fromarray(light).resize((width,height),Image.Resampling.BICUBIC))
    sh=shade(z,1)*.58+shade(z,4)*.29+shade(z,8)*.13
    # Keep the alluvial plains warm and open. Slow broad ridges use darker mineral tones.
    stops=[0,80,250,550,1100,1800,3500,5500]
    colors=[[248,242,221],[246,239,216],[235,231,206],[206,214,189],[177,195,174],[155,175,160],[184,166,139],[234,226,207]]
    rgb=np.zeros((height,width,3),dtype=np.uint8)
    noise=np.random.default_rng(632).normal(0,1,(height,width)).astype(np.float32)
    for i,c in enumerate(zip(*colors)):
        v=np.interp(z,stops,c).astype(np.float32)
        v+=sh*[92,87,81][i]
        rgb[:,:,i]=np.clip(v+noise,0,255)
    
    out=Path('data/geography')/name
    Image.fromarray(rgb).save(out,quality=83 if scale==4 else 87,method=4)
    print(out,width,height,out.stat().st_size,flush=True)

def previews():
    for name, target, size in [('overview','national-map',(2496,1920)),('relief','region',(2016,1792))]:
        with Image.open(Path('data/geography')/(name+'.webp')) as source:
            out=Path('data/geography')/(target+'.webp')
            source.resize(size,Image.Resampling.LANCZOS).save(out,quality=79,method=5)
            print(out,*size,out.stat().st_size)

if __name__=='__main__':
    render(19,32,8,18,4,'overview.webp')
    render(100,109,47,55,1,'relief.webp')
    render(206,213,99,104,.5,'central.webp')
    previews()
