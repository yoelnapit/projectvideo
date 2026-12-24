# Blocking and clipping checks

Use the staged stage-clearance.js with the current new-project.mjs template. Keep one deterministic stageFrame(frame) for audit and capture. Reset transforms from the production clock, including background motion and bone overrides. Push every raniDriver return into issues. Apply IK before sampling contacts. Compare the same frame after a seek and during continuous playback. Keep the synchronous inspectFrame array and checkStage enabled in all locales.

## Before animation

- Assign a distinct existing model to each unrelated prominent role when possible. Review a front, profile and three-quarter lineup at matched head size. Distinguish jaw, hair silhouette, brow, age, build and wardrobe at phone size. A tint alone is insufficient. Use the same rig for live calls, inserts and matching photos. Preserve established identities.
- Block painted environments in depth with motivated light, texture variation, foreground framing, midground props and atmospheric background. Use the Ghibli world outside, character-only ink, and real window views, shadows and material detail inside. Verify sight lines and negative space for faces and numbers before dressing the set.
- Record shot-specific bodies, active obstacles, grips, supports and readable labels in the cue sheet. Measure neutral rig and wardrobe dimensions first. Human capsule radii are conservative initial estimates. Calibrate per named part in local metres using member.radii, including bulky sleeves. For animals or unsupported rigs supply measured extra capsules in world coordinates with name, start, end (Vector3) and radius. Check animal pairs separately.

## Per frame

The starter registers human bodies. Populate its returned arrays inside stageFrame after posing. For hand-built scenes explicitly call inspectBlocking({humans,blockers,contacts,extra}) and inspectLabels(camera,labels,faces) and merge results with driver and inspectShot issues. Each human entry has actor, name and optional radii. Never discard a driver error or substitute an empty audit.

```js
// Example inside the active shot. Dimensions are local to a rigid unit-scale node.
blockers.push({name:'desktop',node:top,min:[-.52,-.03,-.42],max:[.52,.03,.42]})
if (carrying) {
  contacts.push({name:'case grip',from:palmMarker,to:handleMarker,maxGap:.012})
}
labels.push({name:'meetings',sprite:countSprite,width:.72,height:.84})
faces.push({name:'mother',x:faceX,y:faceY,halfWidth:halfW,halfHeight:halfH})
```

- Model actual solids separately, including seat, backrest, door leaf, tabletop, legs, luggage shell and phone. Keep space under tables open. Bake scale into bounds. Update moving nodes before testing. Use separate anchors for palm, handle, sole, cushion and support. Track held objects from the hand or solve IK toward a reachable target. Activate contacts through lift, hold and release, then check support. Inspect hand orientation and fingers in close-up.
- During embraces inspect both forearms against both heads and torsos, including approach and separation. For seated shots verify thighs clear the tabletop and soles meet the floor. For walking, let a single trajectory drive stride and translation. Check foot drift through stance. Correct paths, joint poles, staging or camera when checks fail. Preserve collision checks during deliberate contact.
- Labels use centered unrotated sprites and visible fractions of their texture (default 1). Face rectangles are projected normalized device coordinates, including half extents. Use inspectShot with named anchors and solid occluders for depth visibility. Check margins at maximum badge pulse and along the camera path.
- Run VIDEOAI_AUDIT=1 across the full frame range for each language and restore the environment afterward. Correct failures before capture. Review consecutive frames at each grip, crossing, pose extreme, transition and cut, including clothing, hair, prop edges and faces. Check motion at playback speed. Capsule tests approximate body volumes and cannot certify mesh-level clearance. Report uncovered geometry and unresolved issues accurately.
## Acting and coverage

Use attentionPose(actor,pose,worldTarget,frame,{start,delay,duration}) before the driver. Stagger responses by personality. Only gaze-capable rigs can lead with eyes. Use reachWrist(actor,side,worldWrist,worldPole) after posing and push returned misses. Check palm marker contact separately. Sample foot slide through stance, sleeve and bag overlap, wind response and release.

Register solids for camera rays and props as {name,node,radius,offset} in inspectSightlines(camera,humans,props). Use full world radii and local offsets. Pair with physical blockers or extra capsules. Before capture compare active registrations to the shot list. Treat missing required registrations as failures. Review cuts on both sides for screen jumps and clipped extremities. Summarize recurring issues once with frame ranges and retain full details locally.
