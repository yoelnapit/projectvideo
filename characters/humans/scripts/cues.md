# Rani · V16.0 / V16.1

Studi gerak bisu 255 frame, 30 fps. Video final out/Rani-motion-HD.mp4. Versi 540p adalah tes awal sebelum koreksi perpindahan berat. Model asli projects/blender-character/v4/out/Rani.blend dan studi wajah V4 tetap disimpan.

- 0–57 Empat pijakan, pindah berat dan berhenti.
- 58–96 Menoleh, berkedip dan tersenyum.
- 97–179 Potongan ke bangku, duduk lalu bangkit.
- 180–254 Melambaikan tangan, lalu kembali ke posisi netral.

Rig Blender di out/Rani-rig.blend. GLB di inputs/rani.glb. Gerakan dibuat oleh Three.js di web/rani-motion.js dan tidak tersimpan sebagai klip di GLB. Profil ini memakai 17 tulang vertikal dan dua shape key. Tidak ada rig jari terpisah, simulasi kain, viseme atau kendali arah pupil. Material prosedural Blender tidak dibawa seluruhnya. Pertahankan skala meter dan nama tulang.

Untuk membuat ulang dari root gunakan Blender 5.1 dalam mode background dengan V4 sebagai input dan -P projects/rani-motion/rig.py. Salin inputs/rani.glb ke web/rani.glb setelah ekspor. Jalankan node projects/rani-motion/check.mjs. Render dengan node tools/cartoon-short-kit/tools/render.mjs projects/rani-motion/web projects/rani-motion/work/hd 0-254 1080.

Pemeriksaan otomatis 255 pose dan pemindaian 255 gambar lulus. MP4 berhasil didekode seluruhnya. Pemeriksaan visual berupa sampel pose, kedip dan perpindahan kamera. Kontak telapak tangan dengan paha dan seluruh pasangan mesh belum diuji secara menyeluruh.

V16.2 – Lanjutkan dari checkpoint.json. Pakai out/Rani-16.2.glb dan driver dari engine bersama. Jalankan node projects/rani-motion/verify162.mjs untuk tes tanpa render. Script upgrade162.py memakai out/Rani-rig.blend sebagai input. File web dan video lama masih V16.1. Belum ada review visual V16.2.
V16.3 – Baca checkpoint-163.json untuk generator karakter. Profil dari inputs/sari.json. Belum ada render.
