# ProjectVideo V8 · optional modules for 3D humans
## Acting
Use human.js with age 18–90, build .92–1.08, faceWidth .9–1.1. These are stylized adult variations. Keep cast options constant. In pose animate weight (lateral displacement), dip (positive downward), asym (brow, cheek and smile bias) and follow (signed lag). Start near .017, .01, .3 and .2 respectively. Compute lag from keys at frame f and f−4. Check planted shoes, elbows, wrists, tucked(), gaze and cloth on adjacent frames. See projects/titip-cahaya/web/scene.mjs.

## Speech
Use cinema.js lipTrack(timeline,alignment) once per take. Pass {phonemes:[{symbol,start,end}]} in seconds or ElevenLabs-style {characters,character_start_times_seconds,character_end_times_seconds} from the same take. Letters approximate articulation. Supply verified speech windows separately via direct.py. In pose set viseme to track(frame,shotSpeakerName,visible) using the actual actor's name. Check speaker identity, closures, vowels and pauses against sound. Keep offscreen and inner voices silent on faces. No automatic alignment from MP3.

## Props
Use sphereSupport for the ball. For bottom support use cinema.js propSupport(kind,worldCenter,worldQuaternion,side,height) and spread its result into pose with grip 1. Blend target, orientation and grip through reach and release. Tested local XYZ dimensions in scene units: cup .13 diameter × .18 tall, phone .18 × .02 × .09, book .24 × .05 × .17. Local +Y faces up. Refit other dimensions, handles and upright grips. Check the actual palm and digits against solids from delivery and oblique views. See projects/titip-cahaya/out/fitur-v8.jpg.

## Cinema
Use cinema.js compose(camera,aim,eye,anchors,focusPoint) with world spheres {point,radius} for all required anchors. Feed its returned depth into createFinish. For a reaction close-up include the face and intended prop, mark deliberate crops in cues. twilight(scene,feetX) returns a frame and energy sampler for this level floor. Register stable roots once with continuity({cast:[...],props:[...],lights:[...]}) and append returned checker issues in inspectFrame. It checks parent, child count, geometry reference and color within the loaded scene. Exclude intentionally animated colors. Compare approved references across projects. Reuse adjacent motion samples only for deterministic poses. Retain every current-frame check.
