# Gaya cetak ProjectVideo

Acuan aktif untuk cerita baru adalah **Ikan Kertas**. Putar `projects/ikan-kertas/out/ikan-kertas.mp4` di workspace, atau lihat `poses.jpg` di folder yang sama. Untuk proyek Penjaga Lentera yang sedang dilanjutkan, [palet awal](../assets/style/tokens.mjs) dan [adegan aslinya](../assets/style/study.mjs) tetap tersedia.

Untuk manusia 3D di `human.js`, pilih `collar: 'pointed'` (bawaan) atau `'rounded'` sesuai potongan baju, terpisah dari gaya rambut. Gunakan `collarColor` untuk warna khusus. Pertahankan pilihan antaradegan. Periksa lipatan di bahu, bukaan tengah dan kancing dari depan, samping dan saat menoleh. Lihat baris bawah `projects/titip-cahaya/out/kerah.png`.

Untuk baju yang dimasukkan ke celana pada rig manusia terbaru, panggil `actor.tucked()` setelah `pose()` di `inspectFrame` dan laporkan hasil false. Periksa juga batas sabuk, celana dan ujung lengan saat badan paling miring. Lihat `projects/titip-cahaya/out/outfit.jpg` (hasil baru di bawah).

| Ciri yang dipertahankan | Yang dirancang per cerita |
| --- | --- |
| Siluet tokoh terbaca sekecil layar ponsel. Garis luar berwarna tinta, detail dalam lebih tipis. | Pilih kontur rambut atau kepala, postur, serta satu detail yang mengungkap pekerjaan atau watak. Kacamata bundar dan celemek berjahit adalah milik penjilid buku. |
| Bidang warna seperti lapisan tinta cetak. Serat halus, bayangan berwarna, dan satu aksen terang membawa mata ke aksi. | Pilih warna tinta gelap, dua pigmen utama, warna kertas dan satu aksen. Sesuaikan terang-gelap dengan suasana. Preset dan palet awal ada di `engine/print-look.js` dalam kit. |
| Dunia punya volume. Latar jauh boleh berupa ilustrasi. Letakkan permukaan pijakan, furnitur dan properti yang disentuh dalam ruang 3D. | Pilih bahan yang menggerakkan cerita. Pada contoh, lipatan halaman berubah menjadi sirip. Pada cerita lain bisa berupa serat kain yang tertarik atau pantulan air yang pecah. |
| Akting berawal dari perhatian tokoh. Beri jeda sebelum keputusan dan tunjukkan akibatnya. | Pilih kapan mata bergerak, badan menyusul, telapak menahan atau melepas benda, lalu aksesori berhenti. Sesuaikan jeda dengan performa narator. |
| Bunyi punya sumber dan waktu yang terbaca. | Tentukan bunyi khas bahan, ruang yang hening, dan titik masuk atau selesai frasa musik untuk cerita itu. |

Simpan keputusan pemeran, bahan, cahaya dan aksen di catatan singkat proyek. Lihat pembuka, kontak terpenting dan hasil aksinya bersama pada ukuran ponsel. Periksa arah pandangan, tangan, siluet dan ruang gerak di tepi gambar. Pada produksi panjang, cocokkan juga shot lebar, medium dan detail. Bandingkan retensi jika pengguna menyediakan data penayangan.

Untuk pemeran yang berputar, siapkan gambar depan, tiga perempat, samping, tiga perempat belakang dan belakang dengan ciri desain yang konsisten. Gambar ulang kontur hidung, rahang, rambut, kerah dan jahitan tiap sudut. Cocokkan posisi landmark dan sambungan sendi dari satu gambar ke gambar berikutnya. Gunakan tinta, bidang warna dan arsiran yang tetap terbaca saat close-up. Karakter dibawa sebagai ilustrasi 2D di panggung 3D.

Tetapkan palet per cerita dengan acuan dari frame sebenarnya. Untuk fajar mendung, gunakan biru kelabu sebagai bidang luas dan amber sebagai aksen pada benda yang menyala. Simpan perbedaan nilai terang antara wajah, pakaian, dan latar. Pada close-up, singkirkan garis sendi ganda, detail wajah yang keluar dari bentuk kepala, dan tekstur yang mengganggu siluet.

Untuk set 3D yang muncul berulang, pilih satu motif arsitektur dan ulangi bentuknya pada skala berbeda. Modelkan bagian yang menangkap cahaya atau terbaca lewat paralaks, seperti kusen yang masuk ke dinding, bibir meja, ukiran jam, dan rel rak. Bedakan tepi, bahan, dan nada warna antarbidang. Susun properti dengan ukuran dan jarak yang bervariasi. Periksa satu establishing shot dan satu sudut menyilang sebelum produksi penuh. Pakai pencahayaan dan komposisi berbeda saat kembali ke set yang sama dengan emosi berbeda.

Bedakan setiap lokasi lewat denah, siluet arsitektur, bahan dominan dan arah cahaya. Pakai dua atau tiga zona yang membantu aksi jika cerita berlangsung lama di satu lokasi. Misalnya, teras meja di bawah kanopi, pintu masuk di sisi bangunan, dan area parkir di tepi jalur. Beri tiap zona siluet dan kedalaman yang berbeda sambil menjaga hubungan ruang saat kamera berpindah.

Bedakan tokoh sejak siluet kepala, rahang, alis, dan potongan pakaian. Gambar lipatan, lapel, manset, dan sol mengikuti bentuk potongannya. Pilih satu detail khas yang terbaca di shot medium, lalu cek satu crop wajah dan satu pose seluruh tubuh pada hasil ekspor. Pada set, sesuaikan ketebalan benda, garis nat, kusen, dan perangkat lampu dengan skala tokoh. Sisakan ruang negatif di area aksi sebelum menambah detail.

Tetapkan rambut wajah sebagai ciri yang ditentukan pada desain tokoh. Pada wajah tanpa rambut wajah, gunakan gradasi warna kulit dan aksen pipi yang lembut. Periksa apakah bayangan rahang terlihat seperti jenggot pada ukuran ponsel. Kaitkan kerah dan lapel ke bukaan baju, manset ke garis pergelangan, serta sepatu ke arah tumit dan ujung kaki. Beri sepatu bentuk ujung yang terbaca, bidang atas, dan garis sol yang mengikuti pijakan.

Untuk tampilan sinematik, pilih arah cahaya utama, isi bayangan, dan cahaya tepi sesuai lokasi. Beri karakter 2D pencahayaan yang searah melalui warna ilustrasinya. Ukur fokus dari kedalaman subjek dalam ruang kamera dan gunakan `createFinish` dengan `focus`, `cinf`, dan `near` untuk bokeh. Letakkan sumber cahaya kecil jauh di belakang subjek. Periksa mata, tangan yang menyentuh properti, dan tepi rambut di MP4 sebelum memilih kuatnya blur.

Untuk kendaraan, buat siluet bodi, roda, engsel, kaca, setang, dan dudukan terbaca pada sudut kamera yang dipakai. Sisakan bidang transparan di sekitar kepala pengemudi. Bedakan pemeran latar lewat bentuk rambut atau helm, potongan pakaian, tinggi, dan palet. Periksa skala artefak jalan seperti drainase, marka, dan trotoar terhadap roda serta pejalan kaki.

Kit ada di `kit/`. Jalankan `node kit/tools/new-project.mjs <slug> --style anime-3d --cast Rani` dari root workspace untuk membuat proyek baru lengkap dengan runtime dan karakter. Pilih modul dari `kit/engine/` sesuai adegan yang dirancang.

Assign footwear by character, wardrobe and activity. Draw heel, toe box, upper and sole with a distinct silhouette for each design, using the planted foot contact as the ground line. For interiors, choose floor material by function and use realistic module sizes. Use the kit's `carpetTiles` for low-contrast office carpeting where it suits the set.

Untuk kostum, pilih siluet yang jelas, bidang warna yang tenang dan detail yang mengikuti konstruksi kain. Tempatkan kancing pada tali, jahitan pada tepi kain dan lipatan mengikuti tarikan sendi. Hindari motif yang bertabrakan dengan tangan. Letakkan bahu di dalam badan, sambungkan kontur lengan atas dan bawah pada siku yang sama, lalu tutupi pangkal tangan dengan manset. Periksa gambar saat istirahat, menjangkau, menekuk dan melepas pada ukuran ponsel serta skala penuh. Pastikan rambut dan aksesori tidak terpotong oleh batas kartu maupun kamera.

## Profil, putaran dan warna Senja Mint

Lihat projects/bintang-kecil/out/nara.jpg dan projects/bintang-kecil/out/putaran.jpg untuk profil dan putaran Nara. Gambar batas dahi, batang hidung, bibir dan dagu sebagai satu kontur saat profil. Sembunyikan mata jauh saat melewati batang hidung. Periksa agar garis senyum tidak menyentuh garis pipi dan hidung bagian dalam tidak tergambar dua kali. Geser telinga, poni dan aksesori mengikuti arah pandang. Pertahankan proporsi mata dekat.

Untuk adegan malam, gunakan palet Senja Mint sebagai titik awal. Tinta terung #241739, langit nila #171541 ke ungu #49329B dan lembayung #DD5EA1, kain mint #58DABA, aksen koral #FF475C, cahaya madu #FFCB57. Pisahkan tokoh dari latar melalui terang-gelap. Simpan cahaya paling terang untuk pusat aksi. Sesuaikan pigmen dengan cerita dan pertahankan warna kulit tiap tokoh.
