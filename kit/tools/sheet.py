#!/usr/bin/env python3
"""Build a contact sheet. Optionally render just the selected frames first."""
import argparse
from pathlib import Path
import re
import subprocess
from PIL import Image, ImageDraw

def selected(spec):
    if not re.fullmatch(r'\d+(-\d+)?(,\d+(-\d+)?)*',spec):
        raise ValueError("Use frame numbers and inclusive ranges, e.g. 0,25,50-54")
    order={}
    for span in spec.split(','):
        bounds=list(map(int,span.split('-')))
        if bounds[-1]<bounds[0]:
            raise ValueError("Descending frame range")
        order.update(dict.fromkeys(range(bounds[0],bounds[-1]+1)))
    return list(order)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('frames_dir',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('cols',nargs='?',type=int,default=7)
    parser.add_argument('--frames')
    parser.add_argument('--web',type=Path)
    parser.add_argument('--width',type=int,default=540,help='render width when using --web')
    parser.add_argument('--tile',type=int,default=270)
    parser.add_argument('--labels',action='store_true')
    a=parser.parse_args()
    if a.cols<1 or a.tile<16 or a.width<16:
        parser.error('Invalid columns or width')
    if a.web and not a.frames:
        parser.error('--web requires --frames')
    if a.frames:
        try:
            ids=selected(a.frames)
        except ValueError as e:
            parser.error(str(e))
        files=[a.frames_dir/f'f{i:04d}.jpg' for i in ids]
    else:
        files=sorted(a.frames_dir.glob('f*.jpg'))
    if not files or a.output.resolve() in {p.resolve() for p in files}:
        parser.error('Supply input frames and a separate output')
    if a.web:
        import os
        if os.getenv('VIDEOAI_AUDIT')=='1':
            parser.error('Audit-only mode cannot generate a preview')
        if a.frames_dir.resolve()==a.web.resolve() or a.web.resolve() in a.frames_dir.resolve().parents or a.web.resolve() in a.output.resolve().parents:
            parser.error('Keep render outputs outside web')
        subprocess.run(['node',Path(__file__).with_name('render.mjs'),a.web,a.frames_dir,a.frames,str(a.width)],check=True)
    cols=min(a.cols,len(files))
    w,h=a.tile,round(a.tile*16/9)
    row=h+(18 if a.labels else 0)
    sheet=Image.new('RGB',(cols*w,row*((len(files)+cols-1)//cols)),'#261e32')
    draw=ImageDraw.Draw(sheet)
    for i,file in enumerate(files):
        x,y=i%cols*w,i//cols*row
        with Image.open(file) as im:
            sheet.paste(im.resize((w,h),Image.Resampling.LANCZOS),(x,y))
        if a.labels:
            draw.text((x+6,y+h+2),file.stem,fill='#fff0cf')
    a.output.parent.mkdir(parents=True,exist_ok=True)
    sheet.save(a.output,quality=88)
    print(a.output,len(files),'frames')

if __name__=='__main__':
    main()

