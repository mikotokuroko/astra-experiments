"""Author Sable's tileable PBR maps with Blender's bundled NumPy.

Run from the project root with Blender --background --factory-startup --python
blender/scripts/sable_surfaces.py. No downloaded texture inputs.
"""
from pathlib import Path
import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/assets/textures"
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(90217)
clip = lambda field: np.clip(field, 0.0, 1.0)
def grid(size):
    global X, Y, N
    N = size
    Y, X = np.mgrid[0:size,0:size].astype(np.float32) / size

def smooth(t):
    u = clip(t)
    return u*u*(3 - 2*u)

def noise(nx, ny=None, x=None, y=None):
    ny = ny or nx
    x = (X if x is None else x) * nx
    y = (Y if y is None else y) * ny
    a = np.floor(x).astype(np.int32)
    b = np.floor(y).astype(np.int32)
    u,v = smooth(x-a), smooth(y-b)
    p = rng.uniform(-1,1,(ny,nx)).astype(np.float32)
    return ((1-u)*(1-v)*p[b%ny,a%nx]+u*(1-v)*p[b%ny,(a+1)%nx]+
            (1-u)*v*p[(b+1)%ny,a%nx]+u*v*p[(b+1)%ny,(a+1)%nx]).astype(np.float32)

def save(label, values):
    # Blender's Non-Color setting writes numeric samples, including normals,
    # without baking a viewing transform into the texture.
    img = bpy.data.images.new(label, width=N, height=N, alpha=False, float_buffer=False, is_data=True)
    rgba = np.ones((N,N,4),np.float32)
    rgba[:,:,:3] = clip(values if values.ndim==3 else values[...,None])
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = str(OUT / ("sable-"+label+".jpg"))
    img.file_format = "JPEG"
    img.save(quality=97)
    bpy.data.images.remove(img)

def surface(label, rgb, height, roughness, strength):
    du = np.roll(height,1,axis=1) - np.roll(height,-1,axis=1)
    dv = np.roll(height,1,axis=0) - np.roll(height,-1,axis=0)
    normal = np.stack([du*strength,dv*strength,np.ones_like(height)],axis=-1)
    normal /= np.linalg.norm(normal,axis=-1,keepdims=True)
    save(label,rgb)
    save(label+"-n",normal*.5+.5)
    save(label+"-r",roughness)

def scales():
    grid(1024)
    ripple = noise(5)*.55+noise(22)*.28+noise(47)*.13
    grain = noise(110)*.48 + noise(311)*.32 + noise(730)*.24
    x = X + ripple*.013 + noise(170)*.00085
    y = Y + noise(5)*.010 + noise(21)*.003 + grain*.002
    tint = np.zeros_like(X)
    height = np.zeros_like(X)
    gloss = np.zeros_like(X)
    # Asymmetric overlapping articulated scutes, 13 across and 16 rows high.
    cols, rows = 13, 16
    variance = rng.uniform(-1,1,(rows,cols))
    lengths = rng.uniform(.90,1.1,(rows,cols))
    for offset in [-1,0,1]:
        row = np.floor(y*rows).astype(np.int32)+offset
        tx = x*cols - (row%2)*.5
        ix = np.floor(tx).astype(np.int32)
        var = variance[row%rows,ix%cols]
        dx = tx-ix-.5 + var*.018
        dy = (y*rows-row-.3)/lengths[row%rows,ix%cols]
        sx = np.abs(dx*2)
        fall = .91 - .58*sx**1.6 + var*.055
        lip = np.minimum(fall-dy, (1-sx)*.53+.012)
        cut = np.minimum(lip,dy+.66)
        edge = smooth(cut/.078)
        k = np.exp(-dx**2*92)*(.45+.5*smooth(dy+.3))
        rib = .5+.5*np.cos(62*np.abs(dx)-21*dy+4*ripple)
        damage = np.maximum(grain-.32,0.0)
        convex = smooth(1-sx*.98)
        normal = edge*(.34 + .24*convex + .35*k + .14*dy + .047*rib+grain*.13) - damage*.15
        region = np.logical_and(cut>0, normal>height)
        h = np.maximum(height,normal)
        rim = smooth(1-lip/.20)*edge
        luminance = (.58 + .16*convex + .10*var + .07*k + .16*rim+.03*rib +.10*grain)*(.42+.58*edge)
        tint = np.where(region,luminance,tint)
        gloss = np.where(region,.77 - .20*convex -.08*k - .08*rim+.09*var+.14*grain,gloss)
        height=h
    alt = noise(7)*.65+noise(18)*.17+ripple*.28
    body = np.maximum(.28,tint + .11*alt+.035*grain)
    rgb = np.stack([body+.035*alt,body+.015*alt,body-.035*alt],axis=-1)
    surface("scutes",rgb,height+grain*.1,np.where(gloss==0,.89,gloss),5.4)

def membrane():
    grid(1024)
    patch = noise(4)*.56+noise(11)*.30+noise(22)*.15
    dev = noise(11,5)*.04+noise(42,18)*.006+noise(88,42)*.002
    fine = noise(710)*.38+noise(202)*.29+noise(78)*.21
    tension = noise(65,7,X+dev*.39,Y)*.65+noise(230,27,X+dev*.78,Y)*.27
    marks = noise(9,5,X+dev*1.15,Y)
    hair = np.exp(-(marks*28)**2)*smooth(.45+noise(5,8)*1.8)
    def vein(x0,drift,start,end,width):
        path = x0 + drift*(Y-start) + dev*1.42
        dist = np.abs((X-path+.5)%1-.5)
        fading = smooth((Y-start)*13)*smooth((end-Y)*6)
        breadth = np.maximum(.001,width*(1-(Y-start)/(end-start)))
        return np.exp(-(dist/breadth)**2)*fading
    blood = np.zeros_like(X)
    for i in range(8):
        origin=i/8+rng.uniform(-.026,.026)
        drift=rng.uniform(-.22,.22)
        blood += vein(origin,drift,-.04,.98,rng.uniform(.003,.010))
        for j in range(4):
            t = rng.uniform(.08,.64)
            blood += vein(origin+drift*(t+.04),drift+rng.choice([-1,1])*rng.uniform(.21,.49),t-.02,t+.37,.0045)*.72
    blood = clip(blood+hair*.43)
    edge = np.abs(np.sin(X*np.pi))
    wash = .80+.19*patch+.085*tension+.082*fine-.39*blood-.26*(1-edge)**3
    rgb = np.stack([wash+.065*blood,wash-.082*blood,wash-.075*blood-.04*patch],axis=-1)
    height = patch*.25+tension*.24+fine*.115+blood*.20
    surface("patagium",rgb,height,.69+tension*.13+.16*fine,3.6)

def horn():
    grid(512)
    wave = noise(14,6)*.008+noise(39,17)*.002
    rings = noise(7,73)*.4+noise(6,155)*.28
    grain = noise(111,21,X+wave,Y)*.19+noise(54,15,X+wave,Y)*.13+noise(28)*.21+noise(94)*.19+noise(211)*.14
    rough = noise(400)
    wash = .85+.09*rings+.17*grain+.08*rough
    surface("horn",wash,rings*.14+grain*.29+rough*.083,.65+grain*.16+rough*.12,1.6)

def hide():
    grid(512)
    fine = noise(355)
    grain = noise(134)*.65+noise(241)*.38 + fine*.24
    cut = np.exp(-(noise(11,8,X+noise(47)*.015,Y+noise(49)*.014)*22)**2)*smooth(noise(8)+.45)
    seam = noise(9)*.7+noise(22)*.24
    wash = .77 + .13*seam + .13*grain - cut*.18
    surface("hide",wash,grain*.22 + seam*.46-cut*.20,.64+grain*.18+seam*.09,2.0)

def plate():
    grid(512)
    zinc = noise(4)*.67+noise(14)*.37+noise(27)*.22
    pores = noise(127)*.67+noise(249)*.51+noise(421)*.54
    cell = noise(38,43,X+noise(17)*.007,Y+noise(11)*.008)
    crack = np.exp(-(cell*9)**2)*smooth(.25+noise(14)*.95)
    settle = noise(22,15)*.35+noise(120,92)*.41
    wash = .83+.083*zinc+.07*pores+.066*settle-.13*crack
    rgb = np.stack([wash-.044*zinc,wash+.018*zinc,wash+.027*zinc],axis=-1)
    height = .093*pores + .14*zinc + .11*settle - .13*crack
    surface("guard",rgb,height,.61+.14*zinc+.099*pores+crack*.19,1.94)

for task in [scales, membrane, horn, hide, plate]:
    task()
print('Sable surfaces written to',OUT)
