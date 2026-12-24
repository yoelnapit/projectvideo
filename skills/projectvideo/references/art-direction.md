# Art direction and motion

Start with the current anime-3d template. Preserve its original seed, lighting rig, artDirection call after environment.grade, stage checks and audited render path. No music by default.

- Use weather clear, rain or snow. The meadow uses one instanced pollen batch in clear weather. Inspection should include weather transitions, facial light, ground contrast and hands. Rain uses stylized highlights, not scene reflections.
- Optional scene.json daylight curve [[0,1],[89,0.35]] drives light intensities, sky tint and fog. Use increasing frame numbers and levels 0–1. Start with the desired mood. This grades the existing sky and does not animate the sun's orbit.
- For local overrides place {"2":{"sat":0.97,"vig":0.12}} in inputs/shot-grades.json. Keys are shot IDs. Only sat and vig from 0 to 2 are supported. Resume reuses unaffected frame receipts when the rest of the web folder is identical. Recheck all frames before final encode.
- New projects copy matching defaults from characters/humans/performance.json by exact asset stem. Keep story-specific values in scene.json personality. For calibrated articulated rigs use the diameter of the actual held part in metres. Cup handle default is 0.022. Cylindrical wrapping is approximate. Check digit contacts in close-up. Keep mass and diameter consistent across adjacent cuts.
- For straight uphill takes use walk {"distance":0.52,"slope":0.09}. Grade is rise/run, 0–0.16. The generated wooden ramp is visible. Keep the ramp lane unobstructed. Separate stairs, fixed furniture, jumps and falls from slope takes. Use flat terrain for other actors.
- Review the first and last plant, reaction recovery, changes of light and each cut. The automatic checks cannot establish visual quality. Compare uncluttered shots before increasing asset count.
