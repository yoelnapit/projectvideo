from pathlib import Path
p=Path(__file__).parent
exec((p/'v3.py').read_text().split("exec(compile(src,'headsets.py'")[0])
src=src.replace('studio-v3','studio-v4').replace('out/Pets.blend','studio-v4/Pets.blend')
src=src.replace("trim if h=='52515c' else h","{'52515c':'292929','23232c':'171717','14121a':'101010'}.get(h,h)")
for old,new in [('613522','141414'),('172435','101010'),('db9d51','292929'),('b6d4e7','292929'),('21594e','171717'),('b8cbdb','171717'),('302422','121212'),('192134','121212'),('382522','101010'),('175047','643a24'),('203454','1c1b1c'),('dba660','966241'),('62c9e0','393838'),('283e39','643a24'),('22273d','1c1b1c')]:
 src=src.replace(old,new)
src=src.replace("    c[:]+=textile",'''    if j==2:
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
    c[:]+=textile''')
src=src[:src.index("  gold=mat")]+'''  leatherband=mat('Chestnut collar' if j==1 else 'Oxblood collar','48231c' if j==1 else '702732',grain=94)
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
'''+src[src.index("  for s in [-1,1]:\n   for q in [-1,0,1]:"):]
src=src.replace(' rig_pet()',' rig_pet()\n if j:sit_action()')
src=src.replace("for name,x in", "for name,x in")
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

rigsrc=text[text.index('def select_rig'):].replace(" bone('Head',"," if j:bone('Breath',(0,0,0),(0,0,.155),'Chest')\n bone('Head',").replace("'ruff':'Chest'","'ruff':'Breath' if j else 'Chest'")
exec(compile(rigsrc,'support.py','exec'))
exec(compile(src,'pets4.py','exec'))

