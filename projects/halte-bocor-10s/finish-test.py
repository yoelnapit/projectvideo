from pathlib import Path
import subprocess as sp, wave, json, sys, re
from PIL import Image, ImageDraw
p=Path(__file__).resolve().parent
root=p.parent.parent
out=p/'out';out.mkdir(exist_ok=True)
ff=next((root/'.python/imageio_ffmpeg/binaries').glob('*.exe'))
silent=p/'work'/'silence-clock.wav'
with wave.open(str(silent),'wb') as w:
 w.setparams((1,2,48000,0,'NONE','not compressed'));w.writeframes(b'\0'*(48000*10*2))
frames=p/'work'/'full'
seq=sorted(frames.glob('f[0-9][0-9][0-9][0-9].jpg'))
assert [x.stem for x in seq]==[f'f{i:04d}' for i in range(300)]
mov=out/'Setetes-Lagi-Ari.mp4'
sp.run([str(ff),'-y','-hide_banner','-v','error','-framerate','30','-i',str(frames/'f%04d.jpg'),'-i',str(silent),'-map','0:v:0','-map','1:a:0','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-c:a','aac','-b:a','80k','-t','10','-movflags','+faststart',str(mov)],check=True)
r=sp.run([sys.executable,str(root/'skills/projectvideo/scripts/verify_export.py'),str(mov),str(silent),'--ffmpeg',str(ff),'--width','720','--height','1280','--fps','30'],capture_output=True)
print(r.stdout.decode('utf8','replace'),r.stderr.decode('utf8','replace'),flush=True);r.check_returncode()
ks=[12,43,122,169,177,217,223,243,290];thumbs=[]
for n in ks:
 raw=sp.check_output([str(ff),'-hide_banner','-loglevel','error','-ss',f'{n/30:.6f}','-i',str(mov),'-an','-frames:v','1','-vf','scale=180:320','-pix_fmt','rgb24','-f','rawvideo','pipe:1'])
 im=Image.frombytes('RGB',(180,320),raw);thumbs.append(im)
board=Image.new('RGB',(3*190+16,3*347+18),'#152626');dr=ImageDraw.Draw(board)
for i,(im,n) in enumerate(zip(thumbs,ks)):
 x=10+i%3*190;y=10+i//3*347;board.paste(im,(x,y));dr.text((x+1,y+323),f'{n/30:05.2f} s',fill='#fbdfa9')
board.save(out/'Setetes-Lagi-QA.jpg',quality=92)
print('READY',mov,mov.stat().st_size,'bytes',p,flush=True)
