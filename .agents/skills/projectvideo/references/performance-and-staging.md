# Performance and staging

**Quick Cheat Sheet (Every AI Model):**
| Task | Primary API / Check |
| :--- | :--- |
| Walk & foot planting | `planWalk` + `naturalWalkPose` + `groundTrack`; verify planted ankle drift `<= 0.004` |
| Arm / hand / prop grip | `raniDriver`, `solveBody`, `HAND_PRESETS`, `reachWrist` + `inspectHands` |
| Seating & room clearance | `seatContacts` / `projectSeatedPose` / `inspectSeatedPose` / `inspectRoomEdges` |
| Camera cuts & continuity | `cameraRail`, `coversFrame`, `screenEyeline`; inspect both sides of every cut |
| Smooth multi-key motion | `continuousTrack` + `motionSpikes`; fix the pose/constraint before raising thresholds |
| Traffic & vehicles | `vehicleTrack` + `inspectTraffic` + `projectVehicleContacts` |
| Hard gate before render | `node kit/tools/preflight.mjs projects/<slug>` + real visual frame inspection |

> Detailed rules below apply when working on the corresponding subsystem.

## Lock the shot and performance before detail

### Check anatomy and room coverage

- For illustrated arms, use actor.js sleevePose or solveSpatialLimb with measured upper arm and forearm lengths. Author the shoulder inside the garment. Paint a continuous shoulder cap in the garment material, end the sleeve on the solved upper arm and overlap skin only under the cuff. A returning forearm can pass in front of the sleeve. Check that projected elbow and wrist motion stays continuous within the shot, including the frame before and after a prop release. Reblock unreachable targets by moving the prop, stepping or leaning. Check actual solved grip in both axes and reject reach error or changing bone lengths.
- Bind the waistband to the pelvis. Cover the thigh roots with a shared hip panel, and orient each short leg along its own thigh. For a crouch, move the hips and bend the knees with the soles planted, then release the prop before stepping away. Compare upright, halfway, deepest bend and recovery poses at full resolution.
- Draw tears in face-local space with cheekTear. Set lidY below the lowest eyelid stroke and chinY above the jaw or moustache. Clip to the cheek and let each stream run downward, then fade before restarting. Review blink, wipe and smile frames.
- Cast rays with inspectRoomEdges from corners and intermediate edge samples on every interior frame against the actual wall, ceiling and floor backing meshes. Extend the room if any ray misses. Review the widest rendered frames for gaps around doors, seams and foreground tiles. Inspect the final video visually even after checks pass.



Use one cue sheet for two passes. The shot director records why the cut happens, the required screen anchors (face, support foot, contact hand or story prop), travel direction, and any intentional crop or concealment. The animation director records starting balance, support changes, gaze, contact and release, and the final pose carried into the next shot. A new shot samples the same actor state unless the cut communicates a change in time or location. Check the frame on both sides of every such cut.

For every scene change, note what the outgoing shot hands to the incoming shot: a looking direction, a gesture in progress, matching shape and screen position, a continuing sound, or deliberate foreground coverage. Match motion direction and pace through the cut unless the story calls for a break. A push toward a prop can hand off to a matching detail at the new location. A motivated foreground pass can carry the camera into another set. Use `cameraRail` from `engine/camera-direction.js` for a shared position, target and lens curve, and `coversFrame` to test opaque foreground coverage on both sides of a concealed cut. Inspect the encoded cut for exposure changes or any glimpse of both sets.

## Traffic

For traffic, key each vehicle on one world timeline with `vehicleTrack` from `engine/traffic-rig.js`. Carry its pose and occupant across reaction cuts. Move departing vehicles out of view on their routes. Use `inspectTraffic` at frame and half-frame times for conservative oriented footprints, including mirrors and tires. Check that driving seats and bike saddles have an attached occupant and inspect the actual silhouette through the windows and from exterior angles. Use `projectVehicleContacts` to register pelvis, knees, grips and pegs. Solve arms to the handlebar sockets. Use `screenEyeline` with the world position of the person being addressed and check both reverse shots.

## Camera

Plan a visual question and answer for a camera move. Establish the geography first, then give the viewer one new subject to notice. A focus pull can take attention from the reaction to the prop and back. Select lens, target and timing together and check face and prop margins during the whole move. Use `projects/uji-ilustrasi-25d/web/scene.js` as a worked local example.

Prototype the hardest movement with the story camera and solid blocking geometry. Keep the actor on a world-space sole anchor. For a walking character use `groundTrack(start, landings)` from `engine/direction.js` to hold each foot in place through support and interpolate its authored swing. Use `solveLimb` for knees and elbows, and keep body weight over the current support before release. For stairs, test the entire shoe or foot volume against tread edges as the foot rises. For a 2D rig, establish usable front and side poses and plan turns according to the available drawings. Split pelvis, legs, upper body, and gaze so a single swing or tilt does not drive every part.

## Motion

For a gesture that passes through several poses, use `continuousTrack` for hips, wrist, gaze and camera. Keys traveling in the same direction share their velocity. Use a hold where an action actually settles. Test constraints at full cadence through the entire reach or step and inspect changes in velocity with `motionSpikes` in world units per frame squared. Set thresholds for the shot scale and intent. Fix a flagged pop in the pose or constraint before changing its threshold. Let a camera rail keep moving across changes in shot intent. Where an editorial cut adds information, preserve the world pose and screen direction across the cut.

Draw near and far limbs with volume, taper and overlap at joints. Keep the support shoe aligned while the swing shoe lifts and rotates. Animate eye closure and expression with intermediate shapes or amounts. Review the face and wardrobe detail at the closest intended camera distance, then watch the full silhouette at playback speed. In 3D, establish real tread heights and available clearance before detailing thresholds or doors. Use `createContactShadows` for flat supporting surfaces when cards or small props have no useful cast shadow. Update each shadow from its world contact and surface height.

## Drawing

Use illustrated 2.5D for new productions. Keep the character drawing on an upright card in 3D. Register front, three-quarter, profile, rear three-quarter and back drawings with the same proportions and local joint names. Use `illustratedViews` in `engine/illustrated-turn.js` to interpolate corresponding drawing controls. Use `drawingAngle` to read heading relative to the story camera. Give head tilt, shoulder follow-through and body weight their own continuous controls within the same facing. Author how the far eye vanishes, how the profile changes and when rear costume details enter. Resolve mirrored asymmetries explicitly. Ramp weight onto the support before pivoting and place each swing foot from authored contacts. Re-anchor drawn limbs at the selected view's sockets. A volumetric character is a separate 3D art choice requiring user direction.

Use the drawing rig in `engine/performance-rig.js` for established flat characters and limited turns with suitable authored art. Choose that technique per shot only when the expected angles read consistently. Keep sockets and silhouette overlaps connected.

## Seating

For seated dialogue, block the seat top, seat front, pelvis, knees and both soles before drawing. For a level chair, build chair-local anchors with `seatContacts` from `engine/seated-rig.js` and draw the seated pose from `projectSeatedPose`. Use `inspectSeatedPose` for the seat and floor, then review the visible silhouette against armrests, tables or nearby objects from every intended camera. Model those additional blockers if the action approaches them. Preserve the world contacts across camera cuts and leave enough drawing margin for the shoes. A transparent card may sit ahead of furniture if its drawn anchors still project onto their matching world contacts.

Check the torso, thighs, shins, shoe footprints, and any reaching arm against the actual blockers. Use `inspectStageClearance` with world-space capsules and rigid blocker-local bounds for tabletop, support, legs, or other solids. Solve a hand that reaches across the set with `worldIllustratedArm` and project the same world joints that the clearance check uses. Reblock a crossing instead of hiding it under an opaque layer. Inspect an oblique view and the delivery view. Distinguish expected foreground coverage from a capsule crossing a solid. Choose conservative radii and keep decorative appendages in the inspection when they can touch a blocker.

## Contacts

Treat the actor's torso as a blocker during gestures. With `armBodyVolumes`, exclude only the intended overlap at the shoulder socket. Check the rest of the upper arm, forearm and palm against the coat volume. Give a hand a clear route in front of the chest before crossing it. Use the projected joint depths with `sleeveDepthPieces` and `handDepthWindow` so the coat hides the portions behind it. Check elbow and wrist acceleration with `motionSpikes` during each reach, release and return. If the elbow changes direction abruptly, adjust the pole or space the movement over more frames.

Project heel and toe contacts as well as the ankle. Draw the shoe to the projected floor line and keep the outsole and stroke above it. Connect hips and trouser legs in the same silhouette and overlap the shoe with the trouser cuff. Add a contact shadow at the floor support. If the floor masks a shoe, reproject the same ankle, heel and toe anchors onto a closer shoe-only card. Use `inspectFootwearPlane` to verify that the floor is behind that card at each projected contact. Check the cuff overlap and the visible shoes in the encoded output.

Solve each arm from a shoulder socket inside the garment, with an elbow pole and stable segment lengths. Reject unreachable prop contacts and adjust the staging. Use `joinedLimbPath` and `paintConnectedParts` for an overlapping torso and sleeves. Apply the wrist rotation and cuff overlap with `atLimbEnd`. For a cup or phone in front of the card, project the world grip with `projectContactToCard` so the hand remains aligned across camera cuts. Reuse the torso opening path for the painted neckline and clip the trim to the garment silhouette. Inspect connected alpha from the painted card and inspect the rendered hold, reach and release for visual overlaps.

Draw each sleeve or trouser leg with one exterior contour. Use `paintJoinedLimb` when a joint seam or doubled outline shows through. Put visible hands and shoes over the exact solved wrist and ankle, and clip face details to the corresponding head contour. Review the actual drawings at the narrowest angle of a turn and on both sides of each depth-order change. A center-point audit alone cannot establish that the painted silhouette clears the scene. At a high-risk contact, check the visible boundary and the relevant solid using consecutive frames or a shape probe.

## Diagnosis

When reviewing a reported glitch, decode the exported clip into numbered frames. Review consecutive sheets rather than a sparse set of poses. Enlarge the hands, feet and silhouettes around each reported turn. A shoe needs both its world position and world heading locked while planted. Use `plantedHeading` with the same swing intervals as `groundTrack`. Draw hand artwork via `atLimbEnd` with a deliberate overlap at the cuff. Clip front and rear costume details to their assigned coat region and review when one side becomes visible. Recheck the encoded frames after the correction.

## Turns

Resolve one camera-relative body angle before selecting any costume panel, pelvis width, shoulder socket or near/far order. Use `coordinatedDrawingView` for a bounded head lead and `illustratedVisibility` for the eye and costume handoffs. Express follow-through as continuous offsets within the selected illustration. Keep independent frame delays away from view selection. Place the leg roots inside a visible pelvis garment that meets both legs. Clip the iris and catchlight to the lid shape, retire the far eye before profile, and reserve rear costume art for angles where the rear surface is actually visible.

Keep a turning character and its painted features opaque. When an eye or costume panel rolls out of view, move or foreshorten its drawing and trim it against the viewpoint's silhouette or occlusion mask. Use `drawOccluded` in `engine/illustrated-turn.js` with the visibility value as an aperture width. Let a nearer feature cover a farther feature as the turn continues. Reserve opacity changes for materials or editorial effects that actually call for transparency.

Register both eyes to the same nose bridge in every authored view. Use `placeFarEye` to keep the far eye away from the bridge and the near eye. Its aperture, outline, and catchlight must narrow as one shape. Anchor buttons, stitching, and pockets to an authored panel with `drawOnPanel`. Narrow or move the entire panel as the body turns so details retain their spacing.

Place shoulder sockets inside the coat shape. With `joinedLimbPath` and `paintConnectedParts`, stroke the component shapes first, then fill the overlapping sleeve and torso to clear internal outlines. Use controlled seam lines where the near sleeve overlaps the coat. Check the whole painted layer with `inspectSeparatedInk` to flag hands, shoes or accessories disconnected from the actor. Use visual inspection to distinguish intended detached elements and check overlaps that stay connected but look incorrect.

For turns with eyes, wardrobe and hand overlaps, use `yawTrack` and `facingProjection` from `engine/illustrated-turn.js`. Animate body and head yaw in radians in world space and subtract camera azimuth at sampling time. Register eyes, shoulder and wrist targets, and garment panel corners in a local 3D coordinate system measured in drawing units. Project into the upright character canvas, retaining the signed depth as layer metadata. Use `projectFaceFeature` for face curvature, back-facing visibility, and foreshortening. Apply the nose bridge or hair contour as a final mask. Project three anchors of each cloth panel and pass them to `drawOnPanel`. Choose front or rear by the projected normal. Use `sortDrawingLayers` for sleeves and wrists relative to the coat. When a limb genuinely crosses the torso at varying depths, split its drawing into separately ordered parts and inspect the crossing. Keep the silhouette and painted features as 2D artwork on the card. Use `projects/uji-ilustrasi-25d/web/illustration.js` as the local example.

Put the character's tunable turn parameters in shot data. Use `fitEyeAperture` for per-eye angular cutoffs, face-edge and nose margins, maximum center correction, and a smooth reduction in opening width. Keep coat contours close to their neutral volume and damp small waist offsets with `dampedTrack`. Keep that damping off world-space planted feet. Tune lift and swing easing only within authored step intervals. Use `projectContactToCard` to map the actual world contact ray to the 2D sole, then compare the solved drawn sole to the world anchor in encoded-resolution screen pixels. Review the reported problem frames from the export before describing what improved. Treat angular, depth and contact tests as specific evidence alongside the visual comparison.

## Arms

Use `projectIllustratedArm` from `engine/illustrated-arm.js` to solve the elbow with a chest-local pole before projecting. Author upper and forearm lengths, pole out/down/back offsets, and a bounded wrist gesture in drawing units. Depth controls paint order only. It should never select a different elbow bend or wrist pose. Use `sleeveDepthPieces` and `clipSleevePiece` when a bone spans the coat depth. Use `handDepthWindow` so the hand can cross the same boundary by parts. Audit elbow and wrist acceleration even when the arm is behind the coat. The single coat depth is an approximation for upright drawn characters. For strong overlap, close-ups of foreshortened hands, or props wrapping around a character, author region-specific occlusion and additional drawings.

## Hair

For hair turns, use a registered hairline and keep front asymmetry small around straight-on views. Clip pins and highlights to the actual hair silhouette. Combine the angular eye limit with the facing-normal band and a soft center-shift limit to avoid an abrupt disappearance when projected space runs out. The Penilik Lentera example keeps these controls in `projects/uji-ilustrasi-25d/web/turn-tuning.json`.

Check the face turn in consecutive close-ups. Use `noseHandoff` to collapse the interior nose mark before the external profile nose grows. Give the nose a single owner at each angle and use that view for the nearby eye mask. Project ears and lobe anchors with `projectSideFeature`. Paint rear ear art below the head, reveal the near ear through an opaque aperture driven by depth, and paint the hair above both. Attach jewelry to the same projected lobe so it is hidden with the ear. Let the temple contour follow the near-ear anchor gradually. Clip surface marks to the final hair shape. Export matching before/after crops at the same frames when reviewing these problems.

For a painted hair sheen or beard that travels with a turn, use `illustratedSurface` to keep the mark on the same head-local longitude. Trim sheen ribbons at the projected horizon and narrow their width smoothly at grazing angles. Clip stubble to the projected jaw band and face outline. Use the same surface projection in torso space for a stand collar. Draw the far rim behind the neck and the near rim over it. Give the collar clasp and coat placket the same projected front anchor. Check close-up sequences across straight-on, profile and the signed-angle seam, where mirrored details can jump even when the head angle stays smooth.

## Audit

For contact, solve to the actual world point. During a grasp, follow the prop transform and preserve the contact side of the surface. Fix unreachable targets by reblocking. Check limbs and props with the clearance method below and check visibility from the story camera. Use a conscious cover or cut when an action is intended to be hidden.

Use `directShots(shots, frameCount)` to test contiguous frame coverage and `inspectShot(shot, camera, subjects, blockers)` to test named anchors against the frame and selected solid blockers. Expose `window.inspectFrame(frame)` returning an array of issues to add project-specific checks such as unreachable limbs, unexpected occlusion, ground clearance or missed contact. Run the usual render command with `VIDEOAI_AUDIT=1` on movement intervals and cut boundaries. Any returned issue fails that run. The audit checks authored anchors and blockers. Play the moving render to judge silhouette, drawn overlap and acting.

## Give the shot an action

Write what the character is doing, what they are looking at, and what changes by the end. Mark the anchor frame for a glance, step landing, touch, or release. A narrator can discuss grief while the character stops reaching and lowers their eyes. The action should communicate with the audio off. A held reaction can last through a sentence when its weight carries the beat.

- Key the starting pose, preparation, main gesture, and recovery. Use timing and spacing to show effort. Let the eyes or head lead a decision, then let weight, hands, and loose clothing respond with their own timing. Use arcs for hands and head turns, with asymmetry and small settles around major poses. Land deliberate accents alongside the words or sounds that motivate them.
- Keep cyclic motion for actions that repeat in the story. Give a walk planted feet and weight transfer, match stride distance to root travel, and handle entry and exit. In a dance, key phrases with different holds, accents, and transitions. Keep the human performer and the articulated puppet distinct. A puppet can stop sharply at its joints while the string or sleeve settles.
- Use idle motion sparingly. Vary where a blink or breath lands, and hold a clear silhouette when attention should be on the face or prop. Continuous synchronized bobbing, a pelvis that slides under planted feet, clockwork swaying across unrelated shots, and locked upper bodies during large arm motions are signs to re-key the action.
- Track the supporting foot, gaze target, held props, and facing across cuts. Use a held wide for spatial clarity, a medium for the gesture, and a close-up or insert when it supplies specific new information. Preserve enough travel and screen space for the readable part of the action. Keep the camera still when a change of viewpoint would steal the beat.

## Block the action in three dimensions

- Give characters a foot anchor and separate torso, upper arms, forearms, hands, and held props when the action calls for articulation. Keep drawing pivots and overlap at shoulders, elbows, and wrists consistent through the full pose range. Use the camera-facing rig for legibility and choose an authored side or back drawing when a turn would make the card edge-on.
- Set actor depth and contact points before polishing the set. Mark allowed contacts such as palm on tabletop or foot on the stage. For a grasp or placement, solve the hand to a world-space target and attach or release on the intended frame. Sweep the clearances of the actual animated hand, elbow, and prop through preparation, contact, and follow-through. Check both depth intersections and final screen visibility. A prop in front of an actor can legitimately occlude them, but the hand must still pass on the intended side of the solid surface.
- Review turns, walk paths, closest approach to set pieces, cross-actor gestures, and nearby camera moves at their intermediate frames. For each contact, play back at speed and single-step the entry, closest pose, and separation. With collisions, fix the staging, hand target, path, or layer order and test again. Use a debug bounding box or side camera to diagnose depth, then verify from the story camera. Check for flickering depth, detached limbs, feet sinking, off-screen key actions, and unintended head or hand occlusion.

### Optional clearance check for a Three.js rig

Copy [blocking-clearance.mjs](../assets/blocking-clearance.mjs) into the working project when many frames around an interaction need checking. At each prospective problem frame, update world matrices and get the relevant joint positions in the solid prop's local coordinates. Pass an arm segment or a point for a hand, its radius in the same units, and tight min/max corners of the solid volume. Use separate boxes for a hollow or irregular prop. For rotated props transform the joint points into the box's local axes. With uniform scaling, convert the probe radius by that same scale. For nonuniformly scaled props, use metric coordinates on the prop's axes or a conservative bound.

```js
import {capsuleBoxClearance} from './blocking-clearance.mjs';

const {gap} = capsuleBoxClearance(
  forearmStartInTableSpace, forearmEndInTableSpace, forearmRadiusInTableSpace,
  tabletop.min.toArray(), tabletop.max.toArray(),
);
```

Use a positive radius for physical parts. A negative gap flags intersection and a zero gap is contact. The value saturates at minus the radius when the centerline enters the solid. Allow intended contact within a small modeling tolerance for the designated pair and contact window. Check the same motion between sampled poses and inspect rendered frames to judge texture edges, visible seams, and framing.

## Sleeves

For shoulders and wrists, place both sleeve roots inside the torso artwork. Use `joinedLimbPath` with `socketOverlap` and `cuffOverlap` to join the drawn parts while preserving the solved contacts. Draw garment details behind the arm. Inspect the silhouette in motion and use `inspectSeparatedInk` to catch detached components. Check separately rendered shoes in the composite.

## Face

Derive eyes, nose and mouth from the same head angle. Fit the far eye behind the bridge and narrow its aperture before it disappears. Inspect both three-quarter views and the final held expression at encoded resolution.

## Hands

For 3D adults see human.js and projects/titip-cahaya/web/scene.mjs. In actor space +X is left. At rest check inward palms, downward fingers and forward thumbs. For a sphere pass sphereSupport(center,radius,side,share) target and rotation into pose, with share rising as both hands meet. Check handGaps on the rendered palm and finger pads, reach, wrist bend, inter-hand clearance and abrupt thumb motion through release. Sampled gaps assume unit-scale ancestors. Adapt contacts to the object shape. Compare delivery and oblique crops.

For paired hands, use the same anatomical drawing and wrist width, mirrored for handedness. Animate pose through the same controls. Inspect both resting hands side by side. Hide the proximal skin edge under the cuff and keep shoulder fabric continuous with the torso. Check this visually as well as with the ink and contact audits.

## Eyes

Use `fitEyeAperture(..., {minRadius})` to establish the smallest readable eye in drawing units. Compress eyelid height with width and remove the far eye and its brow together before they become flecks. Review the nose handoff against the disappearing eye at the exact angle flagged in reference frames.

## Grip

For illustrated side views, contactArm in contact-arm.js solves a fixed upper arm, forearm and hand from the fingertip target and a wrist bend in radians. Use the same returned arm for drawing and inspection. Draw the forearm to arm.wrist and overlap the hand base with the cuff. drawProfileHand uses pinch, cup and load in [0,1] to shape the thumb, fingers and contact shading. Use arm.point(along, across) for a local palm landmark in drawing units. Inspect arm.miss, wrist and elbow acceleration, and the distance from the actual transformed object contact to the palm throughout a hold. Check full-size crops on both sides of release. This profile helper needs separate artwork for palm-facing views and deep foreshortening.

## Timing turns

Use staggerTurn in actor.js for a coordinated turn. Sample one continuous angle curve at the head, shoulder and pelvis times. Nara uses delays of 0, 5 and 9 frames at 30 fps. Adjust timing for the performance. Lead with the eyes. Check shoulder overlap, limb depth, planted feet, angular acceleration and the head-to-body angle. Inspect intermediate drawings in both directions before accepting a new baseline. Nara demonstrates a right-facing profile to front and back to right profile. Her rear drawings are static studies.

## Walking

For a right-facing side walk use walkingArm in walking-arm.js with side -1 for the near arm and +1 for the far arm. Measure separation as near foot x minus far foot x, smooth it around the sampled frame and fade it at stops. Keep each arm opposite its own foot. Let both elbows flex toward the travel direction and tuck the far thumb behind the palm. Draw the far hand at the same depth as its sleeve behind the coat during the pass. Check front, passing, extended and rearward poses. Blend the relaxed wrist and fingers into contactArm only as the actor reaches. See projects/bintang-kecil/web/nara.mjs for the illustrated example.
