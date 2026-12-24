# cartoon-short-kit
 
## ProjectVideo

Kit asli ini menjadi mesin produksi aktif ProjectVideo. `engine/finish.js` memisahkan tahap warna, normal/depth, outline, dan fokus sehingga bisa dipakai oleh adegan baru. Adegan ProjectVideo menggunakan palet, karakter, dan lingkungan orisinal dengan modul tekstur dan gerak dari kit ini. [Panduan produksi](../skills/projectvideo/references/production.md) · [Panduan gaya](../skills/projectvideo/references/visual-identity.md)

Launcher `tools/render.mjs` menerima folder web secara eksplisit dan tetap menerima format lama dari direktori proyek. Contoh Soldier disimpan untuk pemeriksaan kompatibilitas.

Untuk proyek baru jalankan `node tools/prepare.mjs <folder-web>` dari direktori kit. Contoh [Ikan Kertas](example/ikan-kertas/scene.mjs) bisa direproduksi dengan menambahkan `--study` pada folder web baru. Render rentang `0-149` pada 30 fps. Buat master stereo dengan `python example/ikan-kertas/score.py mix.wav`. Gambar dan suara memakai waktu aksi di `example/ikan-kertas/beats.json`. Ilustrasi atelier dibuat khusus untuk contoh ini dengan ImageGen.

## Dokumentasi kit awal

Audio in, finished vertical cartoon short out. 2D bean-head cards in an inked, painted 3D world
(three.js in headless Chromium, no Remotion and no GPU needed), with a synthesized music bed and SFX.

- `engine/` renderer: world helpers, cards, ink pass, lens blur, grade (`main.js`), painted textures (`paint.js`),
  cast drawing (`roman.js` on top of the Pen library from mromidev/claude-animated-shorts, fetched by setup),
  motion helpers (`motion.js`).
- `example/soldier/` the worked example "The Soldier Who Never Left" (story.js shot plan + audio.py cue table).
- `tools/` setup.sh (new project), timing.py (word timings), render.mjs (frames), sheet.py (contact sheets), finish.sh (encode + QA).

Quick start: `bash tools/setup.sh ~/shorts/my-short && cd ~/shorts/my-short && python3 timing.py voice.mp3 script.txt --out work`
Built on github.com/mromidev/claude-animated-shorts (MIT): toon.ts, look values and readability rules.

## Pemeriksaan produksi

Folder web baru yang kosong menerima videoai.json. Render otomatis memanggil window.inspectFrame untuk rentang yang diminta sebelum menulis gambar. Gunakan VIDEOAI_AUDIT=1 untuk pemeriksaan saja. Folder lama tidak diubah otomatis. Lihat contoh Ikan Kertas untuk actingTrack dan pemeriksaan kontak. Jalankan node --test tools/acting.test.mjs tools/frame-cache.test.mjs dari folder kit.

## Bintang Kecil

Dari root workspace jalankan node --test kit/tools/*.test.mjs. Untuk meninjau ulang contoh, gunakan node kit/tools/render.mjs projects/bintang-kecil/web projects/bintang-kecil/work/regression 39,70,104,124,148,194,246,293 1080 lalu python kit/tools/compare_poses.py projects/bintang-kecil/reference projects/bintang-kecil/work/regression. Kebutuhan Python berupa Pillow dan NumPy. Untuk lembar desain, gunakan HASH=#views dengan rentang 0-4 di folder terpisah. Hapus variabel HASH sebelum render cerita.
Proyek baru memakai checkStage untuk memeriksa volume dan kedalaman pada setiap frame yang digambar melalui createFinish. Audit tanpa render hanya menjalankan inspectFrame. Untuk proyek lama gabungkan finish.js dan pengaturan checkStage bersama-sama setelah meninjau perubahan lokal.

## Konteks ringkas
Dari root workspace gunakan node kit/tools/context.mjs untuk daftar topik, lalu tambahkan topik yang diperlukan. Opsi --project <slug> [web-folder] memberi indeks kode proyek. Untuk pratinjau selektif lihat python kit/tools/sheet.py --help. Gambar sumber dan kualitas MP4 tidak diubah.
ProjectVideo 3 — lihat [alur produksi](../skills/projectvideo/references/v3.md). Uji dari root dengan node --test kit/tools/*.test.mjs dan python kit/tools/test_direct.py.

## V16.0–16.1 · Blender GLB (opt-in)

Fresh prepare.mjs projects include glb-actor.js and rani-motion.js alongside human.js. Use a local self-contained GLB. Three.js r160 add-ons are from three@0.160.0 (MIT, engine/lib/three-addons-LICENSE), with relative imports for the bundled runtime. For the Rani rig see characters/rani-motion/cues.md and its web/stage.mjs. The generic loader exposes scene root, bones, morph controls, clips, mixer and dispose(). Only the Rani driver assumes the specific rest pose and leg axes below.

    const actor = await loadActor(scene, './rani.glb')
    const pose = raniDriver(actor)
    const issues = pose(studyPose(frame))

Use the pose issues in inspectFrame. Keep skinning and morphs enabled in the depth shader. Angles are radians. Feet use absolute local forward Z and lift in metres. L/R correspond to negative/positive local X. Place and turn the actor via actor.root. Refit other characters before using the motion driver. Keep human.js for projects using procedural rigs.

## V16.2 · Rani

Reuse characters/rani-motion/out/Rani-16.2.glb. Copy it into a fresh prepared web folder, using glb-actor.js and rani-motion.js. Prior projects retain their staged engine versions. Rani 16.1 can still use the common motion driver without the extra controls.

pose({target:worldPoint,emotion:'curious',arms:{R:{grip:.45}}}) tracks a Three.js Vector3. Turn the head for targets outside the range reported by pose(). Alternatively supply gaze:[x,y] in normalized horizontal and vertical coordinates. Expressions include neutral, curious, surprised and sad. Per-hand fingers:[thumb,index,middle,ring,little] overrides grip, with each value in [0,1]. Each digit has a single pivot. Test contact with the intended prop separately.

Run node characters/rani-motion/verify162.mjs to refresh the compact checkpoint without rendering. Rebuild with Blender only after changing the source rig or upgrade162.py.

## V16.3 · Character profiles

Run from the workspace root with Node. Example:

    node kit/tools/character.mjs characters/rani-motion/inputs/sari.json characters/rani-motion/work/characters

Copy the returned GLB into the new prepared web folder and call loadActor and raniDriver as for V16.2. Reuse one file per cast member across languages. Cache keys cover the profile, generator and pinned Rani-16.2.glb source. Each adjacent JSON sidecar holds the normalized identity, key and output checksum. A cache hit verifies the digest and skips geometry work. Keep source profiles separately in inputs.

Only id is required. Options and bounds are declared in character.mjs. Height is in metres, posture in radians, build is relative width, age controls subtle adult facial proportions. The presets deform existing geometry. They share Rani's accessories, garment topology and 27 bones. This is not a separate asset library for different species, children or arbitrary outfits. Palettes use hex sRGB. Expressions keep the original seven morph names. Set scene supports according to actor.profile.scale and recheck physical contacts per cast. The driver takes motion offsets in reference rig units and gaze targets in world coordinates. V16.2 remains the default when no profile is present.

Test using node --test kit/tools/character.test.mjs. Verify silhouettes and fabric visually before final production if rendering is requested.

## V16.4 · Modular room

Fresh prepare.mjs projects include environment.js. The open room has a floor at y=0 and a back wall at negative Z. Positions and room dimensions are metres. The integer seed selects one of three palettes. A bounded in-memory cache reuses 32 immutable room plans, with separate meshes and materials per room.

    import {createRoom} from './environment.js'
    const scale = actor.profile?.scale ?? 1
    const room = createRoom({width:5,depth:6,seed:1,scale,items:[
      {type:'bench',id:'seat',z:-.355*scale},
      {type:'table',id:'desk',x:1.2*scale}
    ]})
    scene.add(room.root)
    const seat = room.anchors.get('seat').getWorldPosition(new THREE.Vector3())

Without items the default is the Rani bench alone. Pass [] for an empty room. Scale affects prop sizes, explicit x/z coordinates stay in metres. The floor anchor is named floor. Each prop ID gives its top centre anchor and its group in room.objects. Update visibility each frame as needed. Append room.inspect(optionalWorldBox3) results to inspectFrame issues alongside existing stage checks. Use separate body part boxes for seated contact. Axis-aligned boxes are conservative for rotated props and gaps. Keep the room axis-aligned. Checks cover prop support, prop pairs and optional actor versus prop parts. Check walls, feet and garment contact separately. Call room.dispose() on teardown.

## V16.5 · Selective skill context

From the workspace root run node kit/tools/context.mjs hybrid for a compatible new adult GLB cast. Add room for modular furniture. For procedural humans use studio movement. The CLI reads each requested reference once per invocation and skips duplicate topics. Existing projects retain their approved designs and drivers. Selection is guided by the skill, with no automatic script analysis.

## V16.6 · Rani room contacts

Bind once with const inspectContacts = raniContacts(actor,room,'seat') from ./environment.js using the bench ID in your layout. After pose(options), pass inspectContacts({feet:options.feet,seated}).issues to inspectFrame alongside pose issues. Set seated only when support is required. Set bench visibility explicitly per frame. The probe includes room.inspect() and returns gaps.L, gaps.R and seatGap in metres (null without a denim sample above the bench footprint). It checks sole heights against requested lifts and denim against the actual upright bench bounds. It does not cover the whole garment or arbitrary collisions.

Run node --test kit/tools/contacts.test.mjs from the workspace root. This study also measures horizontal separation from a fixed side table using precise posed actor bounds. Keep this full mesh scan out of the interactive loop. No render required.

## V16.7 · Pets from Blender V4

Keep editing the individual files in characters/pet-studio/studio-v4 and mirror approved edits into Pets.blend. The combined scene is for inspection. Run Blender in background with -b -t 4 --python-exit-code 1 -P characters/pet-studio/export_pets.py from the workspace root after editing. No media render. The exporter uses the individual neutral rigs and Coat vertex colours. It caches by input, exporter and GLB digest in characters/pet-studio/work/pets. Procedural shader details, Blender actions and the source JPEG are not embedded. Miso uses the baked vertex tint with photographed eyes suppressed.

Run node K/prepare.mjs P/web on a new folder followed by node K/stage-pets.mjs P/web Miso Biscuit Frost with only the desired names. Use the shared 3D stage checks and actual story cues. Example stage code:

    import {loadActor} from './glb-actor.js'
    import {petTrack,handSurface} from './pet-motion.js'
    const pet=await loadActor(scene,'./Biscuit.glb')
    const track=petTrack(pet,'Biscuit',[
      {mode:'sit',seconds:1},{mode:'rise'},{mode:'walk',cycles:2},
      {mode:'run',cycles:2},{mode:'jump'},{mode:'settle'},{mode:'sit'}
    ])
    // After posing Rani, sample at absolute time. Forward is local +Z.
    const result=track.sample(frame/30,{emotion:'curious',target:rani.bones.head.getWorldPosition(new THREE.Vector3())})

Use one track or one petDriver per fresh actor. Pass origin and yaw as fourth track argument. Coordinates assume an unscaled world stage. Use track.duration and track.end to block shots. Single poses via petDriver(actor,id) accept mode, progress 0–1, cycles, time in seconds, origin, yaw, target in world coordinates, tilt, turn, nod, blink, wag and emotion (neutral, curious, alert, sad, happy). The rig automatically blinks unless overridden. Append result.issues to inspectFrame. Target another pet's anchors.eyes or anchors.nose. For a seated paw touch, obtain handSurface(rani,'R',approachPoint) after posing Rani and pass reach={side:'L',target:point,weight:0..1}. Arrange heights before contact. Check real contacts and full-body clearance separately.

Straight paths on level ground only. Hocks are runtime geometry. Running uses diagonal pairs, jumping uses a fixed arc. Surface targets do not include collision resolution, articulation for speech or automatic path planning. Verify skin, neckwear, landings, eye closures and reach in motion before production. Run node --test K/pet-motion.test.mjs for numerical regression.
