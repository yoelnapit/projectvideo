# Run from this episode directory with the locally staged engine.
$ErrorActionPreference='Stop'
$ff='../../.python/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe'
function Assert-LocalStep { if($LASTEXITCODE -ne 0){throw "Production step failed ($LASTEXITCODE)"} }
foreach($lang in @('id','en','traffic','shoe')){
 & $ff -v error -y -i inputs/$lang.mp3 -ar 48000 -ac 1 -f f32le work/$lang.raw
 Assert-LocalStep
}
node timing.mjs
Assert-LocalStep
node score.mjs
Assert-LocalStep
foreach($lang in @('id','en','bed')){
 & $ff -v error -y -f f32le -ar 48000 -ac 2 -i work/$lang-mix.raw work/$lang-mix.wav
 Assert-LocalStep
}
foreach($lang in @('id','en')){
 & $ff -v error -y -f f32le -ar 48000 -ac 1 -i work/$lang-sync.raw work/$lang-sync.wav
 Assert-LocalStep
}
$env:VIDEOAI_AUDIT='0'
$env:VIDEOAI_CHECK='1'
node ../../kit/tools/render.mjs web work/full 0-2579
Assert-LocalStep
$ErrorActionPreference='Stop'
& $ff -y -v error -framerate 30 -i work/full/f%04d.jpg -c:v libx264 -preset veryfast -crf 15 -pix_fmt yuv420p -movflags +faststart -an out/Project-Luna-01-master-V3.mp4
if($LASTEXITCODE){throw 'master'}
foreach($lang in @('id','en')){
& $ff -y -v error -i out/Project-Luna-01-master-V3.mp4 -i work/$lang-mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -movflags +faststart out/Project-Luna-01-$lang-V3.mp4
if($LASTEXITCODE){throw 'mux'}
& 'C:/Program Files/Blender Foundation/Blender 5.1/5.1/python/bin/python.exe' ../../skills/projectvideo/scripts/verify_export.py out/Project-Luna-01-$lang-V3.mp4 work/$lang-sync.wav --master work/$lang-mix.wav --ffmpeg $ff
if($LASTEXITCODE){throw 'verify'}
}


