# Close-up and acting review

Use the generated actor driver. On compatible FacePeach, MouthLine and WarmLip meshes the engine fits lip depth to the character once. It preserves upper cheek expression and drives the central mouth separately. Do not add another smile morph, scale the mouth patch or stack a second lip overlay. Other rigs retain their native controls.

- Match phoneme boundaries to supplied speech. Inspect adjacent vowels in motion. M, B and P closure must hold when their aligned cue maps to m. Check a, i, o and rest. Use modest controls first. Avoid a repeating smile or constant surprise. Do not animate a narrator's voice on a silent actor.
- Check the full-size frames linked from work/acting-draft.html or work/acting-draft-eevee.html and the matching movie. Review neutral, first expression, peak and release from the actual camera. Watch for dark cheek ridges, doubled outlines, floating lip corners, popping jaw and sudden eye shifts. Verify that gesture timing, hand contact, prop weight and screen direction support the beat.
- Preserve the original cast and seed when comparing revisions. Make one motivated change at a time. Review an adjacent pair around each cut. Numerical checks cannot judge performance, intent or audience response.
- For mesh changes run node --test kit/tools/mouth-surface.test.mjs and node kit/tools/benchmark.mjs. Verify the Blender composite separately if requested. Preserve accurate production records, attribution and platform disclosures.
