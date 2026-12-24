# Structured story to draft

Use new-project.mjs with the requested cast and anime-3d. Choose one source per project, inputs/story.json for assisted timing or inputs/scene.json for authored beats. Keep original production files. No BGM by default.

```json
{
 "narration":"voice.mp3",
 "set":"loft",
 "lines":[
  {"actor":0,"text":"Aku pulang."},
  {"actor":1,"text":"Ada apa?","emotion":"worried","camera":{"intent":"reaction"}},
  {"actor":0,"text":"Butuh teh.","action":{"prop":{"kind":"cup","mass":0.3}}}
 ]
}
```

- Put local narration in inputs/. For silent drafts replace narration with duration in seconds. A line represents one shot, at least 0.4 s. Name actors by staged human index or exact ID. Use action for one performance or actions for an explicit array with actor IDs. Author actions, emotion and speech cues for important beats. Text is not transcribed, spoken or lip synced automatically.
- Run node kit/tools/studio-run.mjs projects/SLUG. It compiles, audits, renders, checks the draft and writes out/studio-draft.mp4. Read work/storyboard.json for cut source, timing and relevant references. Word counts and quiet windows only estimate boundaries. Verify against speech. Set until in absolute seconds to lock individual cuts. Use crossAxis only for a motivated change of camera.side.
- Review work/camera-review.json, qa-draft.json and profile-draft.json. Camera repair retries once with a steady composition for poor coverage. It cannot repair animation or geometry. Profile covers wall time and controller memory only. Use node kit/tools/context.mjs --project SLUG --shot 1 --brief to read compact context. Inspect actual pixels and motion before --final. Final requires narration, full frame audit and export verification.
- Copy work/continuity.json to the next inputs/previous.json and set continueFrom to previous.json for matching cast IDs. This carries palette, set, seed, personality and camera side. Explicit overrides win. Stage props, poses and actor positions separately.

## Art direction

Use one dominant palette per sequence. Golden light for warmth, cooler grading for isolation and neutral light for information. Keep skin readable and use the depth bounce sparingly. Keep distant sky softer than the focal plane. Choose dressing study, tea or none for loft shelves and sill. Use the same daylight and weather around match cuts. Compare a draft at the same seed and time before changing visual defaults.
