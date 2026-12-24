# Reza-V9 — Denim, Jaket Detroit, Fade Rambut & Pembersihan glTF

Model karakter: [`../models/Reza-V9.glb`](../models/Reza-V9.glb) (`41.04 MB`, `452,658` tris, `47` tulang termasuk 3 ruas per jari, `14` morph ekspresi wajah, `38` gambar PNG PBR tersemat, `20` primitif ber-`TANGENT` Lengyel, `0` `bufferViews` mati, `0` material mati).

Versi terdahulu (`Reza-V8.glb`) disimpan utuh tanpa diubah. Default `--cast Reza` di `kit/tools/new-project.mjs` kini mengarah ke `Reza-V9.glb` (alias `--cast reza-v8` tetap tersedia).

## Ringkasan Perbaikan dari Reza-V8 → Reza-V9

1. **Jeans Washed Black Asli (`denim_fabric_04`, Poly Haven CC0):**
   - Mengganti pola garis miring diagonal mirip *corduroy* pada `Reza-V8` dengan foto-scan asli `denim_fabric_04` (sumber CC0: `../Bento-V9/polyhaven/denim_fabric_04/`) yang di-grade ke *washed charcoal-black* ultra-matte (`roughness 0.89–0.99`, normal map `Non-Color` terverifikasi `mean=[0.5, 0.5, 0.999]`).
   - Menambahkan **bibir lipatan dalam *hem* ~`2.8 mm`** (`+340` verts) agar ujung bawah jeans tidak tampak rata seperti kertas.
   - Menyelaraskan warna & kontras **saku tempel belakang** ke bahan denim yang sama (menghilangkan kesan stiker terang).
   - Menghaluskan bayangan AO gelap di pangkal selangkangan depan.
2. **Jaket Detroit Cotton Duck:**
   - Menghaluskan undulasi fisik rib vertikal warisan sweater pada `Carhartt brown washed cotton duck shell` (`3` iterasi *constrained Laplacian smoothing*, tepi kerah/hem/resleting tetap terkunci) agar tampak seperti kanvas bebek datar & terstruktur.
   - Menambahkan garis jahitan **rear shoulder yoke** halus di punggung atas menggunakan benang cokelat-keemasan asli jaket.
3. **Rambut Taper Fade:**
   - Menghaluskan transisi batas bawah `reza_crop_hair_albedo.png` dengan *feathering* bernoise agar menyatu lembut ke kulit kepala.
   - Menurunkan kontras `micro short hair stubble` (`[0.042, 0.028, 0.020]`, `roughness 0.95`).
4. **Teknis, Tangent, Metadata & Registrasi Engine:**
   - Menghitung **`TANGENT` (`VEC4`, Lengyel)** pada seluruh `20` primitif ber-normal-map + UV.
   - Mendesimasi **`Reza | dense sculpted curl clumps`** di Blender 5.1 (`323,202 → 129,280` tris, rasio `0.40`, bobot `100% head`, `TANGENT` Lengyel dihitung ulang) lewat [`swap_curls_opt.mjs`](swap_curls_opt.mjs), menurunkan ukuran GLB dari `48.98 MB → 41.04 MB` (`-16.2%`, nol warning di `audit-character.mjs`).
   - Membersihkan **`50` `bufferViews` tak terpakai** (`0.75 MB` → **`0`**) dan memverifikasi **`0`** material mati.
   - Memperbaiki header `extensionsUsed: ["KHR_materials_emissive_strength"]` agar cocok dengan `Catchlight`.
   - Memperbaiki `asset.extras` dari identitas `Bento` menjadi `Reza` (`version: "V9"`, `channel: "tiredfolks"`, `rig: "47-bones / 3 finger joints per digit"`, `heightM: 1.693`).
   - Mendaftarkan `reza` / `reza-v9` / `reza-v8` di `kit/tools/new-project.mjs` dan menambahkan profil kepribadian `"Reza-V9"` di `characters/humans/performance.json`.
   - Seluruh `47` tulang rig & `14` morph wajah (`Blink`, `Smile`, `Frown`, `Tired`, `Concern`, `MouthOpen`, `LookLeft`, `LookRight`, `LookUp`, `LookDown`, `TiredEyes`, `SquintLeft`, `SquintRight`, `EyesWide`) dipertahankan utuh.

## File Pembangun & Review

- [`make_textures_reza_v9.py`](make_textures_reza_v9.py) — pembangkit peta denim washed black asli & fade rambut halus.
- [`build_reza_v9.mjs`](build_reza_v9.mjs) — perakit glTF deterministik `Reza-V8.glb → Reza-V9.glb`.
- [`Reza-V9.blend`](Reza-V9.blend) — file Blender sumber tersemat dari `Reza-V9.glb`.
- [`studio/out/`](studio/out/) — `10` render inspeksi (`f0000.jpg`–`f0009.jpg`), termasuk perbandingan langsung V8 vs V9 (`f0008.jpg`, `f0009.jpg`).
