# ProjectVideo (3D Blender + Three.js Cartoon & 3D Anime Studio)

## Instalasi dari GitHub

Branch master menyimpan engine, skill, runtime Three.js, data gerak dan metadata pemeran. Proyek produksi, model, audio dan hasil render tetap lokal. Simpan cadangan aset secara terpisah. Gunakan Node.js 22, Python 3 dan FFmpeg. Render web memerlukan Playwright dan Chromium atau Chrome.

```sh
node setup.mjs
node kit/tools/prepare.mjs .cache/smoke/web
node --test kit/tools/anime-look.test.mjs
```

Setup memasang runtime dan skill workspace tanpa menimpa file lokal yang sudah ada. Sumber skill ada di `skills/projectvideo/`. Untuk produksi, sediakan GLB di `characters/humans/models/` dan `characters/pets/models/` sesuai pemeran. Tes dengan aset memerlukan berkas lokal tersebut.

Standalone workspace untuk produksi video 3D vertikal/horizontal memakai karakter `.glb` buatan **Blender 5.1**, lingkungan/properti prosedural **Three.js** (`kit/`), dan skill `projectvideo`.

## Prinsip Kerja (Konsistensi & Hemat Token)

- **Karakter konsisten (`characters/`):** Semua model karakter & hewan Blender (`.blend`, `.glb`, skrip builder, dan rig/driver pendukung) disimpan di `characters/`. Setiap video baru memakai ulang karakter dari sini; karakter baru dari Blender cukup ditambahkan ke folder ini.
- **Lingkungan & properti (`kit/` + `projects/<nama>/web/`):** Latar belakang, ruangan, pencahayaan, dan alat bantu dibangun secara prosedural dengan **Three.js** (`kit/engine/`) per proyek tanpa perlu merender ulang aset berat.

## Struktur Workspace

- **`characters/`**: Library karakter Blender 5.1 yang konsisten lintas video:
  - `characters/humans/`: Karakter manusia (`models/`, `blender/`, `profiles/`, `scripts/`).
  - `characters/pets/`: Karakter hewan/kucing (`models/`, `blender/`, `scripts/`).
- **`kit/`**: Engine Three.js (`kit/engine/`, termasuk `anime-look.js` untuk 3D Anime), CLI render & persiapan (`kit/tools/prepare.mjs`, `render.mjs`, `character.mjs`, `context.mjs`), dan unit test (`kit/tools/*.test.mjs`).
- **`projects/`**: Khusus proyek video produksi Anda (misalnya `projects/senja-anime/`).
- **`skills/projectvideo/`** *(cermin otomatis di `.agents/skills/projectvideo/`)*: Dokumentasi skill `projectvideo`, alur produksi (`references/production.md`), panduan 3D Anime (`references/anime-3d.md`), dan verifikator ekspor (`scripts/verify_export.py`).
- **`.cache/` & `.python/`**: Cache runtime Three.js dan paket Python/FFmpeg lokal.

## Kontrak Adegan dan Tiredfolks Tanpa Narasi

- Mulai produksi baru dengan `node kit/tools/new-project.mjs <slug> --cast Bento --scene-contract` untuk QA fisik ketat. Isi `web/scene-contract.json` dan hubungkan ID-nya ke pengukuran pose akhir. Proyek lama tetap memakai jalur lama kecuali memilih ikut. Periksa kesamaan stage dengan snapshot kit lewat `node kit/tools/prepare.mjs projects/<slug>/web --check` (tidak menulis).
- Untuk master Tiredfolks, set `audioMode: "foley-only"`, daftar rekaman `soundCues` dan ID `requiredFoley` di resep adegan atau timeline manual. `node kit/tools/studio-run.mjs projects/<slug> --final` memeriksa hasil decode H.264/AAC, durasi, dan cue wajib. Jangan memasukkan narasi palsu, musik, atau suara yang tidak cocok dengan gambar. Jalur master narasi tetap ada.
- Sebelum render penuh, tonton preview **bergerak dan mute** di ukuran ponsel (~360×640) untuk memastikan aksi → akibat → reaksi terbaca tanpa SFX. Periksa juga kontak dari sudut dekat dan playback utuh. Lihat [kontrak dan alur produksi](skills/projectvideo/references/studio-release.md); laporan teknis bukan bukti bahwa akting atau cerita sudah berhasil.

## Peta Modul Inti (`kit/`)

Agar editor/agent langsung memakai helper aktif tanpa salah pilih modul legacy:

| Kategori | File Aktif Utama | Catatan |
|---|---|---|
| **Produksi & CLI** | `new-project.mjs`, `prepare.mjs`, `studio-run.mjs`, `render.mjs`, `context.mjs` | Jalur standar buat project baru → prepare → draft/final render |
| **QA Karakter & Rig** | `audit-character.mjs`, `check-rig.mjs`, `compact-glb.mjs` | Audit glTF/PBR/dead bytes, uji jalan 290 frame headless Node, dan pembersihan GLB |
| **Verifikasi Ekspor** | `skills/projectvideo/scripts/verify_export.py` | Validasi H.264/AAC, durasi, dan audio hasil ekspor |
| **Engine Core** | `glb-actor.js`, `rani-motion.js`, `body-control.js`, `stage-clearance.js`, `mouth-surface.js`, `cast-design.js`, `finish.js` | Loading aktor, rig & walk, solver pose, audit tabrakan/mulut, dan post-process |
| **Visual & Dunia** | `anime-look.js`, `ghibli-env.js`, `studio-world.js`, `film-light.js`, `art-direction.js`, `textile-maps.js` | Look 3D Anime cel-shaded, lingkungan, pencahayaan, dan grading |
| **Opsional / Lanjutan** | `cinema-bridge.js`, `active-ragdoll.js`, `gravity.js`, `hand-rig.js`, `pet-motion.js`, `multilingual.js` | Dipakai sesuai kebutuhan adegan |
| **Legacy / Uji** | `actor.js`, `motion.js`, `studio.js`, `*.test.mjs`, `test_*.py` | Simpan untuk kompatibilitas lama & unit test (`node --test "kit/tools/*.test.mjs"`) |

## Perintah Cepat (Windows PowerShell)

```powershell
# Siapkan folder web proyek baru
node kit/tools/prepare.mjs projects/<nama>/web

# Audit & uji karakter GLB (termasuk GLB bertekstur PBR)
node kit/tools/audit-character.mjs characters/humans/models/Bento-V15.glb characters/humans/models/Reza-V9.glb
node kit/tools/check-rig.mjs characters/humans/models/Bento-V15.glb characters/humans/models/Reza-V9.glb

# Jalankan seluruh tes engine 3D
node --test "kit/tools/*.test.mjs"

# Blender 5.1 headless untuk ekspor / pembaruan aset karakter .blend -> .glb
& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" -b <script.py>
```
