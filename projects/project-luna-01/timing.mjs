import fs from 'node:fs'
const rows=`0.25|0|0|Awak mau pindah ke Bulan.|I'm moving to the Moon.
2|1.69|1.57|Serius.|Seriously.
3.13|2.74|2.62|Bukan liburan.|Not for a holiday.
4.6|4|3.75|Udah capek kali hidup di Konoha ini.|I'm tired of life down here.
8.12|7.37|6.66|Pagi habis di jalan,|Mornings in traffic,
9.96|9.06|8.27|siang di kantor,|days at work,
11.55|10.36|-|malam masih mikirin kerjaan.|evenings thinking about work.
13.6|12.26|11.32|Pas gajian, belum sempat senang,|Before I can enjoy payday,
15.95|14.49|13.02|tagihan udah datang duluan.|the bills are already waiting.
18.52|16.27|14.87|Kemarin awak sempat cari tempat tinggal baru.|Yesterday, I looked for somewhere else to live.
21.36|18.78|17.47|Di kota lain pun kayaknya hidup bakal gitu-gitu aja.|Another city would probably be more of the same.
24.78|22.04|20.1|Mau pindah negara?|Moving abroad?
26.2|23.36|21.26|Lihat harga tiket aja udah pusing.|The ticket prices alone gave me a headache.
29.55|25.55|23.9|Malam ini, pas lagi duduk dekat jendela,|Tonight, sitting by my window,
32.42|28.28|26.25|kulihat Bulan.|I looked up at the Moon.
34.1|29.47|27.67|Cantik kali dari sini.|Beautiful, isn't it?
36.02|31.16|29.23|Terus kepikiran,|Then I thought,
37.28|32.32|30.25|kenapa nggak sekalian pindah ke sana?|why not move there instead?
39.62|34.27|32.26|Kalau berhasil,|If it works,
40.79|35.37|-|mau kubangun rumah sendiri.|I'll build my own house.
42.54|36.88|34.73|Nggak perlu mewah.|Nothing fancy.
43.87|37.97|35.94|Cukup ada tempat tidur,|Just a bed, a kitchen,
45.62|39.44|37.63|dapur, sama jendela buat melihat Bumi.|and a window overlooking Earth.
48.9|41.89|39.56|Siapa tahu, suatu hari ada orang lain yang mau menyusul.|Maybe one day, other people will join me.
52.35|45.17|42.07|Bisa jadi kita malah membangun satu kampung di sana.|We might even build an entire village up there.
55.32|48.04|44.84|Tapi jangan jauh-jauh dulu.|But let's not get ahead of ourselves.
57.62|49.96|47.05|Untuk sampai ke Bulan, awak butuh roket.|To reach the Moon, I'll need a rocket.
60.22|52.41|49.4|Dan sekarang, awak bahkan belum tahu harus mulai dari mana.|And right now, I don't even know where to begin.
64.15|55.93|52.06|Jadi malam ini,|So tonight,
65.55|57.24|53.09|kubersihkan meja,|I'm clearing my desk,
67.02|58.57|54.48|kubuka buku,|opening my books,
68.24|59.69|55.52|dan mulai belajar.|and getting to work.
69.79|61|56.79|Besok, garasi belakang rumah mau kujadikan bengkel.|Tomorrow, my garage becomes a workshop.
73.4|64.11|59.59|Semangat kali awak.|I'm feeling pretty confident.
75.7|65.71|61.36|Padahal minggu lalu, rak sepatu aja masih miring kubuat.|Last week, I couldn't even build a shoe rack properly.`.split('\n').map(r=>r.split('|'))
const hz=48000,N=86*hz
const fmt=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23).replace('.',',')
function wrap(t){if(t.startsWith('Padahal minggu lalu,'))return t.replace('lalu, ','lalu,\n');if(t.startsWith('Maybe one day,'))return t.replace('day, ','day,\n');if(t.length<=31)return t;let i=t.indexOf(' ',t.length/2-4);return t.slice(0,i)+'\n'+t.slice(i+1)}
for(const [i,lang] of ['id','en'].entries()){
 const buf=fs.readFileSync('work/'+lang+'.raw'),raw=new Float32Array(buf.buffer,buf.byteOffset,buf.length/4)
 const voice=new Float32Array(N)
 const segments=rows.filter(r=>r[i+1]!=='-')
 for(const [k,r] of segments.entries()){
  const next=segments[k+1],start=Math.round(hz*r[i+1]),end=next?Math.round(hz*next[i+1]):raw.length,at=Math.round(hz*r[0])
  if(next&&at+end-start>hz*next[0]+1)throw Error(r)
  voice.set(raw.subarray(start,end),at)
 }
 fs.writeFileSync('work/'+lang+'-sync.raw',Buffer.from(voice.buffer))
 fs.writeFileSync('out/Project-Luna-01-'+lang+'.srt',rows.map((r,k)=>[k+1,fmt(+r[0])+' --> '+fmt((rows[k+1]?.[0]??79.22)-.03),wrap(r[i+3])].join('\n')).join('\n\n')+'\n')
}
fs.writeFileSync('inputs/cues.json',JSON.stringify(rows,null,2))



