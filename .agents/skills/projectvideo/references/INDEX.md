# ProjectVideo Reference Index (Single Source of Truth)

Baca file **seperlunya saja** agar konteks agent tetap hemat dan keputusan konsisten di semua model AI.

## 1. Core — Alur Standar Produksi Baru
| File | Kapan Dibaca |
| :--- | :--- |
| [production.md](production.md) | Pipeline `new-project` → `prepare` → `render` → `ffmpeg` → `verify_export` |
| [cast-standard.md](cast-standard.md) | Cast resmi (`Bento-V15`, `Reza-V9`), rig 47 tulang, gesture, kontak jari, pakaian |
| [anime-3d.md](anime-3d.md) | Look cel-shaded (`storybookLight`, `animeSky`, `animeOutline`, `createFinish`) |
| [blocking.md](blocking.md) | Jarak aman aktor, kamera, `inspectBlocking`, `inspectHands`, obstacle |
| [score-and-sound.md](score-and-sound.md) | Aturan Foley rekaman asli (`steps.json`/`steps.wav`), larangan BGM default |

## 2. On-Demand — Baca Hanya Saat Fitur Terkait Dipakai
- **Wajah & Ekspresi:** [face-review.md](face-review.md)
- **Arah Film & Pencahayaan:** [film-light.md](film-light.md), [film-direction.md](film-direction.md), [art-direction.md](art-direction.md), [feature-look.md](feature-look.md), [visual-identity.md](visual-identity.md)
- **Gerak & Interaksi:** [body-control.md](body-control.md), [dynamics.md](dynamics.md), [acting-skies.md](acting-skies.md), [performance.md](performance.md), [stage-performance.md](stage-performance.md), [performance-and-staging.md](performance-and-staging.md)
- **Cerita, Multi-bahasa & Release:** [story.md](story.md), [story-film.md](story-film.md), [studio-release.md](studio-release.md), [multilingual.md](multilingual.md), [production-details.md](production-details.md)
- **Opsional Blender Pass:** [hybrid-cinema.md](hybrid-cinema.md)

## 3. Legacy / Referensi Lama (Jangan Dipakai untuk Proyek Baru)
- `v3.md`, `cinema.md`, `hybrid.md` — dipertahankan hanya untuk kontinuitas proyek lama.
- Gunakan daftar cast resmi di [`characters/humans/APPROVED_CAST.json`](../../../characters/humans/APPROVED_CAST.json) — jangan pilih GLB legacy (`Bento.glb`, `Bento-V4..V12`, `Reza-V8`, `rani-base`, `Rani-v4`) untuk video baru.
