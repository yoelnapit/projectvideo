# Bento-V11 — Full Visual, Expression & Optimization Pass (`tiredfolks`)

Model karakter: [`../models/Bento-V11.glb`](../models/Bento-V11.glb) (`33.57 MB`, `174.662` verts, `309.591` tris, `35` gambar PNG PBR tersemat, `17` tulang standar, `6` morph wajah, `0` bufferViews mati, `0` material mati).

Versi terdahulu (`Bento.glb`–`Bento-V10.glb`) disimpan utuh tanpa diubah. Default `--cast Bento` di `kit/tools/new-project.mjs` kini mengarah ke `Bento-V11.glb` (alias `bento-v10`, `bento-v9`, `bento-v7`, `bento-v1` tetap tersedia).

## Perbandingan Metrik: V10 → V11

| Metrik | Bento-V10 | Bento-V11 | Perubahan |
|---|---:|---:|---:|
| Ukuran file | `61.36 MB` | `33.57 MB` | **-45.3%** |
| Total segitiga (`tris`) | `540.424` | `309.591` | **-42.7%** |
| Sweater `black wool` | `271.840` | `56.487` | **-79.2%** |
| Jeans `denim` (lutut halus + hem lip) | `4.912` | `11.627` | +136.7% (khusus area lutut/hem) |
| Morph wajah | `2` (`Blink`, `Smile`) | **`6`** (`+ Frown, Tired, Concern, MouthOpen`) | +4 morph akting |
| Vertex `TANGENT` (stabil normal map) | `0` | **Semua primitif ber-normal-map** | Stabil anti-shimmer |
| Vertex AO (`COLOR_0`) | Tidak ada | **Ada** (ketiak, kerah, kupluk, hem, selangkangan, dalam boots) | Lebih bervolume |
| Unreferenced `bufferViews` | `100` (`0.51 MB`) | **`0`** | Bersih total |
| Unused materials | `2` | **`0`** | Bersih total |

## Ringkasan Peningkatan

1. **Kepala, Rambut & Kulit:**
   - Menghapus ekstensi `KHR_materials_sheen: [1,1,1]` putih dari `WalnutHair` (sebelumnya bikin rambut tampak abu-abu pucat) → kini cokelat **espresso-walnut hangat** dengan peta helai rambut *anisotropic* (`hair_*.png`).
   - Menambahkan **HairPatch** (`temple/sideburn tufts` menutup celah pelipis di depan telinga + `nape shell` merapikan tengkuk belakang), di-weight 100% ke tulang `head`.
   - Menambahkan tekstur pori kulit super halus (`skin_normal.png`, `skin_mr.png`) tanpa mengubah rona pipi/telinga `COLOR_0` asli.
2. **Jeans (`Bento washed indigo denim`):**
   - Subdivisi `1×` bebas *T-junction* pada zona lutut (`y ∈ [0.295, 0.62]`) + gradien bobot `thigh ↔ shin` halus (`y ∈ [0.34, 0.52]`) sehingga tekukan lutut saat jalan mulus.
   - Menambahkan bibir lipatan dalam *hem* tipis (~`2.8 mm`) agar ujung bawah jeans tidak tampak seperti kertas.
3. **Boots V11 (mempertahankan perbaikan kerah/bobot V10):**
   - Memisahkan `176` segitiga dinding dalam kerah V10 ke material **`BootLining`** (*dark-umber matte suede/leather* + AO dalam rongga).
   - Mengganti 5 potongan kotak strap yang saling bertumpuk (*z-fighting*) dengan **1 strap kulit melengkung mulus** di permukaan luar *shaft* + gesper kuningan 4 batang yang sejajar.
   - Meruncingkan pangkal bawah lidah sepatu agar menyatu rapi ke *vamp*.
4. **Sweater & Kupluk:**
   - Mengangkat *value* albedo sweater & rib (~`+22%` linear) dan kupluk (`+12%`) agar lipatan 3D tetap terbaca jelas di layar HP sambil mempertahankan label tenun kecil `"tiredfolks"`.
   - Decimate sweater `272k → 56.5k` tris & rib `42k → 18.8k` tris dengan transfer bobot tulang *nearest-neighbor*.
5. **Ekspresi Wajah Baru (`tiredfolks`):**
   - `Blink`, `Smile` (utuh dari V10) + **`Frown`**, **`Tired`**, **`Concern`**, **`MouthOpen`**.
   - Topologi `MouthLine` (`245` verts) dan `WarmLip` (`315` verts) **100% dipertahankan** agar kompatibel penuh dengan `mouth-surface.js`.
6. **Optimasi & Kebersihan:**
   - Kompresi PNG `optimize=True, compress_level=9` & resize peta sekunder (`*_mr`, `sock_*`, `rib_*`) ke `512px` sambil menjaga peta hero (`beanie`, `sweater`, `denim`, `boot_leather`, `tiredfolks` label) tetap `1K`.
   - Metadata `asset.extras` diisi lengkap (`name`, `version`, `channel: "tiredfolks"`, `rig: "standard-17-bones"`, `heightM: 1.693`).
   - Rig tetap `17` tulang standar (`RIG-STANDARD.md`); tidak menambah tulang jari palsu karena tangan `SoftPeach` merupakan mesh solid tanpa ruas jari terpisah.

## Verifikasi

- `render.mjs`: `14/14` frame audit lulus (`failureCount: 0`), termasuk pose jalan tengah langkah (`f0004`), makro boot & strap (`f0005`, `f0006`), kepala/pelipis/tengkuk (`f0001`–`f0003`), 4 ekspresi wajah baru (`f0008`–`f0011`), dan perbandingan V10 vs V11 (`f0012`, `f0013`).
- `checkWalks()` di dalam Chromium: `290` frame jalan (`L` + `R` lead), `walkIssues: []`, slip kaki `< 1 mm`.
- Sumber tekstur asli: Poly Haven CC0 (`../Bento-V9/SOURCES.md`). Tidak ada aset eksternal baru.
- File Blender sumber: [`Bento-V11.blend`](Bento-V11.blend).
