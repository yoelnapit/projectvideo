# Library Karakter (`characters/`)

Folder ini berisi semua karakter 3D buatan Blender 5.1 agar tetap **konsisten di setiap video** dan **hemat kuota token** (tidak perlu memahat ulang tiap proyek).

## Struktur

- **`humans/`** — Karakter manusia (`Hana`, `Rani`, `Sari`, dan varian):
  - `humans/models/` — File `.glb` siap pakai untuk video (`Hana.glb` gaya 3D anime, `Rani-16.2.glb`, `Rani-v4.glb`, `variants/`).
  - `humans/blender/` — File `.blend` sumber pahatan & rig.
  - `humans/profiles/` — Profil variasi karakter (mis. `sari.json`).
  - `humans/scripts/` — Skrip rig, cek, & pahatan Blender.
- **`pets/`** — Karakter hewan/kucing (`Biscuit`, `Frost`, `Miso`):
  - `pets/models/` — File `.glb` siap pakai (`Biscuit.glb`, `Frost.glb`, `Miso.glb`).
  - `pets/blender/` — File `.blend` sumber (`Biscuit.blend`, `Frost.blend`, `Miso.blend`, `Pets.blend`).
  - `pets/scripts/` — Skrip build, rig, & ekspor Blender.

## Menambah Karakter Baru dari Blender
Lihat panduan lengkap tulang, morph, dan skala di [RIG-STANDARD.md](RIG-STANDARD.md).
1. Simpan `.blend` sumber di `humans/blender/` atau `pets/blender/` (atau subfolder karakter baru).
2. Ekspor `.glb` siap pakai ke `humans/models/` atau `pets/models/`.
3. Panggil file `.glb` tersebut di `projects/<nama-proyek>/web/scene.mjs`, sementara latar belakang dan properti dibuat di Three.js.
