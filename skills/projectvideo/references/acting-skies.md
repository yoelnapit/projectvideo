# Acting and skies

## Active ragdoll

Generated scenes stage active-ragdoll.js. Example for a 186-frame 30 fps shot:

```json
{"reactions":{"Bento-V7-0":[{"start":12,"kind":"stumble","side":"R"},{"start":78,"kind":"fall","side":"L","hold":0.61}]}}
```

- Select all or a human cast key. Place one event per beat. start is the first frame. strength 0.25–1.25 sets the impulse. side controls the asymmetry. hold is the seated pause in seconds, default 0.45. Keep the full recovery inside the timeline. For custom actors tune seatHeight in unscaled metres (0.025–0.28) for clothing thickness.
- This is a reduced active model for planted feet, torso, head, elbows and shoulders. Gravity affects descent, contact feeds joint impulses, and damped joints return to the driven pose. It supports level ground and a backward seated fall. No passive tumbling, stairs, lateral travel, moving platforms, cloth simulation or automatic object response. Keep the landing area clear. Avoid overlapping a walk, jump, carried prop or hand cue with a reaction. Use a look or emotion cue as appropriate.
- For custom scenes build reactionTrack once per actor after raniDriver. Pass the actor's own jump list in the timing object. Apply to the final pose before drive. Preserve inspectFloor via inspectBlocking, motionAudit, shoeShadows and inspectHands. Audit all frames including impact, then check low-angle contact and recovery at normal speed. Use node --test kit/tools/reaction.test.mjs after changes.

## Gravity and landmarks

Generated shorts include gravity.js. Use seconds and metres. Example timeline fields for a stationary character at 30 fps in a 90-frame shot:

```json
{"gravity":9.81,"landmark":"mill","jumps":{"Bento-V7-0":[{"takeoff":30,"height":0.2}]}}
```

- Use the exact actor key. Height is the vertical rise in metres, capped at 0.35 times body scale. Set gravity to 1.62 for lunar flight. Schedule standing jumps on level ground outside the walk interval. Keep anticipation and recovery in shot, check for overhead obstacles and clear both feet. The generated driver samples the torso and feet, while the floor shadow remains grounded. Avoid placing new reach targets inside a jump unless tracked each frame.
- For free props, flight(height,gravity).at(elapsedSeconds) gives height above launch and vertical velocity for equal start/end elevations. Supply horizontal motion, support and collision response separately. The helper does not simulate rigid bodies.
- For meadow shots choose cottage, mill or none to fit the narrative. Check rotor clearance and cut silhouettes at several angles. Custom worlds should share one wind clock. Review the path edge, parallax, horizon and contrast. Use instanced or batched geometry for repeated details. Test with node --test kit/tools/gravity.test.mjs before a full audit.

## Repeatable performance

Use the same timeline, generated runtime and seed for comparisons. Validate performance before rendering. Acting cues are ordered, end-exclusive and non-overlapping per actor. Use the exact staged name or all. Use lookAt:[x,y,z] in world coordinates for a motivated gaze. Match the cue to the action and vary its onset per actor. Use standingPose for idle weight transfer and blinkAt(seconds,index) for independent blinking. Keep prop targets reachable throughout the pose. Audit consecutive frames within each shot to catch body and limb crossings against registered rigid blockers, including moving blockers. Check hair, clothing, digits and deformable props visually as well.

## Reach and grip

Generated scenes accept this example under timeline.acting for a compatible rig. Measure the target for each performance. Coordinates here are illustrative.

```json
{"Raka-0":[{"start":10,"end":50,"emotion":"focused","R":{"gesture":"cup","target":[0.30,0.90,0.24],"pole":[0.55,0.77,0.14],"contact":21,"release":38,"arc":0.034,"turn":0.26}}]}
```

- The target is the wrist center. Offset from the handle by the calibrated grip. The pole guides the elbow. Use separate cues per side, with both hands in the same beat for a wheel. Cue end is exclusive. Give the reach and retraction about 0.37 s each unless motivated. The wrist follows a smooth arc while fingers open, close in sequence and release. Keep the prop supported until the grip closes.
- For a moving target pass frame and arms.R.reach or arms.L.reach to drive. Set start, contact, release and inclusive end, with world-space Vector3 target and pole sampled each frame. Keep the prop trajectory continuous throughout the hold. Do not apply a second wrist solver to that hand. An out-of-range wrist is an audit failure. Move the body or prop closer.
- The 27-bone Rani family gains two extra joints per digit at runtime on compatible binds. Source GLBs stay unchanged. Inspect after raniDriver initialization. For the older 17-bone cast use their calibrated bends. For a new topology inspect axes and skin weights first.
- Use planWalk with fps and frames. Steps longer than 0.55 s by default settle early. Use sustain:true only for deliberate slow pacing. Time gaze, shoulder rotation and weight shift to precede the reach. Review normal-speed contact and release before final export.

## Visual direction

- Standard runtime uses gesture.js through raniDriver. New Blender humans should have Thumb, Index, Middle, Ring, Little bones suffixed L/R and compatible bind axes, Blink, Smile, Frown and directional gaze. Separate finger bones work independently of gaze. Existing Hana, Sora and Raka use calibrated skin deformation with their original GLBs. Preserve material names through shading. Changed topology needs calibration and a per-digit test.
- Choose a gesture from the action. Register the contact point in prop space, solve the wrist after posing, and measure pad distance and penetration against the actual prop. Release after support transfers. A wrist target alone cannot certify grip. Review the contact from two angles, including thumbs and occlusion. Match close-up inserts to the same blocking and costume.
- For typing stagger left/right finger phases and synchronize vertical key travel with the active fingertip. For wheels use two separate rim targets, handles need space for the thumb and cup wall. Support phones at the lower edge with the little finger. In idle use relaxed curls. Preserve gaze and brows across cuts. Choose smile only when the story motivates it.
- Keep storybookLight, character-only ink, createGhibliWorld for outdoor nature, paintedVista for receding silhouettes and cloudWash(ctx,width,height,day) from celestial.js for baked skies. Stage foreground foliage, mid-distance architecture, haze, warm practical light and a cooler fill. Keep the face readable, clear celestial silhouettes of framing clutter, check highlights and skin at delivery size.
- For a visible Moon or Earth import celestialBody from ./celestial.js. Create once with celestialBody(parent,{earth:true,radius:.67,position:[.95,2.14,-3.1]}) and call body.userData.update(frame/fps) for each absolute frame. Set earth false for the Moon. Leave radius times 1.36 clear for the atmospheric shell. Surfaces are stylized procedural illustrations, unsuitable for geographic accuracy. Keep diagrams on paper flat.
- Review only targeted frames first, then run the full stage audit before encoding. Project Luna 01 web/scene.mjs and web/sets.mjs demonstrate the custom setup.
