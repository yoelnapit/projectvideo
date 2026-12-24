from pathlib import Path
src=Path(__file__).with_name('build.py').read_text(encoding='utf-8-sig')
src=src.replace("P/'out'","P/'rigged'").replace(' for d in data:',""" for ii,d in enumerate(data):
  if j and 3<=ii<=33:continue""")
src=src.replace("if 'i' in d","if d.get('i')")
src=src[:src.index('    mask=')]+"""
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
    k='Puppy face'
"""+src[src.index("  elif k=='eye':"):]
src=src.replace("   if j:oval('Catchlight',(np.mean(x)+.006,-D-.335*U,H+.009),(.0026,)*3,white)", """   if not j:
    x[:]=x.mean()+(x-x.mean())*1.055
    z[:]=z.mean()+(z-z.mean())*1.075
    y[:]-=.001
   if j:
    x[:]=x.mean()+(x-x.mean())*1.075
    z[:]=z.mean()+(z-z.mean())*1.12
    y[:]-=.0014
   c[np.hypot(u+.25,w+.29)<.084]=rgb('ffe8ca')""")
src=src.replace("  mesh(k,v,f,m,c,alpha,uv)", """  if not j and ii in (36,38,39):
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
  mesh(k,v,f,m,c,alpha,uv)""")
src=src.replace(" oval('Rolled collar'", " if not j:oval('Rolled collar'")
src=src.replace("s*.153,.016,.29","s*.121,-.017,.313").replace(".049,.036,.105",".046,.056,.098").replace("-.159,.276","-.153-.014*(j-1),.276").replace(".029,.029,.025",".032,.033+.009*(j-1),.028")
src=src.replace("-.198,.289","-.197-.021*(j-1),.289").replace("-.184,.29","-.183-.021*(j-1),.29").replace("-.153,.258","-.156-.019*(j-1),.258").replace("-.176,.262","-.18-.019*(j-1),.26")
src=src.replace("  else:oval('Tag',(0,-.11,.18),(.018,.005,.019),hardware['52515c'])","""  gold=mat('Honey brass','ecb254',metal=.68,rough=.28)
  cloth=mat('Velour','16796f' if j==1 else 'bd253a',grain=72)
  oval('Neckwear',(0,0,.2),(.123,.115,.027),cloth)
  if j==1:
   for s in [-1,1]:
    oval('Bow wing',(s*.031,-.122,.185),(.036,.017,.025),cloth,-s*.19)
    oval('Bow fold',(s*.023,-.136,.185),(.015,.004,.005),knit,-s*.17)
   oval('Bow knot',(0,-.138,.185),(.017,.014,.018),cloth)
   oval('Bell',(0,-.127,.154),(.016,)*3,gold)
   oval('Bell slot',(0,-.142,.151),(.004,.002,.004),nose)
  else:
   oval('Scarf roll',(0,-.004,.184),(.118,.114,.023),cloth)
   oval('Scarf knot',(.07,-.101,.185),(.031,.024,.028),cloth)
   for s in [-1,1]:
    oval('Scarf end',(.074+s*.019,-.118,.14),(.018,.012,.061),cloth,-s*.27)
    for h in [.102,.111]:oval('Woven stripe',(.074+s*.028,-.129,h),(.015,.003,.003),milk,-s*.27)
   oval('Pendant',(0,-.122,.163),(.021,.006,.021),gold)
   oval('Enamel',(0,-.128,.163),(.017,.003,.017),knit)
   for a in range(3):oval('Snow crystal',(0,-.131,.163),(.0016,.001,.013),milk,a*math.pi/3)
  for s in [-1,1]:
   for q in [-1,0,1]:
    oval('Toe',(s*.049+q*.021,-.15,.022),(.016,.025,.019),milk)
""")
src=src.replace(" root.location.z=-min", " rig_pet()\n root.location.z=-min").replace("if o.type=='MESH' for v in o.data.vertices)","if o.type=='MESH' for v in o.data.vertices)")
src=src.replace("r.view_distance=.76","r.view_distance=1.09").replace("r.view_distance=1.45","r.view_distance=1.85").replace("('Biscuit',-.48),('Frost',.48)","('Biscuit',-.47),('Frost',.56)")
src=src.replace("sp.overlay.show_overlays=False","sp.overlay.show_overlays=True;sp.overlay.show_floor=False;sp.overlay.show_axis_x=False;sp.overlay.show_axis_y=False;sp.overlay.show_extras=False;sp.overlay.show_cursor=False")
src=src.replace(" b.ops.wm.save_as_mainfile", " select_rig()\n b.ops.wm.save_as_mainfile")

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
  if k=='Puppy face' and j==2:
   for v in o.data.vertices:
    if v.co.y<-.09:v.co.y-=.021*math.exp(-((v.co.z-.315)/.047)**2-(v.co.x/.05)**2)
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
  n={'ruff':'Chest','haunch':'Hip'+side,'forepaw':'Arm'+side,'Toe':'Paw'+side,'Pinna':'Ear'+side,'Drop ear':'Ear'+side,'Tongue':'Tongue','Neckwear':'Chest','Rolled collar':'Chest'}.get(k,'Head')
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
exec(compile(src,'build.py','exec'))

