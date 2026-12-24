# Gaya 3D Anime (`engine/anime-look.js`)

Gunakan gaya **3D Anime** saat pengguna meminta tampilan anime di dalam pipeline 3D (`kit/`), baik untuk tokoh manusia (`human.js` / GLB) maupun hewan (`tabby.js` / GLB). Semua pijakan 3D, `checkStage`, `contact-shadow`, `human.js`, dan gerakan tulang sesuai fps proyek tetap berjalan penuh.

Gunakan `storybookLight` sebagai preset sinematik `animeLight`. Ikuti [panduan kamera, palet, dan latar](film-direction.md) untuk memilih sudut, mengatur fokus, serta menguji tiap shot. Gunakan satu kubah langit per latar.

## Komponen Inti

1. **Cahaya & Material Cel (`animeLight`)**:
   - Menggantikan `studioLight` saat ingin tampilan *cel-shaded anime* (3 tingkat bayangan tegas memakai `animeGradientMap(3)`, bukan gradasi *clay* `MeshStandardMaterial`), *rim light* belakang tajam khas anime, serta tinta outline gelap yang bersih.
   - Pilihan `mood`: `'golden'`, `'day'`, `'dusk'`, `'night'`. Bisa override `rimIntensity` atau `keyIntensity` sesuai kebutuhan.

2. **Outline Karakter & Objek (`animeOutline`)**:
   - Menambahkan garis tepi anime (*inverted-hull* `BackSide`) pada mesh & `SkinnedMesh`, sambil otomatis mengabaikan `userData.sky` dan `MeshBasicMaterial`.

3. **Langit Gradien Anime (`animeSky`)**:
   - Menambahkan kubah langit gradien bercahaya dengan `userData.sky = true` agar tidak digaris-tepi oleh pass tinta di `finish.js`.

4. **Kombinasi dengan `createFinish`**:
   ```js
   import { storybookLight, animeOutline } from './anime-look.js';
   import { createFinish } from './finish.js';

   import { createGhibliWorld } from './ghibli-env.js';
   const rig = storybookLight(scene, renderer, { mood: 'golden' });
   const world = createGhibliWorld(scene, { mood: 'golden' });
   // Bangun set & tokoh 3D (human / tabby / glb-actor), lalu konversi ke cel-toon:
   for (const {actor} of cast) {
     rig.finish(actor.root, { bands: 3 });
     animeOutline(actor.root, { thickness: 0.0019, color: rig.look.ink });
   }

   const finish = createFinish(renderer, W, H);
   // Pada loop render tiap frame:
   world.update(frame / fps);
   const view = shot.apply(camera, anchors, progress, blockers);
   issues.push(...view.issues);
   finish.render(scene, camera, { ...rig.look, focus: view.focus });
   ```

## Catatan Desain Tokoh 3D Anime

- **Manusia & Kostum**: Tetap jalankan pemeran lewat rig 3D (`human.js` atau `.glb` / `.vrm`) agar sendi lengan, lutut, pakaian, tatapan, dan *lip-sync* bergerak mulus tanpa distorsi 2D. Gunakan `rig.finish(actor.group)` setelah aktor dibuat.
- **Kucing / Hewan (`tabby.js` / GLB)**: Jalankan melalui rig gerak 3D (`pet-motion.js`), gunakan `rig.finish(...)` untuk memberi *cel shading* + *ink outline*, dan verifikasi pijakan lantai 3D di `checkStage` pada frame preview serta sebelum ekspor penuh.
- **Tanpa efek manga berlebihan**: Jaga palet warna tetap harmonis, lembut di kulit, dan hindari simbol komik atau kilatan ekstrem kecuali diminta pengguna.
- **Asap, Atmosfer, Bokeh & Air (`vfx-smoke.js`, `vfx-atmosphere.js`, `vfx-water.js`)**: Gunakan `createSmokeRibbon`/`createSmokePlume` (asap/uap kontinu & FBM), `createRain`/`createDustMotes`/`createLightShaft`/`createBokehLights` (hujan+riak, debu cahaya, sorot lampu, bokeh 50mm latar kota), dan `createWaterSurface`/`createPuddle` (air & genangan beriak). Jangan pakai deretan `Sprite` radial-gradient yang tampak seperti titik-titik berjarak, kerucut lurus, atau jendela `MeshBasicMaterial` kotak kuning polos (selalu bangun interior berlayer di balik kaca + aktifkan `cinf` DOF, `halation`, `cinematic: true`, `inkStrength: 0.3..0.45`). Untuk karakter duduk & meraih properti, gunakan `seatedIdlePose()` (menjaga gerak MoCap + asimetri kiri/kanan), `planReachActing()`, dan `lerpFingers()` dari `seated-rig.js` — dilarang memakai snap boolean `> 0.3 ? HAND_PRESETS...` atau angkatan tangan kaku vertikal. Semua mesh VFX, kubah langit kustom, dan bidang air/laut jauh diberi `userData.sky = true` agar dilewati oleh pass tinta `finish.js`/`animeOutline`.
