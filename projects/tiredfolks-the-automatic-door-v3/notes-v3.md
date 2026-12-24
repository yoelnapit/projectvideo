# The Automatic Door V3 · Tiredfolks
Only Ari's approach, walk and footstep sync change. Bento, location, edits, door timing, final reaction, music-free policy, and original GLBs stay as before. V2 remains in its own sibling folder.
 
## Gait
V2: 54.6 cm median surveyed root advance per step, 8.3 cm peak swing clearance, 23.4 cm vertical pelvis range and large late support knee collapse. V3: 45.4 cm, 5.5 cm, and 7.6 cm respectively in main visible range. Native body/foot IK driven by a curved route. Contact phase fits canonical Ari's skinned boot cross-section; heel/load/toe and earlier transfer support the shorter stride. Asymmetric arm spacing, opposition, elbow/finger follow-through and lateral shift remove the synchronized locked look. Natural flat plants stationary in the sampled coordinates, genuine rotation is not counted as flat slip.
 
## QA
- Complete native frame audit plus local signed distance on actual posed asset vertices and actual boot-sole geometry at integer/half-frame steps around moving leaves. The intentionally invalid test at frame 421 gives 24 mm signed intrusion with both doors forced shut, but positive live clearance. Minimum measured live crossing clearance 37.97 cm at frame 409.
- Review main scene frame 330–455 (11.00–15.17), and side, rear and front diagnostic views outside the narrative edit. Door motor begins f376, Ari actual left/right plants use regenerated mix; door closes after passage.
- See work/gait-evaluation.json, work/v3-clearance-summary.json, work/v3-negative/observed.json, work/decoded-export.json and work/foley-cues.json.
- Local asset/render pipeline; no narration, text, commercial sounds, music or publication. Genuine CC0 recordings credited in foley-cues JSON.
