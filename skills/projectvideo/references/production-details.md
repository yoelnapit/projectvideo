# Production workflow

## Timing and handoff

Decode the supplied voiceover. Round its actual length to the nearest video frame. Keep the original file, tempo, pauses and final syllable. Use word timestamps when available and check names, dialect and ad-libs against the script. If the recognizer fails on the container, feed it mono PCM at its expected sample rate. If only pauses are measurable, align phrases and flag uncertain cues that change a visible action.

A visual treatment may contain actions or memories that the recorded narrator never says. Spot the actual take before committing camera cuts or sound cues. Keep the longer treatment as a source for visible action. Match irreversible beats such as a transaction, a call or a refusal to the relevant spoken phrase. Review the resulting cut and sound together.

Mark the word that motivates each glance, expression, gesture or cut. Use the speaker map and `speechPerformance` to shape mouth opening and emphasis from the measured envelope. Approximate vowel timing from transcript words when phoneme alignment is unavailable. Stage the listener reaction and hold the payoff.

Create new projects under `projects/<slug>/`. Keep one compact cue sheet in the project with the take, fps, frame count, shot starts, spoken anchors, action, contact or release, and sound changes. Name events used by both picture and sound. For revisions, read the cue sheet and affected shot before reopening long transcripts or code. Invalidate downstream timing when the recording changes.

## Build and preview

1. From the workspace root run `node kit/tools/prepare.mjs projects/<slug>/web`. It stages local Three.js r160, its license and the reusable art, motion and finishing modules. Repeating it preserves local edits and reports differing files. For new art use the [visual guide](visual-identity.md). The kit's `--study` flag stages the worked example in a separate web folder.
2. Author a project-specific canvas and expose `window.ready` and deterministic `window.renderFrame(frame)`. Use `?w=` for 9:16 output size. Apply the shared `printLook` through `createFinish`. Keep character artwork on an alpha-tested `printCard(finish, pixels, size, draw)` staged in the 3D set. Use registered drawings from `engine/illustrated-turn.js` for on-screen turns or large shifts in camera angle. Keep the card upright and let relative camera azimuth select the drawing. Reuse pose keys while image content stays fixed.
3. Plan cut intent, visual handoffs, visible subjects, entry and exit poses, and physical contacts in the cue sheet. Use [performance and staging](performance-and-staging.md) to block body turns, camera transitions and physical interactions. Run the kit's visibility, contact and movement audit. Play the hardest turns, transitions and interactions at speed. Resolve pose pops, sliding supports, intersections and unreadable reactions before polishing.
4. Render only the frames needed for look development, for example `node kit/tools/render.mjs projects/<slug>/web projects/<slug>/work/stills 0,25,50-65 540`. Before full export, play the hardest interaction and a musical change with the actual mix at final cadence. Review eye direction, hand depth, silhouette, the first second and the result of the action. When audition is unavailable, inspect consecutive poses and measure active-speech levels, and report the limit. Share the sample or sheet and continue unless the user requests approval.

Size illustrated vector cards for the tightest camera position at the final export resolution. Use `printCard(..., {rasterScale})` to draw the vectors directly at higher density while keeping the same drawing coordinates. Use `cardScreenBounds` on the posed card and compare its screen pixel dimensions to `rasterPixels`. When the source is a raster image, render or obtain a larger original or widen the frame. Inspect at least one full-size face or costume crop from the encoded MP4. Use a medium or wide composition when hands, props and the set contribute to the beat. Reserve close framing for an intentional detail.

## Motion and resolution checks

For new scenes, separate posing from painting so both renderFrame and inspectFrame use the same transforms. See projects/senja-anime/web/scene.mjs. Add the issues from inspectCardDensity(name, card, camera, [1080, 1920]) for visible upright vector cards at delivery resolution, even when previewing smaller frames. Check visible action anchors and compare hand targets to their contact points. Test motionSpikes on adjacent poses within each shot, using limits in drawing units per frame squared. For passing poses that stop at intermediate keys, try continuousTrack and recheck the same limits. Keep deliberate holds. Check painted fingers and occlusion visually.

In PowerShell set $env:VIDEOAI_AUDIT='1' and run the render command across the shot. Audit mode writes no pictures. Set $env:VIDEOAI_AUDIT='0' before rendering. For a study prepared with --study, audit 0-149.

## Sound and final output

Use the renderer and export check summaries for routine runs. For a failure, inspect the relevant log section and affected frame range. Keep full transcripts, logs and image sequences on disk so a revision can reopen only the material it needs.

Use [score and sound](score-and-sound.md) when composing or mixing. Keep narration, music, room tone and effects separate until mastering. Time foley to a visible cause, arrange music around the spoken phrases and preserve quiet spaces. Check a quiet phrase, dense cue and ending against narration solo.

Use a separate full-resolution frames directory. Render the full frame range at 1080 width. `VIDEOAI_RESUME=1` skips existing frames only for an unchanged scene, renderer, width and inputs. Keep the output folder outside web. The renderer stores SHA-256 receipts under the output folder in .videoai. It checks JPEG bytes, web files, renderer code, browser version, software mode, hash, width and quality. Missing receipts force regeneration. Before encoding, request the complete intended range with resume enabled so unrequested old frames cannot slip through. Keep web assets fixed during a run. Disable resume for external inputs, non-deterministic scenes or graphics environment changes. Local renderer overrides are `VIDEOAI_CHROME`, `VIDEOAI_PLAYWRIGHT` and `VIDEOAI_SOFTWARE=1`. Encode H.264/AAC. Review the encoded opening, critical contacts and ending. Run [verify_export.py](../scripts/verify_export.py) to check frame count, cadence, codecs, black/freeze spans and audio duration. Pass a WAV master to check alignment at the start, middle and end.

```sh
python skills/projectvideo/scripts/verify_export.py final.mp4 voiceover.mp3 --master mix.wav
```

Use absolute paths outside the workspace and `--ffmpeg` for a specific executable. Width, height and fps overrides are available for requested formats. Inspect flagged intentional holds. Deliver the verified MP4 and report any remaining playback limitation.

## Repeatable production across models

Prepare into an empty web folder. The kit stages videoai.json there to enable automatic audits and verified resume. On an existing project preserve its modules and settings. Set VIDEOAI_CHECK=1 for checked rendering of older scenes with inspectFrame. For a forced rerender use VIDEOAI_RESUME=0. Audit-only mode takes precedence. Use a separate work folder per resolution.

- Keep the project cue sheet as the handoff. Include the approved reference frame path, palette, fixed facial landmarks, costume details, scale, speaker IDs, camera intent, shot boundaries, contact frames, and last verified render range. Carry the approved drawings forward. Change only what the revision calls for.
- Compile actingTrack from performance-rig.js once per actor. Supply fps, gaze keys [frame,x,y], blinks as closure frames, brow and reaction keys [frame,value]. Use per-speaker words [startSeconds,endSeconds,text] and a normalized envelope sampled once per frame. Sample by absolute frame. Use lid, gaze, breath, brow, reaction, opening, round and accent on the drawing. Keep silent listeners separate from narration. The Ikan Kertas example shows silent acting.
- Implement window.inspectFrame(frame) before rendering. Test actual solved contacts, meaningful subject visibility, movement across adjacent poses inside shots and final card density. Return an array of issues. Do not stub checks or loosen thresholds to obtain a pass. Inspect at least one real failure case when introducing a check.
- Render a small sample of the hardest beat first, compare to approved art, then request the full range at delivery size. Confirm the audit covers every intended frame. Check the exported MP4 and record the verifier result, visual review, sound review and unresolved limitations in the same cue sheet.

## Shared actors and visual regression

Use projects/bintang-kecil as a worked example for full-body movement and two-handed action. Preserve the project-specific drawing style. Start from the field structure of web/nara.json, with original measurements, view controls, colors, voice ID, wardrobe and mannerisms. Bind the values to actual artwork. The kit stages actor.js for new projects. defineActor supplies interpolated drawing controls. Author the missing angles before animating through them. Match face and garment landmarks at transitions. Keep per-project drawings and reference frames in the project.

Use walkSegment for planted walk steps and checkSupports with previous and current solved legs. runningStride is a cyclic motion helper with a flight phase. sittingPose is a side-view leg layout. Validate both against the particular floor and seat. For aligned speech, articulation accepts ordered non-overlapping [startSeconds,endSeconds,shape] entries with closed, teeth, wide, open, round, pursed or rest. Bind opening, round and spread to the mouth, and use the active speaker only. Use actingTrack when no phonetic cues exist.

Keep selected full-resolution JPEG frames under projects/<slug>/reference outside web. Render the same frames into a separate work/regression folder. Run python kit/tools/compare_poses.py projects/<slug>/reference projects/<slug>/work/regression using Pillow and NumPy. Inspect flagged regions and correct accidental changes. Preserve prior baselines when adopting an intentional redesign. A match covers only sampled poses. Check motion, silhouettes and the actual soundtrack separately.

For efficient development keep static drawings keyed once, limit dynamic surfaces to their active bounds, and lower raster scale only in smaller previews. Audit at delivery resolution before export. Use the frame receipts for unchanged renders. After verification archive only disposable frame folders in trash/render-cache. Keep masters, source, references and final deliverables with the project.

## Depth and reference review

Before a new production, view projects/bintang-kecil/out/nara.jpg, projects/ikan-kertas/out/poses.jpg and projects/kucing-yang-lebih-sukses/out/perbandingan-ruang.jpg. Record the intended visual similarities and any requested changes in the cue sheet. Use named cast, palette and action landmarks. For a revision preserve the existing cast unless the user requests a redesign.

Block a foreground edge, action plane and distant background. Model supports, handled objects, their thickness and contact surfaces in world space. Draw each illustrated character on a separate transparent plane with its own pose and occlusion. Render these together through finish.render(scene,camera,printLook). Do not clear the depth buffer and paint the cast and set over a background pass. Reserve flat overlays for intentional interface inserts, captions and recording indicators. Use a perspective camera by default. Use controlled changes in viewing angle, height and distance where they serve the action. Check projected grip, foot contact and cast shadows at both ends of moves. A screen-space zoom alone provides no parallax.

For the first moving preview compare two nearby frames from the same shot. Look for relative motion between a nearby edge, the subject and the far wall, visible furniture side faces, and correct occlusion of hands and faces. Inspect the strongest interaction and the widest shot against the references. Fix discrepancies before a full render. If a user explicitly requests a flat composition, record that choice and adapt the stage requirement to it.

Newly staged projects use checkStage in videoai.json. On each newly captured frame the kit checks the scene passed through createFinish for a mesh with nonzero bounding-box volume and distinct camera-space depths in the frustum. This is a structural safeguard. It cannot judge the drawing style, measure how much of an object survives occlusion, or prove motion reads well. Audit-only runs do not draw frames. Always render samples too. Existing projects keep their own engine copies. Merge finish.js and videoai.json together when adopting the stage check. See projects/kucing-yang-lebih-sukses/web-depth for the revised project and web for its earlier version.
