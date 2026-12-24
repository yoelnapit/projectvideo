# Shot decisions

## Director

Give each beat a subject and a reason to cut. Sketch two framings for the decisive moment. Choose the one that lets the audience notice the clue, then read the reaction. Preserve gaze, screen direction and eyeline height across cuts. Hold still when the actor carries the moment. Use foreground reveals, motivated inserts, three-quarter walk tracking and quiet reaction holds selectively.

Import planShot from camera-direction.js. Build samples from evenly timed world-space snapshots of required subjects, each keyed by name with {point:[x,y,z],face:true} for eyes and separate hand, crown, sole or label anchors. Compare at least two plausible angles per shot unless the framing is prescribed. Include opening, contact and exit samples. Choose once per shot. Pass real solid meshes for blockers. Use side 1 or -1 for a world-X action line, otherwise supply angles on the same side of the actual line. Intent options are establish, dialogue, reaction, reveal, insert and farewell.

    const shot = planShot(camera,samples,{intent:'reaction',angles:[12,32,48],side:1,focusOn:'eyes',rackTo:'letter',blockers})
    const view = shot.apply(camera,anchors,progress,liveMeshes)
    issues.push(...view.issues)
    look.focus = view.focus

Progress is 0–1. Set lead toward gaze, e.g. .14 for right. Omit rackTo unless attention transfers. Check live occlusion, focus, framing, speed and the cut on either side. Use a cameraRail for authored paths or bobbing anchors that create jitter. Adjust staging when every candidate fails.

## Palette

Use storybookLight from anime-look.js with createFinish, only on cast for toon conversion and animeOutline. Match sky mood. Set look.focus in camera depth each frame. Keep both eyes and readable objects sharp. Reduce cinf for deep staging. Compare key, fill and rim against skin and textured whites before grading. Motivate warmth at night with a lamp or window. Review highlights at full size. Protect shadow detail and avoid stacking tone maps.

## Scenery

Decide what season, hour, weather and human activity the place reveals. Compose a partial foreground frame, playable midground, distant silhouettes and quiet space around the face. Use createGhibliWorld outdoors. For indoor views put paintedVista({city:true,mood,width,height,seed}) behind a real window with sky behind it. Its layers extend toward +Z by 11% of width. Keep them outside the room. Add material wear, grounded contact shadows and one location-specific prop. Vary silhouettes and avoid repeated square windows as the sole detail. Review foreground sweeps, tangent edges and horizon placement across the shot.
