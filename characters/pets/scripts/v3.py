from pathlib import Path
p=Path(__file__).parent
text=(p/'rig.py').read_text(encoding='utf-8-sig').split("exec(compile(src,")[0]
text=text.replace("P/'rigged'","P/'studio-v3'").replace('3<=ii<=33','3<=ii<=8')
text=text[:text.index("  if k=='Puppy face'")]+text[text.index('  o.data.transform(Matrix.Scale'):]
exec(compile(text,'rig.py','exec'))
src=src.replace("    k='Puppy face'", """    # Integrated hood with two rolled apertures and a raised knitted border.
    u=x/U
    w=(z-H)/U
    btm=-.018-.054*np.sin(np.clip(a/.195,0,1)*1.57)**2
    top=(.142 if j==1 else .124)-.045*(a/.235)**4
    mid=(top+btm)/2
    eye=((a/.255)**6+np.abs((w-mid)/((top-btm)/2))**4)**.25
    snout=((a/(.155 if j==1 else .14))**2.4+np.abs((w+.17)/.123)**2.4)**(1/2.4)
    dist=np.minimum((eye-1)*.095,(snout-1)*.118)
    dist=np.maximum(dist,(y+.059)/U)
    textile=np.clip(.5+dist*190,0,1)
    rim=np.exp(-((dist-.013)/.011)**2)
    angle=np.arctan2(x,-y-D)
    if j==1:
     pattern=np.cos(angle*126+1.5*np.sin(w*290))*.14+np.cos(w*360)*.065
     weave=rgb('175047')
    else:
     diamond=np.maximum(np.cos(56*angle+w*184),np.cos(56*angle-w*184))
     pattern=.39*(diamond>.83)+.05*np.cos(230*angle)
     weave=rgb('203454')
    yarn=weave*(1+pattern[:,None])
    trimline=np.exp(-((dist-.022)/.004)**2)
    yarn+=(rgb('dba660' if j==1 else '62c9e0')-yarn)*trimline[:,None]*.85
    c[:]+=textile[:,None]*(yarn-c)
    extra=.004*textile+.004*rim
    x[:]+=extra*np.sin(angle)*np.clip(1-np.abs(w/.387)**4,0,1)
    y[:]-=extra*np.cos(angle)*np.clip(1-np.abs(w/.387)**4,0,1)
    k='Balaclava'
    m=mat('Ribbed merino' if j==1 else 'Diamond softshell',hood,True,grain=164 if j==1 else 295,rough=.86 if j==1 else .59)
""")
src=src.replace("  if k=='hood':", """  if j and 9<=ii<=33:
   if ii in (9,10):
    y[:]+=(.024 if j==1 else .066)*np.clip((z-H)/.125,0,1)
   if ii in (31,32,33):
    x[:]+=(-.015 if j==1 else .016)*np.clip((-y-.05)/.095,0,1)
    y[:]-=.036*np.clip((-y-.05)/.095,0,1)
    z[:]-=.011
   if ii in (16,17,18,19,26,27,28,29):
    z[:]=H+(z-H)*(1.05 if j==1 else .92)
    if j==2:
     y[:]=y.mean()+(y-y.mean())*1.14
  if k=='hood':""")
src=src.replace("  if not j and ii in", """  if j and 9<=ii<=33:
   if ii in (9,16,26):m=leather;k='Padded leather'
   elif ii in (10,13,19,20,23,29,30):m=alloy;k='Anodised rail'
   elif ii in (11,14,17,21,24,27):m=shell;k='Earcup shell'
   elif ii in (32,33):m=foam;k='Mic foam'
   else:m=rubber;k='Boom and fittings'
  if not j and ii in""")
src=src.replace(" for ii,d in enumerate(data):",""" if j:
  leather=mat('Saddle hide' if j==1 else 'Memory foam','613522' if j==1 else '172435',grain=76 if j==1 else 148)
  alloy=mat('Brass' if j==1 else 'Titanium','db9d51' if j==1 else 'b6d4e7',metal=.73,rough=.29)
  shell=mat('Enamel','21594e' if j==1 else 'b8cbdb',rough=.27,metal=.32)
  foam=mat('Acoustic foam','302422' if j==1 else '192134',grain=83,rough=.93)
  rubber=mat('Cable','382522' if j==1 else '172435',rough=.46)
  for s in [-1,1]:
   oval('Monitor dial',(s*.17,-.014,.319),(.006,.033,.034),alloy)
   oval('Inset',(s*.175,-.014,.319),(.004,.028,.029),shell if j==1 else rubber)
   for i in range(-2,3):
    oval('EQ',(s*.179,-.014+i*.008,.319),(.0015,.002,.018-.005*abs(i)),alloy if j==1 else hardware['52515c'])
 for ii,d in enumerate(data):""")
src=src.replace("s*.121,-.017,.313","s*.116,.033,.295").replace(".046,.056,.098",".046,.046,.105")
src=src.replace("-.028+d*math.sin(a)","-.051+d*math.sin(a)").replace("(.111,.381,.056,.039)","(.092,.374,.056,.039)")
src=src.replace("s*.101,0,.395+up","s*.101,(.033 if j==1 else -.051),.395+up")

src=src[:src.index("   oval('Cheek'")]+"""
  # Continuous tapered bridge and whisker pads, sectioned along the snout.
  reach=.021 if j==2 else 0
  rows=[(.114,.049,.042,.281),(.135,.053,.044,.279),(.153+reach*.58,.049,.037,.277),(.17+reach,.044,.028,.275),(.181+reach,.035,.022,.275),(.185+reach,.023,.016,.275),(.186+reach,.001,.001,.276)]
  vv=[];ff=[];cc=[]
  for i,(depth,width,height,cz) in enumerate(rows):
   for q in range(64):
    a=q*math.pi/32
    xx=width*math.cos(a)*(1 if j==1 else .91)
    groove=math.exp(-(xx/.005)**2)*max(0,(i-2)/4)
    vv.append((xx,-depth+groove*.004,cz+height*math.sin(a)+groove*.003))
    cc.append(rgb('ffe1b6' if j==1 else 'f6f2ec')*(.87+.12*math.sin(a)))
    if i:
     l=i*64+q;r=i*64+(q+1)%64
     ff.append([l-64,r-64,r,l])
  ff.append(list(range(6*64,7*64)))
  # Triangle fan at tip
  ff=ff[:-1]+[[384,384+i,385+i] for i in range(1,63)]
  muzzle=mesh('Muzzle',np.array(vv),np.array([t for quad in ff for t in ([quad[:3],[quad[0],quad[2],quad[3]]] if len(quad)==4 else [quad])]),mat('Cream fur','ffe1b6',True,grain=130),np.array(cc))
  muzzle.modifiers.new('Contour','SUBSURF').levels=2
  oval('Chin',(0,-.158-reach,.255),(.034,.024,.015),milk)
  oval('Smile',(0,-.174-reach,.258),(.024,.011,.006),nose)
  if j==1:oval('Tongue',(0,-.184,.249),(.012,.008,.015),lining)
  oval('Leather nose',(0,-.185-reach,.291),(.023,.015,.015),nose)
  for point in b.context.object.data.vertices:
   point.co.x*=.92+.32*point.co.z
  for s in [-1,1]:
   oval('Nostril',(s*.009,-.199-reach,.291),(.004,.002,.003),rubber,s*.35)
   for xx,depth,zz in [(.017,.186,.273),(.024,.184,.276),(.021,.184,.268)]:
    oval('Freckle',(s*xx,-depth-reach,zz),(.00125,.0012,.00115),dark)
"""+src[src.index("  gold=mat"):]
src=src.replace("(-.015 if j==1 else .016)","(.019 if j==1 else .024)")
src=src.replace("  gold=mat", """  gold=mat""")
src=src.replace("  ff.append(list(range(6*64,7*64)))","").replace("ff=ff[:-1]+","ff=ff+")
exec(compile(src,'headsets.py','exec'))

