# Performance layer

Use the generated template. Compile inputs/scene.json via node kit/tools/compile-scene.mjs projects/SLUG. The compiler expects structured beats. Human actions may use cast indices or unique names (Bento resolves Bento-V7-0). Explicit camera choices override automatic reaction framing.

Example recipe for Bento and Hana

```json
{"personality":{"Bento":{"age":31,"energy":0.45,"fatigue":0.42}},
 "beats":[{"seconds":1.5,"actions":[{"actor":"Bento","prop":{"kind":"cup","mass":0.4,"diameter":0.022}},{"actor":"Hana","walk":{"distance":0.52}}]},
 {"seconds":1.5,"actions":[{"actor":"Bento","emotion":"sad"}]}]}
```

- Age 1–120, energy and fatigue 0–1. Review micro gaze, posture and timing. Clip selection uses speed and optional emotion, with fades to authored motion. Use licensed calibrated recordings only, see body-control.md. Optional recipe field "captures":{"Hana":{"takes":[{"file":"idle.bvh","speed":0},{"file":"walk.bvh","speed":1.1,"emotion":"tired","gain":0.45}]}}. Place files in inputs/. Speeds in m/s. Cache in work/motion keys BVH content and importer. Takes play once per continuous selection, starting at selection. No recordings bundled.
- Grip diameter describes the held part in metres (0.005–0.13). Mass in kg (0–5). These bias finger curls and arm flexion. Match the physical geometry separately. Review thumb, fingertips and prop edges from two angles.
- Optional "movingObstacles":[{"radius":0.12,"path":[[0,0.6,1],[0,0.6,2]]}] reserves a swept path in world metres for straight walk planning. Animate the actual object separately. Recheck lane feasibility and moving contacts. No guarantee of a free route.
- Keep wind, trailing hems, joint corrections, and lighting enabled. These use procedural deformation on compatible skinned meshes. Inspect seams at elbow and knee extremes.
- Sound cues accept camera-relative relative:[x,y,z] in metres, optional surface wood, stone, fabric or grass. Explicit pan and distance take precedence. Only use appropriate recorded material. Check unmatched step counts and leave silent when no match exists.
- Inspect draft sheets for contact, expression and lighting. Review flash, clipping of luminance, holds and sudden changes flagged by studio-run. Pixel metrics cannot judge intent. Resume uses validated frame receipts. Scene file changes invalidate the full frame cache. Full audit and export verification remain required.
