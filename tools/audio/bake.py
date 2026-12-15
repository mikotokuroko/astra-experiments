"""Render the original mono sample bank. Only NumPy and the Python stdlib are used.

Run with the Python interpreter included with Blender or with local NumPy.
All input to this score and Foley session is procedural. No recordings are read.
"""
from pathlib import Path
import wave
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SR = 24000
TAU = np.pi * 2
rng = np.random.default_rng(901883)
rand = rng.uniform
atlas = []
info = {}
cursor = 0


def track(seconds):
    return np.arange(round(seconds * SR)) / SR


def note(midi):
    return 440 * 2 ** ((midi-69)/12)


def unit(x):
    return x / (x.std() or 1)


def ph(f):
    return np.cumsum(f) * TAU / SR


def env(t, points):
    return np.interp(t, *np.asarray(points).T)


def wobble(t, rate):
    """Smooth fluctuations at a given number of random control points per second."""
    tt = t * rate
    i = tt.astype(int)
    w = (tt - i) * (np.pi/2)
    a = rng.standard_normal(i[-1] + 2)
    return a[i] * np.cos(w)**2 + a[i+1] * np.sin(w)**2


def band(t, lo, hi, q=3):
    """Resonance-free, band-limited noise. The loop boundary is phase continuous."""
    f = np.fft.rfftfreq(len(t), 1/SR)
    curve = 1 / np.sqrt((1 + (lo/(0.005+f))**(2*q)) * (1 + (f/hi)**(2*q)))
    curve[0] = 0
    return unit(np.fft.irfft(np.fft.rfft(rng.standard_normal(len(t))) * curve, len(t)))


def resonate(v, modes):
    """Excite a bank of independently damped body resonances."""
    freq = np.fft.rfftfreq(len(v),1/SR)
    curve = np.zeros_like(freq)
    for center, width, weight in modes:
        curve += weight / (1+((freq-center)/width)**2)
    curve *= freq/np.hypot(freq,48)
    return unit(np.fft.irfft(np.fft.rfft(v) * curve, len(v)))


def modal(t, freq, ratios, tail=1, attack=.001):
    s = 0.
    for ratio, mag, decay in ratios:
        if freq*ratio < .48*SR:
            s = s + mag * np.sin(TAU*t*ratio*freq + rand(0,TAU)) * np.exp(-t/(decay*tail))
    return s * (1 - np.exp(-t/attack))


def pulse(t, start, decay, attack=.004):
    u = np.maximum(0, t-start)
    return (1-np.exp(-u/attack)) * np.exp(-u/decay)


def put(name, signal, loop=False):
    global cursor
    assert name not in info
    x = signal.copy()
    if loop:
        # Splice the last 320 ms into the beginning with constant-power fades.
        k = int(.32*SR)
        phase = np.linspace(0,np.pi/2,k)
        x[:k] = x[:k]*np.sin(phase) + x[-k:]*np.cos(phase)
        x = x[:-k]
    else:
        x[:16] *= np.linspace(0,1,16)
        n = min(len(x)//5, round(.06*SR))
        x[-n:] *= np.linspace(1,0,n)
    x = x / max(abs(x))
    assert np.isfinite(x).all()
    atlas.append(np.round(x * 29000).astype('<i2'))
    info[name] = [round(cursor/SR,6), round(len(x)/SR,6)]
    pad = 240
    atlas.append(np.zeros(pad, dtype='<i2'))
    cursor += len(x) + pad
    print(f'{name:<12} {len(x)/SR:5.2f}s, {20*np.log10(np.sqrt((x*x).mean())):6.1f} dB crest')


def landscape():
    t = track(9.32)
    broad = band(t,42,185) + .58*band(t,115,295) + .21*band(t,202,630)
    whistles = band(t,512,550,20)*.08 + band(t,260,290,15)*.09 + .06*band(t,950,2100)
    put('valley', broad * (1+.13*wobble(t,.72)) + whistles*(1+.6*wobble(t,.28)), True)
    t = track(7.82)
    air = band(t,76,265) + .64*band(t,190,690) + .37*band(t,640,2000) + .13*band(t,1700,5800)
    put('rush', air*(1+.14*wobble(t,3)) + .28*band(t,42,82)*(1+.22*wobble(t,8)), True)
    t = track(8.32)
    water = .57*band(t,185,570) + .43*band(t,520,1950) + .26*band(t,1480,6800)
    for _ in range(80):
        onset = rand(.05,t[-1])
        f = rand(450,3400)
        u = np.maximum(0,t-onset)
        water += rand(.28,1.4) * np.sin(TAU*f*(u+1.4*u*u))*pulse(t,onset,rand(.008,.065))
    put('water',water*(.86+.23*wobble(t,1.25)),True)
    t = track(6.32)
    flame = band(t,52,330)*(.8+.19*wobble(t,7)) + .11*band(t,700,5800)
    for _ in range(26):
        a=rand(0,t[-1])
        flame += pulse(t,a,rand(.012,.07),.0004)*rand(.35,1.5) * band(t,rand(170,620),rand(800,3600))
    put('embers', flame, True)
    t = track(7.32)
    cave = .72*band(t,39,110) + .28*band(t,155,360) + .10*band(t,610,990)
    cave += .19*np.sin(TAU*t*73.4 + .23*wobble(t,.52)) + .12*np.cos(TAU*t*110.25)
    put('stone',cave,True)
    t = track(7.5)
    thunder = band(t,31,76) + .72*band(t,65,151) + .37*band(t,112,275)
    roll = np.zeros_like(t)
    for a, width, amp in ((.01,.42,.9),(.34,.3,.62),(.48,.66,1.15),(1.38,.48,.9),
                          (2.22,.97,.8),(2.51,.84,.32),(3.65,.87,.5),(4.63,1.08,.27)):
        roll += amp*pulse(t,a,width,.048)
    thunder = thunder * roll*(1+.114*wobble(t,6))
    thunder += (band(t,145,430)+.58*band(t,310,1470)) * (.41*pulse(t,.02,.16)+.27*pulse(t,.56,.25))
    put('thunder',np.tanh(thunder*.255))
    t = track(.62)
    ripple = np.sin(ph(1680+580*(1-np.exp(-t/.019)))) * np.exp(-t/.019)
    ripple += .35 * np.sin(ph(836+370*(1-np.exp(-t/.05)))) * pulse(t,.018,.027)
    splash = .35*band(t,1350,6560)*pulse(t,0,.016,.0007)
    splash += .17*band(t,730,2640)*pulse(t,.026,.045,.006)
    put('drop',ripple+splash)
    t = track(.7)
    f = env(t,[(0,372),(.1,488),(.27,417),(.6,274)])*(1+.022*wobble(t,49))
    caw = sum(np.sin(i*ph(f))*m for i,m in enumerate([0,.2,.6,1,.51,.29,.16,.072]))
    caw *= .81+.13*wobble(t,38)+.12*band(t,100,250)
    put('rook',(caw+.39*band(t,740,2440))*pulse(t,.002,.29,.049)*(1-env(t,[(.28,0),(.52,1)])))


def dragon():
    # Different resonant cavities for open throat, palate and nostrils.
    for name, base, length, energy in [('breath',19,2.36,.25), ('croon',26,3.24,.82),
                                        ('cry',37,3.89,1.46)]:
        t = track(length)
        x = t/length
        amp = env(x,[(0,0),(.03,.31),(.11,.76),(.29,1),(.44,.74),(.63,.39),(.82,.21),(1,0)])
        # Two vocal folds lock and slip as pressure drops. Individual pulses
        # vary in width and shape and feed the pharynx and the resonant sac.
        stretch = env(x,[(0,.88),(.08,1.22),(.19,1.1),(.26,1.18),(.57,.78),(.75,.91),(1,.54)])
        freq = base * stretch * (1+.068*wobble(t,11)+.033*wobble(t,31))
        phase = ph(freq)
        folds = np.exp((np.cos(phase)-1)*53) + .57*np.exp((np.cos(phase*.496)-1)*116)
        folds *= .85+.151*wobble(t,33)+.12*wobble(t,129)
        folds = np.tanh(folds*2.45)+.022*band(t,67,1760)
        chest = resonate(folds,[(72,37,.71),(124,27,1),(212,39,.39),(343,64,.12),(810,96,.03)])
        throat = resonate(folds,[(94,40,.4),(183,39,.67),(318,44,1),(530,71,.51),
                                 (982,134,.19),(1360,183,.12),(2220,174,.061)])
        rasp = np.tanh((.78*chest+.28*throat)*1.78) * (.79+.32*wobble(t,14))
        gape = env(x,[(0,.14),(.14,.43),(.33,.81),(.61,.25),(.71,.52),(1,.05)])
        mouth = .72*band(t,56,168)+.58*band(t,173,325)+.4*band(t,402,629)
        nostril = .27*band(t,686,1150)+.18*band(t,1350,2310)+.085*band(t,2750,5300)
        air = (.44*mouth + nostril*(.63+.24*wobble(t,7))) * (.86 - .28*energy)
        growl = energy * ((1-.55*gape)*rasp + throat*gape*.8*energy)
        snort = pulse(t,.15,.19,.086) + .7*pulse(t,1.34,.41,.078)
        voice = .76*np.sin(phase*4)+.44*np.sin(phase*7.019)+.23*np.sin(phase*9.007)+.13*np.sin(phase*16)+.071*np.sin(phase*35.08)
        doubled = np.tanh(voice*(1.11+.26*wobble(t,10))) * (.79+.24*wobble(t,32))
        result = (air+growl + doubled*energy*.79)*(1+.087*wobble(t,5)) + snort*nostril*.38
        if name == 'cry':
            reed = env(x,[(0,112),(.079,152),(.12,170),(.19,211),(.28,176),(.35,136),(.49,106),(.77,71),(1,66)])
            reed = ph(reed*(1+.055*wobble(t,22)+.062*wobble(t,43)+.038*np.sin(TAU*t*8)))
            horn = .4*np.sin(reed) + .7*np.sin(2*reed) + .25*np.sin(3.07*reed)+.21*np.sin(4.01*reed)+.133*np.sin(7.037*reed)
            horn = np.tanh(horn*(1.36+.34*wobble(t,16))) * (.78+.29*np.sin(phase*.71))
            result += horn*1.72*env(x,[(0,0),(.082,.4),(.181,1),(.348,.79),(.59,.05),(1,0)])
        put(name,result * amp)
    for i in range(2):
        t = track(1.18)
        slap = .65*band(t,48,114) + .37*band(t,91,245)
        cloth = band(t,191,590)*.29+band(t,560,2010)*.13+band(t,2100,6200)*.04
        gust = band(t,76,340)*.61+band(t,330,780)*.25+band(t,600,2900)*.12
        burst = slap*pulse(t,.105,.19,.048) + .52*cloth*pulse(t,.14,.072,.014)
        burst += cloth * (.59*pulse(t,.083,.039)+.46*pulse(t,.24,.071))
        burst += gust*(1+.1*wobble(t,18))*pulse(t,0,.29,.089)
        for a in (.146,.207,.267):
            burst += .11*band(t,490,1820)*pulse(t,a+rand(-.02,.02),.033,.0007)
        put('wing'+str(i), burst)
    t = track(.93)
    chest = band(t,37,98)+.45*band(t,130,340)
    stone = band(t,302,940)+.41*band(t,830,2910)
    grain = sum(pulse(t,rand(.06,.31),rand(.004,.039),.0005) for _ in range(17))
    put('weight', chest*(pulse(t,0,.21)+.57*pulse(t,.12,.13)) +
        stone*(.42*pulse(t,0,.05)+.47*pulse(t,.129,.07)+.103*grain))


def foley():
    for i in range(5):
        t = track(.45)
        heel = pulse(t,.015,.038,.0032)
        ball = pulse(t,rand(.078,.117),rand(.035,.064),.009)
        scuff = sum(pulse(t,rand(.018,.193),rand(.003,.015),.0003) for _ in range(29))
        sole = band(t,111,201)+.38*band(t,250,565)
        grit = band(t,712,1340)+.49*band(t,1360,4800)
        boot = modal(np.maximum(0,t-.014),rand(111,139),[(1,1.03,.042),(1.61,.49,.038),(2.97,.39,.031),(6.3,.26,.016)])
        click=modal(np.maximum(0,t-.013),rand(406,553),[(1,.45,.014),(1.61,.57,.011),(2.14,.46,.021),(3.78,.31,.012)])
        put('step'+str(i), boot*.55 + click*.46 + sole*(.24*heel+.145*ball) + grit*(.097*heel+.05*ball+.028*scuff))
    t = track(.66)
    creak = np.zeros_like(t)
    for a in (.008,.17,.296):
        pitch = rand(145,285)*(.88+.29*wobble(t,15)+.074*wobble(t,78))
        squeak = .18*np.sin(ph(pitch))+.16*np.sin(ph(pitch*2.04))+.071*np.sin(ph(pitch*3.06))
        creak += pulse(t,a,.092,.017)*(squeak+.32*band(t,210,710)+.15*band(t,500,1660)+.071*band(t,2030,3800))
    put('strap',creak*(1+.36*wobble(t,52)))
    t = track(.69)
    crinkle = sum(pulse(t,rand(.015,.426),rand(.005,.026),.0004) for _ in range(58))
    page = (.24*band(t,390,1040)+.32*band(t,1040,5600)+.22*band(t,2120,8700))
    put('vellum',page*(.16*crinkle + .66*pulse(t,.027,.16,.063)+.84*pulse(t,.317,.075)))
    t=track(.85)
    clink = 0.
    for a in (0,.011,.032,.058,.072,.114,.129,.182,.231,.277,.323,.401):
        u = np.clip(t-a,0,None)
        level = rand(.38,1)*np.exp(-a/.275)
        clink += level*modal(u,rand(980,1680),[(1,.31,.064),(1.79,.49,.043),(2.62,.33,.029),(4.29,.16,.024)])
        clink += band(t,700,4900)*pulse(t,a,.014,.0007)*.76*level
    put('chain',clink)
    t = track(.63)
    click = modal(t,211,[(1,.61,.039),(1.64,.67,.047),(3.34,.72,.027),(6.29,.29,.038),(7.34,.2,.033)])
    click += band(t,730,3900)*.81*pulse(t,.001,.016,.0004)
    click += band(t,143,560)*.47*pulse(t,.042,.078)
    put('latch',click)
    t = track(2.89)
    gears = 0.
    rumble = band(t,38,140) + .51*band(t,170,310) + .16*band(t,480,1340)
    for a in np.cumsum(rand(.19,.29,8))+.09:
        gears += pulse(t,a,.059,.005)*.15*(band(t,121,390)+.94*band(t,520,1030)+.68*band(t,1600,3400))
        gears += pulse(t,a+.051,.029,.001)*.128*band(t,570,2440)
    bearing = np.sin(ph(78 + env(t,[(0,0),(.67,33),(1.89,29),(2.37,-23)])+2*wobble(t,7)))
    grit = resonate(np.tanh(.86*band(t,63,123)),[(175,17,1),(436,45,.31),(690,87,.11)])
    put('hoist', (.27*rumble + .053*bearing + .095*grit + gears)*env(t,[(0,0),(.14,1),(2.21,1),(2.59,0)]))


def bronze():
    # A flared bronze bell is inharmonic: hum, prime, tierce, quint, nominal,
    # plus split modes caused by wear of the lip.
    t = track(12)
    partials = [(0.499,.32,4.1),(0.5015,.14,3.71),(1,.79,3.13),(1.006,.34,2.49),
                (1.1982,.63,3.12),(1.504,.36,1.85),(2.004,.86,2.92),(2.011,.36,2.46),
                (2.527,.36,1.24),(2.985,.32,1.79),(3.397,.22,1.43),(4.218,.52,1.31),
                (4.228,.34,.97),(5.16,.37,.96),(6.195,.33,.79),(7.112,.28,.72),(8.7,.22,.56),
                (10.38,.21,.36),(14.68,.13,.29),(20.62,.113,.2),(26.28,.106,.11)]
    bell = modal(t,note(50),partials,attack=.0045)
    strike = band(t,120,670)+.56*band(t,700,2440)+.14*band(t,2100,6500)
    put('bell',bell+strike*1.03*pulse(t,.001,.043,.0007))
    t = track(3.77)
    tiny = [(1,.74,1.08),(1.006,.43,.88),(2.002,.53,.6),(3.145,.16,.31),
            (4.384,.2,.175),(5.426,.25,.26),(7.19,.12,.133),(9.11,.12,.13)]
    put('glass',modal(t,note(74),tiny,attack=.006)+.075*band(t,810,3900)*np.exp(-t/.039))
    t = track(3.21)
    held = modal(t,note(62),[(1,.8,2.51),(1.49,.23,1.94),(2.01,.42,2.1),(3.96,.14,1.73),
                             (5.03,.12,2.03),(8.01,.119,1.38),(10.14,.13,1.65)],attack=.8)
    put('bloom',(held+.052*band(t,1040,2400))*env(t,[(0,0),(1.34,.29),(2.32,1),(2.51,.69),(3.21,0)]))


def strings():
    # Virtual bowed gut strings, lightly out of tune within each desk.
    # Irregular friction, a gradual change of bow and instrument-body resonances.
    for midi in [38,50,57,65,74]:
        t=track(7.5)
        f=note(midi)
        desk=np.zeros_like(t)
        hump = env(t,[(0,.13),(.31,.86),(1.71,.67),(3.01,.89),(3.81,.53),(4.33,.84),(6.81,.71),(7.5,.61)])
        for player in range(3):
            vibrato = np.sin(ph(4.65+rand(-.39,.45)+.18*wobble(t,1.14)))
            detune = rand(-.0031,.0031)+.00083*wobble(t,2.43)+.00044*wobble(t,22.3)
            detune += (.0026+.00074*wobble(t,1.15))*vibrato * (1-np.exp(-t/.63))
            angle = ph(f*(1 + detune + .007*np.exp(-t/.106)))
            source=0.
            for i in range(1,min(38,round(6600/f))):
                hz=f*i
                broad = .56 + .71*np.exp(-((hz-233)/95)**2) + .86*np.exp(-((hz-511)/165)**2)
                bridge = 1.14*np.exp(-((hz-2440)/820)**2)
                gain=(broad+bridge)*rand(.69,1.18)/(i**1.21)
                contact = 1+.068*wobble(t,8)+.035*wobble(t,21)
                source = source + gain*np.sin(angle*i*(1+.0000019*i*i)+rand(0,TAU))*contact
            scuff=band(t,400,2400)*.022+band(t,2300,4800)*.007
            desk += ((source+scuff)*(1+.089*wobble(t,1.2))*(1-np.exp(-t/rand(.087,.289))))
        put(f'bow{midi}',desk*hump)
    t = track(6.9)
    choir=0.
    for _ in range(5):
        drift = .0042*np.sin(ph(4.96 + .3*wobble(t,.94)))+.0031*wobble(t,1.81)
        angle=ph(note(62)*(1+drift+rand(-.003,.003)))
        mouth=rand(.91,1.12)
        for n in range(1,12):
            hz=note(62)*n
            level=1.43*np.exp(-((hz-458*mouth)/210)**2) + .61*np.exp(-((hz-840*mouth)/146)**2)
            level+=.17*np.exp(-((hz-2280*mouth)/200)**2)
            choir += level/n*np.sin(angle*n+rand(0,TAU))*(1+.08*wobble(t,2.6))
    put('voice62', (choir+.047*band(t,910,2900))*(1-np.exp(-t/.61)))
    for midi in (50,67):
        t=track(4.53)
        harmonics = [(i*(1+.00017*i*i),np.sin(i*.33)/i**.95,1.22/i**.49) for i in range(1,18)]
        string = modal(t,note(midi),harmonics,attack=.004)
        string += .42*modal(t,note(midi)*1.003,harmonics,attack=.011)
        string += .093*band(t,370,3140)*np.exp(-t/.021)
        string += .11*band(t,114,739)*np.exp(-t/.04)
        put(f'pluck{midi}',string)


def architectural_air():
    # Resonance across the lip of the arch rises and falls with pressure.
    t = track(6.32)
    hollow = band(t,88,210) + .54*band(t,240,565)+.21*band(t,402,1370)
    hollow *= .77+.24*wobble(t,1.16)
    drift = .022*wobble(t,.76) + .005*wobble(t,9.1)
    lip = np.sin(ph(311*(1+drift)))+.38*np.sin(ph(463*(1+drift*.7)))
    lip *= .21+.136*wobble(t,.45)
    put('arch',hollow + lip + .13*band(t,880,2310),True)
    t = track(5.32)
    leaves = .18*band(t,140,640)+.26*band(t,1500,3950)+.17*band(t,3220,8700)
    rustle = np.zeros_like(t)
    for first in rand(0,t[-1],175):
        rustle += rand(.29,1.3)*pulse(t,first,rand(.009,.073),rand(.001,.008))
    put('pine',leaves*(.73+.38*rustle)*(.91+.23*wobble(t,1.8)),True)
    t = track(.81)
    rock = band(t,73,227)+.63*band(t,300,850)+.14*band(t,1760,5240)
    stone = band(t,534,1270)+.39*band(t,1970,4530)
    talons = sum(pulse(t,offset,.055,.001) for offset in [.012,.068,.108])
    scrape = sum(pulse(t,rand(.026,.304),rand(.012,.057),.001) for i in range(24))
    put('talons',rock*talons + stone*.083*scrape)


if __name__ == '__main__':
    landscape()
    dragon()
    foley()
    bronze()
    strings()
    architectural_air()
    output = ROOT/'public/assets/audio'
    output.mkdir(parents=True,exist_ok=True)
    with wave.open(str(output/'orrel.tmp'),'wb') as f:
        f.setparams((1,2,SR,0,'NONE','not compressed'))
        f.writeframes(np.concatenate(atlas).tobytes())
    (output/'orrel.tmp').replace(output/'orrel.wav')
    data = '// Generated by tools/audio/bake.py. Values are offset and duration in seconds.\n'
    data += 'export const clips = {\n'
    for key,(offset,duration) in info.items():
        data += f'  {key}: [{offset}, {duration}],\n'
    data += '}\n'
    (ROOT/'src/audio/clips.js').write_text(data)
    print(f'{len(info)} clips · {cursor/SR:.2f}s · {2*cursor/1024/1024:.2f} MiB')
