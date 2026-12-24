# Bento-V9 — Sumber Tekstur & Catatan Teknis

Model karakter: [`../models/Bento-V9.glb`](../models/Bento-V9.glb) (59.55 MB, 27 peta tekstur PBR PNG tersemat, 17 tulang rig standar, morph `Blink` & `Smile` utuh dari `Bento-V7.glb`).

Versi terdahulu (`Bento.glb`, `Bento-V4.glb`–`Bento-V8.glb`) tidak diubah. Default `--cast Bento` di `kit/tools/new-project.mjs` kini mengarah ke `Bento-V9.glb` (dengan alias `--cast bento-v7` dan `--cast bento-v1` tetap tersedia), dan profil kepribadian `"Bento-V9"` sudah ditambahkan ke `characters/humans/performance.json`.

## Referensi & Sumber Foto-Scan PBR (CC0 — Poly Haven)

Seluruh peta dasar diunduh dalam resolusi 1K PNG dari [Poly Haven](https://polyhaven.com) (lisensi **CC0 / Public Domain**, bebas dipakai komersial maupun non-komersial tanpa kewajiban royalti):

- **`denim_fabric_04`** (`diff`, `nor_gl`, `rough`) — https://polyhaven.com/a/denim_fabric_04  
  Dipakai pada skala asli 1K untuk serat *slub* vertikal & twill katun halus pada jeans vintage (`denim_worn_*.png`).
- **`denim_fabric`** (`diff`, `nor_gl`, `rough`) — https://polyhaven.com/a/denim_fabric  
  Diunduh sebagai referensi patina denim.
- **`knitted_fleece`** (`diff`, `nor_gl`, `rough`) — https://polyhaven.com/a/knitted_fleece  
  Dipakai untuk sweater hitam-charcoal, rib leher/manset/hem, kaus kaki oat, serta lapisan serat halus pada kupluk fisherman rib.
- **`brown_leather`** (`diff`, `nor_gl`, `rough`) — https://polyhaven.com/a/brown_leather  
  Dipakai tanpa jahitan tengah (*seamless*) untuk kulit sapi full-grain berpori pada `BootsV9` (di-tint obsidian black).

*(Catatan: `fabric_leather_02` sempat diunduh untuk perbandingan tetapi tidak dipakai karena memiliki garis jahitan vertikal di tengah.)*

## Perbaikan Utama dari Bento-V8 → Bento-V9

1. **Kupluk (*Beanie*):**
   - Peta `beanie_*.png` dibangun dengan 24 kolom rib *fisherman* 2-ply berjahitan huruf-V (*V-stitch*) + serat halus `knitted_fleece` + bintik lint + label kanvas oat halus.
   - Pusat sumbu UV mengikuti kemiringan puncak kupluk (`(0, -0.034)` → `(-0.0366, -0.0694)` di `y = 1.695`) dengan *wrap-seam splitting* (`fixCylinderSeam`).
2. **Sweater:**
   - Memakai `knitted_fleece` asli pada warna *matte charcoal-black* (`roughness 0.87–0.99`).
   - Klasifikasi lengan vs badan memakai **bobot tulang asli (`JOINTS_0`/`WEIGHTS_0`)** dan proyeksi **parallel-transport** pada rantai tulang `arm → elbow → hand` sehingga tidak ada lagi peregangan diagonal, garis sambungan siku, maupun batas bahu tajam.
   - Pemuatan `nor_gl.png` & `rough.png` diperbaiki ke `colorspace='Non-Color'` (diverifikasi otomatis oleh `verify_normals()` → `mean=[0.5, 0.5, 0.975..0.999]`).
3. **Jeans Washed Indigo Lurus (Tanpa Lipatan Bawah & Tanpa Kilau):**
   - Menghapus primitif `Bento worn denim cuff` sepenuhnya dan membuang segitiga *tucked cap* lama (`origY < 0.295`) sehingga ujung kaki bawah lurus rapi tanpa gerigi (*zero sawtooth*).
   - Menghapus ekstensi warisan `KHR_materials_sheen` (`[1, 1, 1]` putih) dan `KHR_materials_specular` dari `Bento washed indigo denim` dan `OatSock` — inilah penyebab utama kilau keperakan pada sisi dan ujung bawah jeans di V7/V8/V9 awal.
   - Peta `denim_worn_*.png` memakai `denim_fabric_04` native 1K, *fade* paha/lutut, *whiskers*, *honeycombs* belakang, *stacking* pergelangan, jahitan rantai hem & samping *tobacco-gold*, serta *roughness* ultra-matte `0.90–0.99`.
   - Normal vertex jeans dihitung ulang agar ujung bawah tidak membentuk pita bayangan gelap.
4. **BootsV9 & Bebas Clipping Kaus Kaki:**
   - Poros *shaft* dan *padded collar* boots dipusatkan tepat pada sumbu `OatSock` (`x = ±0.1102, z = 0.0`).
   - Seluruh 6 pasang *eyelet* kuningan, lidah kulit (*gusset tongue*), tali kepang 3D, *backstay* belakang melengkung, *heel block* membulat, dan gesper kuningan berongga 4-batang dipasang analitis menempel tepat pada permukaan *vamp* dan *shaft*.
   - Bagian bawah `OatSock` (`y < 0.236`) dirapatkan ke dalam radius `0.044–0.060 m` sehingga bebas *clipping* (`0.00 mm`) dari segala sudut 360°.

## File Pembangun

- [`build_textures_v9.py`](build_textures_v9.py) — komposisi & verifikasi 27 peta PBR PNG (`textures/`).
- [`build_boots_v9.py`](build_boots_v9.py) — generator geometri Blender 5.1 untuk `BootsV9.glb`.
- [`assemble_bento_v9.mjs`](assemble_bento_v9.mjs) — perakit glTF deterministik berbasis `Bento-V7.glb` (menjaga topologi bibir `MouthLine`/`WarmLip`, `Blink`/`Smile`, dan 17 tulang rig utuh).
- [`studio/out/`](studio/out/) — 12 frame render inspeksi Three.js (`f0000.jpg`–`f0011.jpg`).
