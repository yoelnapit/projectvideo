# Reusable Blender PBR Set Assets (`assets/sets/`)

Aset properti & environment modular bertekstur PBR agar scene Three.js tidak lagi memakai `BoxGeometry` polos + warna solid:

- `park_bench.glb` — bangku kayu oak *beveled* melengkung dengan rangka besi cor & baut kuningan (peta diffuse/roughness/normal tersemat).
- `streetlamp.glb` — tiang lampu besi *tapered* dengan lentera heksagonal kaca hangat (peta diffuse/roughness/normal tersemat).
- `cafe_table.glb` — meja kafe bundar walnut-oak *beveled* (`Ø0.68 m`, tinggi `0.73 m`) dengan tiang & pemberat besi cor.
- `cafe_chair.glb` — kursi kafe kayu-besi (`0.42 × 0.42 m`, tinggi dudukan `0.45 m`, cocok langsung dengan `seatContacts()`).
- `coffee_mug.glb` — cangkir keramik tebal (`0.113 × 0.082 × 0.095 m`) dengan permukaan kopi & gagang melengkung.

## Regenerasi di Blender 5.1
```powershell
& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --python assets/sets/build_street_props.py
& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --python assets/sets/build_cafe_props.py
```

## Pemakaian di `scene.mjs`
```js
import { GLTFLoader } from './lib/GLTFLoader.js';
const bench = (await new GLTFLoader().loadAsync('./park_bench.glb')).scene;
scene.add(bench);
```
