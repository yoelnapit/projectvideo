# ProjectVideo Workspace

Read [the workspace map](README.md) before choosing a renderer, character builder, or project folder.

- **Character consistency & token efficiency:** Reuse Blender 5.1 characters from `characters/` (`characters/humans/` and `characters/pets/`) across all videos; add any newly sculpted Blender characters and their supporting files there. Build environments, sets, and props procedurally in Three.js (`kit/engine/` + `projects/<slug>/web/scene.mjs`).
- For new shorts, use `kit/` (`node kit/tools/prepare.mjs projects/<slug>/web`) and follow `skills/projectvideo/references/production.md`.
- For 3D Anime cel-shaded look (`animeLight`, `animeSky`, `animeGradientMap`, `createFinish`), follow `skills/projectvideo/references/anime-3d.md`.
- Keep `projects/` strictly for video productions.
- When updating reusable instructions in `skills/projectvideo/`, keep `.agents/skills/projectvideo/` and `C:\Users\User\.codex\skills\projectvideo\` synchronized.
- Confirm full frame audit (`checkStage` / `inspectFrame`) passes before final MP4 encoding and run `python skills/projectvideo/scripts/verify_export.py` to validate exports.

- Every model and editor should load skills/projectvideo/SKILL.md and start new productions via node kit/tools/new-project.mjs <slug>. Keep generated audit hooks. No background music by default. Follow references/score-and-sound.md in that skill for recorded Foley.
