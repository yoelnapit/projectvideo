# The Automatic Door V4 / Tiredfolks
New isolated version. V3 and original Bento V7 and Ari source GLBs stay intact.
 
## Direction
Bento brakes outside the visibly closed entry. He checks it again and waves at the sensor. Ari walks through at normal speed, Bento sees his chance and starts after him, but the door closes before Bento can cross. The approach, panel closure and brake share one low three-quarter view. The close-up stays outside the glass: eyes drop, mouth tightens and the shoulders give way. Recessed cross-street storefronts, distant window glows, sidewalk seams/ironwork and a restrained bounced highlight frame the action; no text or brands.
 
## Beats at 30 fps
- First brake f28; second rejection f155; distracted wave f178-239.
- Ari opens f376, passage f407-421. Door starts to close f432 and meets f458 (15.267).
- Bento's two committed contacts f443 and f463, late brake f464; recovery foot f476, palms drop, outside reaction f491.
- No music, voiceover or subtitles. Actual door/step recordings with links in work/foley-cues.json.
 
## Gait and verification
- Ari keeps the same overall speed as V3 (~0.94 m/s). Calibrated boot-sole rocker, lower swing and pelvis support solve change the motion itself. Measured visible vertical pelvis range ~7.6 to 4.5 cm; peak actual sole swing ~5.5 to 4.2 cm; peak foot rotation 4.95 to 3.58 deg/frame. One short forward-swing shin peak is higher; p95 is nearly unchanged. Flat planted ankle slip effectively zero.
- Bento's native latest jog arm/recovery layers are applied gently; actual planted legs and timing stay project-authored because of the threshold.
- 748 integer and half-frame samples passed. Closest visible Bento surface stays 64 mm from glass even during the closing sweep. Positive controls intentionally close the leaf on Ari and place Bento through the plane; tested check finds ~24 mm penetration for each. Actual export checks independently count video frames, audio duration and recorded cue timestamps.
- See work/production-hashes.json, work/gait-evaluation.json, work/v4-clearance-summary.json, work/v4-negative/observed.json and work/decoded-export.json.
