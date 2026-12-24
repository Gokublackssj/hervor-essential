#!/bin/bash
# Une las capturas de una carpeta en una hoja: hoja.sh <carpeta> <columnas> <ancho>
cd "$1"; rm -f hoja.jpg; n=$(ls *.jpg | wc -l); f=$(( (n + $2 - 1) / $2 ))
ffmpeg -y -loglevel error -pattern_type none -f concat -safe 0 -i <(for i in *.jpg; do echo "file '$PWD/$i'"; echo "duration 1"; done) -vf "scale=$3:-1,tile=$2x$f:padding=4" -frames:v 1 hoja.jpg 2>/dev/null || {
 args=(); fl=""; k=0; for i in *.jpg; do args+=(-i "$i"); fl+="[$k]scale=$3:-1[v$k];"; k=$((k+1)); done
 for ((j=0;j<k;j++)); do fl+="[v$j]"; done
 ffmpeg -y -loglevel error "${args[@]}" -filter_complex "${fl}concat=n=$k:v=1:a=0,tile=$2x$f:padding=4" -frames:v 1 hoja.jpg; }
