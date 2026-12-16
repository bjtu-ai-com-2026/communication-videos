$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$target=Join-Path $PSScriptRoot '哪只鸭子在学猫叫.mp4'
ffmpeg -hide_banner -loglevel error -y -i check/film.mp4 -i check/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -movflags +faststart -metadata 'title=哪只鸭子在学猫叫？' -metadata 'comment=通信原理 · 香农自信息量' $target
if($LASTEXITCODE){throw 'Mux failed'}
ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate,duration,nb_frames,sample_rate,channels -show_entries format=size,duration $target
ffmpeg -hide_banner -xerror -loglevel error -i $target -f null -
if($LASTEXITCODE){throw 'Decode failed'}
