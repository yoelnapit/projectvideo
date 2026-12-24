import bpy as b, json, numpy as np, math
from pathlib import Path
P=Path(__file__).parent.parent
b.ops.wm.read_factory_settings(use_empty=True)
sc=b.context.scene
b.context.preferences.filepaths.save_version=0
b.context.preferences.filepaths.file_preview_type='NONE'
data=json.loads((P/'work/mesh.json').read_text())
photo=b.data.images.load(str(P/'inputs/kucing.jpeg'))
assert tuple(photo.size)==(1024,1024)
photo.pack()
def rgb(h):return np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])**2.2
def mat(name,h,attr=False,pic=False,grain=0,metal=0,rough=.63):
 m=b.data.materials.new(name);m.use_nodes=True
 m.diffuse_color=(*rgb(h),1)
 n=m.node_tree.nodes;link=m.node_tree.links.new
 bs=n.get('Principled BSDF');base=bs.inputs['Base Color']
 base.default_value=m.diffuse_color;bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 if attr:
  a=n.new('ShaderNodeVertexColor');a.layer_name='Coat';a.location=(-650,200)
  link(a.outputs[0],base)
 if pic:
  t=n.new('ShaderNodeTexImage');t.image=photo;t.location=(-700,0)
  mix=n.new('ShaderNodeMixRGB');mix.location=(-390,270)
  link(a.outputs[1],mix.inputs[0]);link(a.outputs[0],mix.inputs[1]);link(t.outputs[0],mix.inputs[2]);link(mix.outputs[0],base)
 if grain:
  noise=n.new('ShaderNodeTexNoise');noise.location=(-650,-360);noise.inputs['Scale'].default_value=grain
  bump=n.new('ShaderNodeBump');bump.location=(-360,-300);bump.inputs['Strength'].default_value=.32;bump.inputs['Distance'].default_value=.00055
  link(noise.outputs[0],bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
 return m
def add(o):
 col.objects.link(o);o.parent=root
def oval(name,xyz,r,m,angle=0):
 b.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=28,location=xyz)
 o=b.context.object;sc.collection.objects.unlink(o);add(o);o.name=name;o.scale=r;o.rotation_euler.y=angle
 o.data.materials.append(m);a=o.data.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT');a.data.foreach_set('color',np.tile(np.array(m.diffuse_color,np.float32),len(o.data.vertices)));o.data.polygons.foreach_set('use_smooth',np.ones(len(o.data.polygons),bool))
def mesh(name,v,f,m,c=None,alpha=None,uv=None):
 g=b.data.meshes.new(name);g.from_pydata(v.tolist(),[],f.tolist());g.update()
 o=b.data.objects.new(name,g);add(o);g.materials.append(m)
 g.polygons.foreach_set('use_smooth',np.ones(len(g.polygons),bool))
 if uv is not None:
  l=g.uv_layers.new();idx=np.empty(len(g.loops),np.int32);g.loops.foreach_get('vertex_index',idx)
  l.data.foreach_set('uv',np.asarray(uv[idx],np.float32).ravel())
 if c is None:c=m.diffuse_color[:3]
 if c is not None:
  a=g.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT')
  rgba=np.ones((len(v),4),np.float32);rgba[:,:3]=c
  if alpha is not None:rgba[:,3]=alpha
  a.data.foreach_set('color',rgba.ravel())
 return o
def ear(s):
 # tapered, rounded pinna
 rows=[(.092,.374,.056,.039),(.121,.416,.058,.037),(.139,.47,.036,.023),(.151,.515,.012,.009),(.152,.522,.001,.001)]
 for inner in (0,1):
  v=[];faces=[]
  for i,(x,z,w,d) in enumerate(rows):
   for j in range(40):
    a=j*math.pi/20
    v.append((s*x+w*math.cos(a)*(1-.35*inner),-.051+d*math.sin(a)-inner*d*.42,z-inner*.011))
    k=i*40+j;q=i*40+(j+1)%40
    if i:faces.append([k-40,q-40,q,k])
  o=mesh('Pinna',np.array(v),np.array(faces),lining if inner else dark)
  o.modifiers.new('Soft edge','SUBSURF').levels=2
S=2.36*.215/1.188
H=.789*S;D=.049*S;U=.86*S
def select_rig():
 b.ops.object.select_all(action='DESELECT')
 arm.select_set(True);b.context.view_layer.objects.active=arm

def rig_pet():
 global arm
 from mathutils import Matrix
 from mathutils.kdtree import KDTree
 parts=[o for o in col.objects if o.type=='MESH']
 fac=[.72,.99,1.23][j]
 up=[0,.008,.039][j]
 for o in parts:
  k=o.name.split('.')[0]
  o.data.transform(o.matrix_local)
  o.matrix_basis=Matrix.Identity(4)
  if k not in ['ruff','haunch','forepaw','Guard hairs','Tail','Toe']:
   o.data.transform(Matrix.Translation((0,0,up)))
  o.data.transform(Matrix.Scale(fac,4))
  o.data.update()
 rig=b.data.armatures.new(name+' controls')
 arm=b.data.objects.new(name+' RIG',rig);add(arm)
 rig.display_type='STICK';arm.show_in_front=True
 select_rig();b.ops.object.mode_set(mode='EDIT')
 def bone(n,h,t,p=None):
  x=rig.edit_bones.new(n);x.head=np.array(h)*fac;x.tail=np.array(t)*fac
  if p:x.parent=rig.edit_bones[p]
 bone('Move',(0,0,0),(0,-.095,0))
 bone('Chest',(0,.045,.075),(0,0,.205+up),'Move')
 if j:bone('Breath',(0,0,0),(0,0,.155),'Chest')
 bone('Head',(0,0,.213+up),(0,-.02,.375+up),'Chest')
 bone('Tail',( .078,.105,.036),(.157,.107,.044),'Move')
 bone('TailTip',(.157,.107,.044),(.18,.023,.056),'Tail')
 for s,side in [(-1,'.R'),(1,'.L')]:
  bone('Arm'+side,(s*.054,-.03,.17+up),(s*.048,-.08,.055),'Chest')
  bone('Paw'+side,(s*.048,-.08,.055),(s*.048,-.145,.018),'Arm'+side)
  bone('Hip'+side,(s*.064,.053,.114),(s*.079,.065,.028),'Move')
  if j:bone('Ear'+side,(s*.101,0,.395+up),(s*.146,-.016,(.261 if j==1 else .516)+up),'Head')
 if j:bone('Charm',(0,-.116,.202+up),(0,-.121,.14+up),'Chest')
 if j==1:bone('Tongue',(0,-.172,.266+up),(0,-.184,.24+up),'Head')
 b.ops.object.mode_set(mode='OBJECT')
 trees=[]
 def group(o,n,ids,w=1.):
  if len(ids): (o.vertex_groups.get(n) or o.vertex_groups.new(name=n)).add(ids,float(w),'REPLACE')
 def limb(o,n,ids,z):
  if n.startswith('Arm'):
   w=round(float(np.clip((.077-z/fac)/.041,0,1))*20)/20
   if w:group(o,'Paw'+n[-2:],ids,w)
   if w<1:group(o,n,ids,1-w)
  else:group(o,n,ids)
 for o in parts:
  k=o.name.split('.')[0];vs=o.data.vertices
  side='.L' if sum(v.co.x for v in vs)>0 else '.R'
  n={'ruff':'Breath' if j else 'Chest','haunch':'Hip'+side,'forepaw':'Arm'+side,'Toe':'Paw'+side,'Pinna':'Ear'+side,'Drop ear':'Ear'+side,'Tongue':'Tongue','Neckwear':'Chest','Rolled collar':'Chest'}.get(k,'Head')
  if k.startswith(('Scarf','Bow','Bell','Woven','Pendant','Enamel','Snow')):n='Charm'
  if k in ['forepaw','haunch','ruff']:
   tree=KDTree(len(vs))
   for v in vs:tree.insert(v.co,v.index)
   tree.balance();trees.append((tree,n))
  if k=='Guard hairs':
   for i in range(0,len(vs),3):
    p=vs[i].co
    _,nn=min((tree.find(p)[2],nn) for tree,nn in trees)
    limb(o,nn,[i,i+1,i+2],p.z)
  elif k=='forepaw':
   for v in vs:limb(o,n,[v.index],v.co.z)
  elif k=='Tail':
   for i in range(89):
    w=float(np.clip((i-29)/20,0,1));ids=list(range(i*33,i*33+33))
    if w:group(o,'TailTip',ids,w)
    if w<1:group(o,'Tail',ids,1-w)
  else:group(o,n,list(range(len(vs))))
  mod=o.modifiers.new('Pose','ARMATURE');mod.object=arm;mod.use_deform_preserve_volume=True
  o.hide_select=True
 arm['Instructions']='Pose Mode: R to rotate. Move for translation. Alt R / Alt G to reset.'

def sit_action():
 from mathutils import Euler
 from math import sin,cos,pi
 sc.render.fps=30;sc.frame_start=1;sc.frame_end=120
 def ease(t):
  t=min(1,max(0,t));return t*t*t*(10+t*(-15+6*t))
 def beat(f,a,b,c,d):
  return ease((f-a)/(b-a))-ease((f-c)/(d-c))
 def pose(n,angles):
  bone=arm.pose.bones[n]
  base=bone.bone.matrix_local.to_quaternion()
  bone.rotation_mode='QUATERNION'
  bone.rotation_quaternion=base.inverted()@Euler(angles).to_quaternion()@base
  bone.keyframe_insert('rotation_quaternion',frame=i+1,group=n)
 for i in range(0,121,2):
  t=i*pi/60
  f=i-(8 if j==2 else 0)
  side=1 if j==1 else -1
  listen=beat(f,10,31,50,78)
  tilt=beat(f,26,45,56,83)
  sniff=beat(f,70,80,91,108)
  breath=.5-.5*cos(2*t+.24*sin(t))
  wag=beat(f,12,39,72,110)
  pose('Head',(.064*listen-.083*sniff+.018*breath+.012*sniff*sin(11*t),side*.135*tilt,side*(.28*listen-.115*sniff)))
  pose('Tail',(0,0,(.055+.16*wag)*sin((7 if j==1 else 5)*t)))
  pose('TailTip',(0,0,(.05+.108*wag)*(sin((7 if j==1 else 5)*t-.65)+.6051864)))
  for s,label in [(-1,'.R'),(1,'.L')]:
   ear=beat(f+s*2,4,14,26,49)+.52*beat(f-s*2,65,74,78,92)
   pose('Ear'+label, (.062*ear,s*(.105 if j==1 else -.075)*ear,s*.04*ear))
  pose('Charm',(0,.047*side*(beat(f,20,38,41,58)-beat(f,54,68,72,86)),0))
  if j==1:pose('Tongue',(.082*sin(5*t)*(.3+.7*wag),0,0))
  chest=arm.pose.bones['Breath']
  chest.scale=(1+.012*breath,1+.008*breath,1+.018*breath)
  chest.keyframe_insert('scale',frame=i+1,group='Chest')
 arm.animation_data.action.name=name+' | Listen and settle'
 sc.frame_set(1)


for j,(name,coat,hood,trim,iris) in enumerate([('Miso','e78938','211c19','574b40','a35b21'),('Biscuit','c27942','643a24','d59351','924b22'),('Frost','556377','1c1b1c','88bdd0','66bce0')]):
 col=b.data.collections.new(name);sc.collection.children.link(col)
 root=b.data.objects.new(name+' | move',None);col.objects.link(root);root.empty_display_size=.03
 fur=mat('Fleece '+name,coat,True,grain=128)
 face=mat('Hood '+name,hood,True,j==0,190)
 glass=mat('Eyes '+name,iris,True,rough=.19)
 knit=mat('Rib '+name,hood,grain=95)
 dark=mat('Ear '+name,'673922' if j==1 else coat,grain=100)
 lining=mat('Velvet','b77970',grain=90)
 milk=mat('Muzzle','ffe2b5' if j==1 else 'ebeff3',grain=85)
 nose=mat('Nose','21191b',grain=38,rough=.38)
 white=mat('Glint','fffaf3',rough=.15)
 hardware={h:mat('Audio '+h,{'52515c':'292929','23232c':'171717','14121a':'101010'}.get(h,h),metal=.55 if h!='14121a' else 0,rough=.39) for h in ['14121a','52515c','23232c','f7d79f']}
 if j:
  leather=mat('Saddle hide' if j==1 else 'Memory foam','141414' if j==1 else '101010',grain=76 if j==1 else 148)
  alloy=mat('Brass' if j==1 else 'Titanium','292929' if j==1 else '292929',metal=.73,rough=.29)
  shell=mat('Enamel','171717' if j==1 else '171717',rough=.27,metal=.32)
  foam=mat('Acoustic foam','121212' if j==1 else '121212',grain=83,rough=.93)
  rubber=mat('Cable','101010' if j==1 else '101010',rough=.46)
  for s in [-1,1]:
   oval('Monitor dial',(s*.17,-.014,.319),(.006,.033,.034),alloy)
   oval('Inset',(s*.175,-.014,.319),(.004,.028,.029),shell if j==1 else rubber)
   for i in range(-2,3):
    oval('EQ',(s*.179,-.014+i*.008,.319),(.0015,.002,.018-.005*abs(i)),alloy if j==1 else hardware['52515c'])
 for ii,d in enumerate(data):
  if j and 3<=ii<=8:continue
  k=d['kind'];v=np.array(d['p']).reshape(-1,3)[:,[0,2,1]];v[:,1]*=-1
  f=np.array(d.get('i') or range(len(v))).reshape(-1,3)
  x,y,z=v.T;c=uv=alpha=None
  if j and 9<=ii<=33:
   if ii in (9,10):
    y[:]+=(.024 if j==1 else .066)*np.clip((z-H)/.125,0,1)
   if ii in (31,32,33):
    x[:]+=(.019 if j==1 else .024)*np.clip((-y-.05)/.095,0,1)
    y[:]-=.036*np.clip((-y-.05)/.095,0,1)
    z[:]-=.011
   if ii in (16,17,18,19,26,27,28,29):
    z[:]=H+(z-H)*(1.05 if j==1 else .92)
    if j==2:
     y[:]=y.mean()+(y-y.mean())*1.14
  if k=='hood':
   m=face;c=np.tile(rgb(hood),(len(v),1))
   if not j:
    uv=np.array(d['uv']).reshape(-1,2);alpha=d['mask']
    pixels=np.empty(1024*1024*4,np.float32);photo.pixels.foreach_get(pixels)
    ix,iy=np.clip(uv*1024,0,1023).astype(int).T
    c+=(pixels.reshape(1024,1024,4)[iy,ix,:3]**2.2-c)*np.array(alpha)[:,None]
   else:
    a=np.abs(x/U);w=(z-H)/U

    # Blend out knitted seams, preserve the original eye beds
    socket=np.exp(-((a-.119)/.091)**6-((w-.006)/.077)**6)
    base=.318*np.maximum(0,1-(w/.387)**2)**.42
    front=np.sqrt(np.maximum(0,base**2-(a*.938)**2))
    t=np.clip((-y-D)/.07,0,1)*(1-socket)
    y[:]=y*(1-t)+t*(-D-U*(front+.047*np.exp(-(a/.14)**2-((w+.14)/.13)**2)))
    c[:]=rgb(coat)
    ivory=rgb('ffe1af' if j==1 else 'f7f4ec')
    blaze=.034+.115*np.exp(-((w+.14)/.118)**2)
    if j==2:blaze+=.108*np.exp(-((w-.025)/.105)**2)
    edge=np.maximum(blaze-a,(-w-.09+.037*np.cos(a*18)))
    if j==2:edge=np.maximum(edge,.078-np.hypot(a-.128,(w-.012)*1.18))
    amount=np.clip(.5+edge*48,0,1)*np.clip((-y-.026)/.05,0,1)
    c[:]+=amount[:,None]*(ivory-c)
    brow=np.exp(-((a-.122)/.048)**2-((w-.091)/.023)**2)*np.clip(-y/.08,0,1)
    c[:]+=brow[:,None]*(rgb('ffcf90' if j==1 else 'eff4fc')-c)
    c*=np.random.default_rng(23).uniform(.82,1.17,(len(v),1))
    # Integrated hood with two rolled apertures and a raised knitted border.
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
     weave=rgb('643a24')
    else:
     diamond=np.maximum(np.cos(56*angle+w*184),np.cos(56*angle-w*184))
     pattern=.39*(diamond>.83)+.05*np.cos(230*angle)
     weave=rgb('1c1b1c')
    yarn=weave*(1+pattern[:,None])
    trimline=np.exp(-((dist-.022)/.004)**2)
    yarn+=(rgb('966241' if j==1 else '393838')-yarn)*trimline[:,None]*.85
    if j==2:
     # Frayed slits expose the original coat under a recessed split in the fabric.
     for cx,cy,span,slope in [(-.079,.216,.078,.44),(-.108,.262,.044,.52),(.208,-.147,.04,-.62)]:
      t=(u-cx)/span
      dy=w-cy-slope*(u-cx)-.003*np.sin(180*u)-.002*np.cos(326*u)
      cut=np.maximum((abs(t)-1)*span,abs(dy)-.016*np.maximum(0,1-t*t))
      cut=np.maximum(cut,y+.064)
      lip=np.exp(-(cut/.006)**2)
      yarn+=(rgb('80766d')-yarn)*lip[:,None]*(.54+.28*np.sin(487*u[:,None]))
      textile*=np.clip(.5+cut*210,0,1)
      rim+=lip*.68
    c[:]+=textile[:,None]*(yarn-c)
    extra=.004*textile+.004*rim
    x[:]+=extra*np.sin(angle)*np.clip(1-np.abs(w/.387)**4,0,1)
    y[:]-=extra*np.cos(angle)*np.clip(1-np.abs(w/.387)**4,0,1)
    k='Balaclava'
    m=mat('Ribbed merino' if j==1 else 'Diamond softshell',hood,True,grain=164 if j==1 else 295,rough=.86 if j==1 else .59)

  elif k=='eye':
   m=glass;u,w=np.array(d['eye']).reshape(-1,2).T;r=np.hypot(u*1.19,w)
   c=np.tile(rgb('241518'),(len(v),1));c[r<.93]=rgb('f7d9b3');c[r<.85]=rgb(iris);c[r<.65]=rgb('120e0d')
   c[np.hypot(u-.26,w-.34)<.15]=rgb('fffafa')
   if not j:
    x[:]=x.mean()+(x-x.mean())*1.055
    z[:]=z.mean()+(z-z.mean())*1.075
    y[:]-=.001
   if j:
    x[:]=x.mean()+(x-x.mean())*1.075
    z[:]=z.mean()+(z-z.mean())*1.12
    y[:]-=.0014
   c[np.hypot(u+.25,w+.29)<.084]=rgb('ffe8ca')
  elif k in hardware:
   if j and k=='f7d79f':continue
   m=hardware[k]
  elif k=='ffffff':m=knit;k='Boom foam'
  else:
   m=fur;c=np.tile(rgb(coat),(len(v),1))
   if 'color' in d:
    if d.get('i'):c*=np.array(d['color']).reshape(-1,3);k='Tail'
    else:
     k='Guard hairs'
     if not j:c=np.array(d['color']).reshape(-1,3)
   if j:
    c[((z<.034)&(y<-.06))|((np.abs(x)<.042)&(y<-.044)&(z>.08))]=rgb('ffe4be' if j==1 else 'ebeef4')
    if k=='Tail':c[x<.127]=rgb('f6e7ce')
   elif k!='Tail':c[(y<-.05)&(z>.045)&(z<.115)]*=(.78+.21*np.cos(z[(y<-.05)&(z>.045)&(z<.115)]*285))[:,None]
  if j and 9<=ii<=33:
   if ii in (9,16,26):m=leather;k='Padded leather'
   elif ii in (10,13,19,20,23,29,30):m=alloy;k='Anodised rail'
   elif ii in (11,14,17,21,24,27):m=shell;k='Earcup shell'
   elif ii in (32,33):m=foam;k='Mic foam'
   else:m=rubber;k='Boom and fittings'
  if not j and ii in (36,38,39):
   pad=np.clip((.052-z)/.027,0,1)*np.clip((-y-.063)/.03,0,1)
   x[:]+=(x-np.sign(x)*.048)*pad*.10
   y[:]-=pad*.004
  if j and ii>=34:
   if ii==40:
    # Dog tails curl upwards, with a thicker brush on Frost
    t=np.repeat(np.linspace(0,1,89),33)
    p=v.reshape(89,33,3)
    center=p.mean(axis=1).repeat(33,axis=0)
    v[:]=center+(v-center)*(1.15 if j==1 else 1.52)
    z[:]+=(.087 if j==1 else .142)*t**1.7
    y[:]+=.053*t
   if j==1:x[:]*=1.12
   if j==2:z[:]*=1.17
  mesh(k,v,f,m,c,alpha,uv)
 if not j:oval('Rolled collar',(0,-.008,.207),(.104,.097,.036),knit)
 if j:
  for s in [-1,1]:
   if j==1:oval('Drop ear',(s*.116,.033,.295),(.046,.046,.105),dark,-s*.21)
   else:ear(s)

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

  # Triangle fan at tip
  ff=ff+[[384,384+i,385+i] for i in range(1,63)]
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
  leatherband=mat('Chestnut collar' if j==1 else 'Oxblood collar','48231c' if j==1 else '702732',grain=94)
  metal=mat('Tag metal','e0ab59' if j==1 else 'bfccd2',metal=.72,rough=.32)
  thread=mat('Waxed thread','cc9359' if j==1 else 'c4a6a1')
  def strap(k,z0,rx,ry,h,thick,material):
   verts=[];faces=[]
   for i in range(128):
    a=i*math.pi/64
    for dr,dz in [(0,-h),(0,h),(-thick,h),(-thick,-h)]:
     verts.append(((rx+dr)*math.sin(a),-(ry+dr)*math.cos(a)-.007,z0+dz))
    for q in range(4):
     n=4*i+q;r=4*i+(q+1)%4
     faces.append([n,(n+4)%512,(r+4)%512,r])
   o=mesh(k,np.array(verts),np.array(faces),material)
   mod=o.modifiers.new('Round leather edge','BEVEL');mod.width=min(.002,h*.55);mod.segments=3
  rx=.111 if j==1 else .102
  strap('Neckwear',.181,rx,.109,.014,.016,leatherband)
  for s in [-1,1]:
   strap('Neckwear',.181+s*.010,rx+.0006,.1096,.0007,.0015,thread)
   for a in [.33,.68,1.03]:
    oval('Neckwear',(s*rx*math.sin(a),-.007-.109*math.cos(a),.181),(.0045,)*3,metal)
  oval('Neckwear',(0,-.118,.174),(.004,.004,.01),metal)
  oval('Pendant',(0,-.118,.154),(.015,.004,.015),metal)
  for s in [-1,1]:
   oval('Enamel',(.006*s,-.122,.157),(.0017,.001,.0022),leatherband)
   oval('Enamel',(.002*s,-.122,.161),(.0015,.001,.002),leatherband)
  oval('Enamel',(0,-.122,.152),(.005,.001,.004),leatherband)
  for s in [-1,1]:
   for q in [-1,0,1]:
    oval('Toe',(s*.049+q*.021,-.15,.022),(.016,.025,.019),milk)

 b.context.view_layer.update()
 rig_pet()
 if j:sit_action()
 root.location.z=-min((o.matrix_world@v.co).z for o in col.objects if o.type=='MESH' for v in o.data.vertices)
 b.context.view_layer.update()
 for area in b.context.screen.areas:
  if area.type=='VIEW_3D':
   from mathutils import Quaternion
   sp=area.spaces.active;sp.overlay.show_overlays=True;sp.overlay.show_floor=False;sp.overlay.show_axis_x=False;sp.overlay.show_axis_y=False;sp.overlay.show_extras=False;sp.overlay.show_cursor=False;sp.shading.color_type='VERTEX'
   r=sp.region_3d;r.view_location=(0,0,.25);r.view_distance=1.09;r.view_rotation=Quaternion((.707107,.707107,0,0));r.view_perspective='ORTHO'
 select_rig()
 b.ops.wm.save_as_mainfile(filepath=str(P/'studio-v4'/(name+'.blend')),compress=True,copy=True)
 sc.collection.children.unlink(col)
for name,x in [('Miso',0),('Biscuit',-.47),('Frost',.56)]:
 col=b.data.collections[name];sc.collection.children.link(col);b.data.objects[name+' | move'].location.x=x
for area in b.context.screen.areas:
 if area.type=='VIEW_3D':
  from mathutils import Quaternion
  r=area.spaces.active.region_3d;r.view_location=(0,0,.25);r.view_distance=1.85;r.view_rotation=Quaternion((.707107,.707107,0,0));r.view_perspective='ORTHO'
b.ops.wm.save_as_mainfile(filepath=str(P/'studio-v4/Pets.blend'),compress=True)

