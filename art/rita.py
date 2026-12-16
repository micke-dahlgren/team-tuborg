"""Ritar affischens lager som litografi. Former i SVG -> Chrome -> korn och tryckfarger i numpy."""
import subprocess,sys,os,math,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, map_coordinates, zoom, binary_dilation
T=sys.argv[1]; OUT=sys.argv[2]; W,H=1200,1680
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
rng=np.random.default_rng(7)
def svg(name,w,h,body):
    p=f"{T}/{name}.html"; o=f"{T}/{name}.png"
    open(p,"w").write(f'<body style="margin:0;background:#fff"><svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" style="display:block">{body}</svg>')
    subprocess.run([CH,"--headless=new","--disable-gpu","--hide-scrollbars",f"--screenshot={o}",f"--window-size={w},{h}","file://"+p],check=True,capture_output=True)
    return 1-np.asarray(Image.open(o).convert("L").crop((0,0,w,h)),float)/255
def norm(a): a=a-a.min(); return a/a.max()
def unif(a):  # histogramutjamnat brus 0..1
    r=np.empty(a.size); r[np.argsort(a,axis=None)]=np.linspace(0,1,a.size); return r.reshape(a.shape)
def grain(h,w,s=1.0): return unif(G(rng.standard_normal((h,w)),s)-.75*G(rng.standard_normal((h,w)),s*3))
def ink(tone,gr,soft=.16): return np.clip((tone-gr)/soft+.5,0,1)*(tone>.004)
def rough(m,amp=2.2,s=5):
    h,w=m.shape; y,x=np.mgrid[:h,:w].astype(float)
    dx=G(rng.standard_normal((h,w)),s);dy=G(rng.standard_normal((h,w)),s)
    return map_coordinates(m,[y+dy/dy.std()*amp*.5,x+dx/dx.std()*amp*.5],order=1,mode="nearest")
PAPER=np.array([241,227,188])/255.
INK=dict(y=(232,164,38),o=(201,104,28),r=(190,52,26),g=(30,92,66),k=(17,33,28))
def mul(base,a,c): return base*(1-a[...,None]*(1-np.array(INK[c])/255.))
def save(rgb,name,alpha=None,q=84):
    a=(np.clip(rgb,0,1)*255).astype("uint8")
    if alpha is not None: a=np.dstack([a,(np.clip(alpha,0,1)*255).astype("uint8")])
    Image.fromarray(a).save(f"{OUT}/{name}.webp",quality=q,method=6)

# ---------- bakgrund ----------
RIDGE="M-20 1316 C140 1290 260 1232 400 1168 C540 1104 650 1030 760 985 C840 954 930 950 1010 952 C1090 954 1150 968 1220 990"
def bg():
    y,x=np.mgrid[:H,:W].astype(float); cx,cy=962,700
    r=np.hypot(x-cx,(y-cy)*.92); th=np.arctan2(y-cy,x-cx)
    n=G(rng.standard_normal((1400,1800)),(1.1,9),mode="wrap")
    streak=map_coordinates(n,[(r*.62)%1399,((th+math.pi)/(2*math.pi)*1799)],order=1,mode="wrap")
    gr=unif(streak/streak.std()+.75*G(rng.standard_normal((H,W)),.9)/.3)
    gr2=grain(H,W,1.0)
    hill=rough(svg("hill",W,H,f'<path d="{RIDGE}V1700H-20Z"/>'),3,7)
    far=rough(svg("far",W,H,'<path d="M-20 1120C120 1074 250 1092 380 1060 C520 1026 640 1010 800 1016 C960 1004 1090 1000 1220 1016V1700H-20Z"/>'),3,8)
    sky=1-hill
    d=r/1000
    ring=.07*np.sin(r/46)
    ty=np.clip(.93-.12*d,0,1)*np.clip((r-130)/260,.25,1)
    lid=np.clip(1-(y-120)/480,0,1)
    tg=np.clip(np.clip((d-.34)*1.6+ring,0,1)*np.clip(1.15-(y-900)/420,0,1)+.8*lid,0,1)
    tk=np.clip(np.clip((d-.72)*1.25+ring,0,.8)*np.clip(1-(y-500)/500,0,1)+.42*lid,0,.82)
    im=np.ones((H,W,3))*PAPER*(1-.02*G(rng.standard_normal((H,W)),1.2)[...,None]/.2*.5)
    im=mul(im,ink(ty,gr2)*.96,"y")
    im=mul(im,ink(np.clip(.62-np.abs(d-.42)*1.5,0,.5)*np.clip((y-600)/400,0,1)*sky,np.roll(gr,3,1))*.85,"o")
    im=mul(im,ink(tg*sky,gr)*.97,"g"); im=mul(im,ink(tk*sky,np.roll(gr2,40,0))*.9,"k")
    f=far*sky; im=mul(im,ink(f*(.66+.3*np.clip((500-x)/500,0,1)),unif(G(rng.standard_normal((H,W)),(1.1,7))))*.95,"g")
    # kulle: nastan svart, med gront och streck langs marken
    g3=G(rng.standard_normal((H,W)),(1.0,12)); g3=unif(g3+.3*g3.std()/.28*G(rng.standard_normal((H,W)),1.))
    top=np.zeros((H,W)); yy=np.argmax(hill>.5,axis=0); dep=(y-yy[None,:])
    lit=np.clip(1-dep/70,0,1)*np.clip((x-150)/700,0,1)
    im=mul(im,hill*np.clip(ink(1-.75*lit,g3),0,1),"g"); im=mul(im,hill*ink(np.clip(.985-.6*lit-.07*np.clip(1-dep/260,0,1),0,1),g3,.3)*.93,"k")
    save(im,"bg",q=80); return im

# ---------- glas ----------
GW,GH=380,600  # rityta; placeras pa x=772 y=388
def glass():
    L=lambda t:(26+t*34, 354-t*34) # lutning, t=0 topp 1 botten
    body='M26 14 L60 560 Q62 586 90 588 H290 Q318 586 320 560 L354 14Z'
    inner='M33 17 L66 528 Q69 542 92 543 H288 Q311 542 314 528 L347 17Z'
    b=rough(svg("gb",GW,GH,f'<path d="{body}"/>'),1.4,6); i=rough(svg("gi",GW,GH,f'<path d="{inner}"/>'),1.4,6)
    y,x=np.mgrid[:GH,:GW].astype(float); t=np.clip((y-14)/574,0,1); l=26+t*34; u=(x-l)/(328-2*t*34)
    gr=grain(GH,GW,1.0); g2=unif(G(rng.standard_normal((GH,GW)),(10,1.0))+.12*G(rng.standard_normal((GH,GW)),.8)/.35*.3)
    hl=rough(svg("hl",GW,GH,'<path d="M70 40 L92 500 H112 L98 40Z M108 40 L119 330 H125 L117 40Z M318 60 L300 420 H294 L308 60Z"/>'),1.6,5)
    # ol
    im=np.ones((GH,GW,3))*PAPER
    bub="".join(f'<circle cx="{rng.uniform(120,290):.0f}" cy="{rng.uniform(60,520):.0f}" r="{rng.uniform(1.6,4.2):.1f}"/>' for _ in range(75))
    bb=svg("bub",GW,GH,bub)
    edge=np.abs(u-.5)*2
    keep=1-np.clip(hl*.95+bb*.8,0,1)
    im=mul(im,ink(np.full(u.shape,.97),gr)*(1-hl*.35),"y")
    im=mul(im,ink(np.clip(.03+.95*edge**3+.2*t,0,.95)*keep,g2),"o")
    im=mul(im,ink(np.clip(-.25+1.0*edge**5+.28*t,0,.8)*keep,g2)*.85,"r")
    save(im,"beer",i,88)
    # tomt glas: kontur, tjock botten, reflexer
    line=np.clip(b-i,0,1); base=line*(y>530)
    al=np.zeros((GH,GW)); im=np.ones((GH,GW,3))*PAPER
    k=ink(np.clip(line*(y<=530)*.95+base*(.35+.5*edge**2+.4*(y>574)),0,1),gr)
    im=mul(im,ink(base*.8,gr),"y"); im=mul(im,k,"k")
    al=np.maximum(np.maximum(b*.16*(y>14),base),np.maximum(k,hl*ink(np.full(u.shape,.75),g2)*.75))
    save(im,"glass",al,88)
    # skum
    FW,FH=380,170
    circ="".join(f'<circle cx="{cx}" cy="{cy}" r="{r}"/>' for cx,cy,r in [(52,84,34),(98,62,42),(150,50,46),(206,44,42),(258,56,44),(306,72,38),(334,92,26),(60,118,30),(120,110,44),(190,106,50),(262,110,44),(318,118,28)])
    f=rough(svg("foam",FW,FH,f'<g>{circ}<path d="M30 92H350V132Q330 150 300 138T240 142T180 138T120 144T66 138T30 130Z"/><path d="M40 120 q-12 40 2 46 q14 2 12-40z"/></g>'),1.8,5)
    sh=svg("foamsh",FW,FH,'<g fill="none" stroke="#000" stroke-width="5" stroke-linecap="round"><path d="M62 108q22 18 48-4M128 96q30 20 62-4M214 92q26 18 58-4M286 112q20 12 40-4M92 66q16-18 34-10M196 50q18-16 36-4"/></g>')
    gy=np.mgrid[:FH,:FW][0]/FH; gf=grain(FH,FW,1.0)
    im=np.ones((FH,FW,3))*np.array([250,241,214])/255
    im=mul(im,ink(np.clip(gy*.75-.12,0,.6)+G(sh,3)*.5,gf)*.8,"y"); im=mul(im,ink(np.clip(G(sh,1.5)*.6+np.clip(gy-.7,0,1)*.8,0,.7),gf)*.8,"o")
    e=np.clip(f-(G(f,2.2)>.8),0,1); im=mul(im,ink(e*.6,gf)*.8,"k")
    save(im,"foam",f,88)

# ---------- gubbar ----------
FWm,FHm=170,240
def man(hat,coat=150,belly=0,legs=0,prop="",beard=False,h=1.0):
    S=lambda d,w:f'<path d="{d}" fill="none" stroke="#000" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
    L=[("M78 132L98 168L100 208","M76 132L66 172L40 200"),("M78 132L92 170L112 204","M74 132L68 170L62 208"),("M80 132L104 164L98 208","M74 132L60 166L34 186")][legs]
    sh=[("M94 206h14q13 2 14 10h-30z","M36 192l12 12-6 12q-12-2-16-16z"),("M108 198l12 4q12 4 10 13l-24-5z","M56 206h13q12 2 13 10h-28z"),("M92 206h14q13 2 14 10h-30z","M30 178l12 12-5 12q-12-3-17-15z")][legs]
    b=S(L[0],16)+S(L[1],16)+"".join(f'<path d="{d}"/>' for d in sh)
    c=coat;bx=belly
    b+=f'<path d="M66 62 Q88 56 94 72 Q{101+bx} 92 {99+bx} 118 Q{100+bx} {c-12} {106+bx*.4} {c} Q80 {c+7} {52} {c+2} Q58 108 58 88 Q58 68 66 62Z"/>'
    b+='<path d="M72 44h16v22h-16z"/><path d="M69 36Q69 20 84 20Q98 20 98 33L104 42L98 44Q99 54 88 56Q70 56 69 36Z"/>'
    if beard:b+='<path d="M78 44Q100 42 101 50Q100 72 88 76Q78 66 78 44Z"/>'
    hats=dict(hog='<path d="M58 27Q82 20 108 25L107 30Q82 27 59 32Z M66 26L64-12Q84-18 100-13L98 24Z"/>',
      plommon='<path d="M58 28Q84 20 110 27Q108 32 84 29Q62 30 58 28Z M66 26Q64 2 84 2Q102 3 101 25Z"/>',
      keps='<path d="M64 30Q60 10 82 9Q100 9 102 22L118 27Q114 32 98 29Z"/>',
      halm='<path d="M52 24L114 22V28L52 30Z M67 25L66 8L100 6L101 24Z"/>',
      slok='<path d="M46 32Q62 22 84 23Q108 22 120 31Q104 30 84 30Q62 30 46 38Z M66 26Q68 4 78 7Q84 10 90 6Q100 6 101 25Z"/>',
      luva='<path d="M65 32Q62 8 84 8Q102 9 102 27Z M62 26H105V34H62Z"/><circle cx="82" cy="4" r="7"/>')
    b+=hats[hat]
    P=dict(kapp=S("M82 74L96 100L120 108",12)+S("M120 100Q124 94 128 102L142 214",4.5),
      paraply=S("M78 74L70 104L90 118",12)+S("M104 130L22 66",5)+'<path d="M84 122Q50 112 22 72Q16 60 22 62Q62 74 92 112Z"/>'+S("M104 130q10 8 14-2",5),
      vaska=S("M78 74L80 104L94 128",12)+'<path d="M76 138h46v34h-46z"/>'+S("M90 138q8-14 18 0",4),
      tunna='<g transform="rotate(-8 62 52)"><path d="M28 36Q52 26 78 36Q84 52 78 70Q52 78 28 70Q22 52 28 36Z" transform="translate(-14 2)"/></g>'+S("M84 76L98 62L62 46",12),
      pekar=S("M82 74L106 78L134 58",12)+S("M134 58L148 50",6),
      flaska=S("M82 76L104 92L122 78",12)+'<path d="M116 80L118 52L122 46L122 32H129V46L133 52L132 80Z"/>')
    b+=P.get(prop,"")
    return f'<g transform="translate(6 24)"><g transform="translate(0 {216*(1-h):.1f}) scale({h})">{b}</g></g>'
MEN=dict(Micke=dict(hat="hog",coat=158,legs=0,prop="kapp"),Petter=dict(hat="keps",coat=134,belly=12,legs=1,prop="tunna",h=.96),
 Arvid=dict(hat="slok",coat=166,legs=2,prop="pekar",beard=True),David=dict(hat="plommon",coat=142,belly=18,legs=1,prop="flaska",h=.93),
 Nils=dict(hat="luva",coat=130,legs=2,prop="paraply",h=1.02),Johannes=dict(hat="halm",coat=138,belly=4,legs=0,prop="vaska",h=.98))
def men():
    for n,k in MEN.items():
        m=svg("m"+n,FWm*3,FHm*3,f'<g transform="scale(3)">{man(**k)}</g>'); m=rough(m,3,9)
        s=2; m=np.asarray(Image.fromarray((m*255).astype("uint8")).resize((FWm*s,FHm*s),Image.LANCZOS),float)/255
        rim=np.clip(m-np.roll(np.roll(m,-6,1),1,0),0,1); gr=grain(*m.shape,1.1)
        im=np.ones(m.shape+(3,))*PAPER; rk=ink(rim*.8,gr)
        im=mul(im,np.ones(m.shape),"y")*rk[...,None]+(np.array((9,18,15))/255.*(1+.5*(gr[...,None]<.08)))*(1-rk[...,None])
        save(im,n.lower(),m,88); Image.fromarray((m*255).astype("uint8")).save(f"{T}/mask_{n}.png")
        a=np.zeros(m.shape+(4,),"uint8"); a[...,3]=(m*(1-.9*rk*0)*255).astype("uint8"); Image.fromarray(a).save(f"{OUT}/{n.lower()}-mask.webp",lossless=True)

# ---------- handen i medaljongen + korn for bokstaver ----------
def hand():
    n=640; S=lambda d,w:f'<path d="{d}" fill="none" stroke="#000" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
    m=S("M262 330Q244 230 232 170",50)+S("M314 320Q312 200 312 122",54)+S("M366 326Q384 220 394 150",50)+S("M410 360Q444 280 466 226",42)+S("M250 430Q196 384 166 318",50)
    m+='<path d="M236 320Q320 290 434 338Q438 420 398 484L392 540H258L252 480Q222 430 236 320Z"/><path d="M232 532H420V600H232Z"/>'
    m=rough(svg("hand",n,n,m),5,11); ln=rough(svg("handl",n,n,S("M268 392Q330 350 412 388M262 430Q320 412 372 452M300 480Q290 430 262 404",6)+S("M232 528H420",9)+S("M240 566H412",5)),4,8)
    a=np.zeros((n,n,4),"uint8"); a[...,:3]=INK["k"]; a[...,3]=(np.clip(m-ln,0,1)*ink(np.full((n,n),.93),grain(n,n,1.2))*255).astype("uint8")
    Image.fromarray(a).resize((400,400),Image.LANCZOS).save(f"{OUT}/medaljong.webp",quality=90)
    g=grain(512,512,1.0); t=np.zeros((512,512,4),"uint8"); t[...,3]=(255*(.25+.75*ink(np.full((512,512),.93),g))).astype("uint8")
    Image.fromarray(t).save(f"{OUT}/korn.webp",quality=70)
if __name__=="__main__":
    im=bg(); glass(); men(); hand()
    # provtryck
    c=Image.fromarray((np.clip(im,0,1)*255).astype("uint8")).convert("RGBA")
    for n,(px,py) in {"glass":(772,388)}.items(): c.alpha_composite(Image.open(f"{OUT}/{n}.webp").convert("RGBA"),(px,py))
    b=Image.open(f"{OUT}/beer.webp").convert("RGBA"); lv=200; c.alpha_composite(b.crop((0,lv,GW,GH)),(772,388+lv))
    c.alpha_composite(Image.open(f"{OUT}/foam.webp").convert("RGBA"),(772,388+lv-120))
    for i,n in enumerate(["David","Johannes","Nils","Petter","Micke","Arvid"]):
        x=[80,203,326,449,572,695][i]; ry=[1293,1250,1201,1147,1085,1014][i]
        c.alpha_composite(Image.open(f"{OUT}/{n.lower()}.webp").convert("RGBA").resize((196,277)),(x-98,ry-272))
    c.convert("RGB").save(f"{T}/prov.png")
