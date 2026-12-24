# Standar Rig & Ekspor Karakter Blender (`characters/`)

Gunakan standar ini saat membuat atau mengekspor karakter baru di Blender 5.1 agar langsung kompatibel dengan driver gerak `kit/engine/` tanpa perlu menulis ulang driver per karakter.

## 1. Skala & Orientasi Dunia
- **Skala:** `1 unit Blender = 1 meter`.
- **Posisi dasar:** Telapak kaki / cakar menyentuh lantai `Y = 0` di Three.js (`Z = 0` di Blender sebelum ekspor glTF).
- **Arah hadap:** Karakter menghadap `+Z` di Three.js (`-Y` di Blender).
- **Format ekspor:** glTF Binary (`.glb`) dengan *Apply Modifiers*, *Skinning*, dan *Shape Keys* aktif.

## 2. Standar Karakter Manusia (`rani-motion.js`)
Driver `raniDriver(actor)` mewajibkan nama tulang (*bones*) berikut pada rig:
- **Pusat & Badan:** `hips`, `spine`, `head`
- **Lengan (Kiri `L` / Kanan `R`):** `armL`, `armR`, `elbowL`, `elbowR`, `handL`, `handR`
- **Kaki (Kiri `L` / Kanan `R`):** `thighL`, `thighR`, `shinL`, `shinR`, `footL`, `footR`
- **Alis:** `browL`, `browR`
- **Jari Opsional (untuk mode genggaman penuh):** `ThumbL`/`R`, `IndexL`/`R`, `MiddleL`/`R`, `RingL`/`R`, `LittleL`/`R`

**Shape Keys / Morph Targets Wajib:**
- `Blink` (kedip mata), `Smile` (senyum)
- Opsional untuk tatapan & ekspresi lanjutan: `LookLeft`, `LookRight`, `LookUp`, `LookDown`, `Frown`
- Material mata: beri nama `Ivory` untuk sklera dan `Catchlight` untuk kilau mata agar otomatis meredup saat berkedip.

## 3. Standar Karakter Hewan / Kucing (`pet-motion.js`)
- Simpan `.blend` sumber di `characters/pets/blender/` dan ekspor `.glb` ke `characters/pets/models/<Nama>.glb`.
- Jalankan `export_pets.py` untuk menghasilkan pasangan `<Nama>.glb` dan `<Nama>.json` (digest verifikasi untuk `stage-pets.mjs`).
- Pastikan nama mesh cakar depan diawali `Toe` atau `forepaw` agar deteksi kontak lantai dan sentuhan berjalan otomatis.

## 4. Checklist Sebelum Menambahkan ke `characters/`
1. Simpan `.blend` di `characters/humans/blender/` atau `characters/pets/blender/`.
2. Ekspor `.glb` ke `characters/humans/models/` atau `characters/pets/models/`.
3. Uji dengan `node kit/tools/new-project.mjs <tes-karakter> --cast <NamaKarakter>` dan jalankan `node --test "kit/tools/*.test.mjs"`.
