from PIL import Image, ImageDraw, ImageFont, ImageOps
from pathlib import Path
p=Path(__file__).resolve().parent
r=p/'studio'/'delivery'
font=lambda n,b=False: ImageFont.truetype(r'C:\Windows\Fonts\segoeui'+('b' if b else '')+'.ttf',n)
sheet=Image.new('RGB',(1730,1055),'#252A25');d=ImageDraw.Draw(sheet)
d.text((35,17),'BENTO V4',font=font(54,True),fill='#F6EDDF')
d.text((39,86),'CREWNECK RAJUT  /  PERBANDINGAN DENGAN CAHAYA SAMA',font=font(20,True),fill='#BCCEBA')
d.line((39,122,1690,122),fill='#5F6D62',width=2)
for f,x,y,w,h,cr,caption in [
 (7,39,170,384,830,(0,76,720,1205),'V3'),
 (0,441,170,372,830,(0,76,720,1205),'V4'),
 (1,845,170,259,480,(0,25,720,1280),'DEPAN'),
 (2,1130,170,259,480,(0,25,720,1280),'PROFIL'),
 (5,1415,170,277,480,(0,70,720,1185),'BELAKANG'),
 (4,857,713,376,290,(134,285,580,665),'BLINK'),
 (6,1268,713,406,290,(56,460,624,881),'SENYUM & DETAIL IRIS')]:
 im=Image.open(r/f'f{f:04}.jpg').crop(cr)
 im=ImageOps.contain(im,(w,h),Image.Resampling.LANCZOS)
 sheet.paste(im,(x+(w-im.width)//2,y));d.text((x,y-31),caption,font=font(20,True),fill='#E0EBD7')
d.text((39,856),'Rib rajut di kerah, manset, dan kelim.',font=font(22),fill='#DDE9D6')
d.text((39,895),'Tanpa tudung, tali, atau saku kanguru.',font=font(22),fill='#DDE9D6')
sheet.save(p/'Bento-V4-Perbandingan.jpg',quality=94,subsampling=0)
Image.open(r/'f0000.jpg').save(p/'Bento-V4-Hero.jpg',quality=97,subsampling=0)
