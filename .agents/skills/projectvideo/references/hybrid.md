# V16 production notes

## Hybrid adult cast
For Rani copy characters/rani-motion/out/Rani-16.2.glb to fresh P/web/cast.glb. For a compatible adult variant adapt characters/rani-motion/inputs/sari.json in P/inputs/cast.json. Run node K/character.mjs P/inputs/cast.json P/work/characters and copy the returned file as cast.glb instead. Reuse per character across locales. Clothing topology and accessories are shared. Preserve the pinned source.

Import loadActor from ./glb-actor.js and raniDriver from ./rani-motion.js. Set actor=await loadActor(scene,'./cast.glb') and pose=raniDriver(actor) once. Author pose(options) per frame and collect returned issues in inspectFrame. Use reference rig units for motion offsets, world coordinates for target. Lead gaze before head and hands. Check planted feet, fabric, grip and silhouette through cuts. studyPose is a demo. Full speech articulation and cloth simulation need separate work. Use studioLight from ./studio.js and createFinish from ./finish.js.

## Modular room
Import createRoom from ./environment.js. Set scale=actor.profile?.scale??1 and room=createRoom({seed:1,scale,items:[{type:'bench',id:'seat',z:-.355*scale},{type:'table',id:'desk',x:1.2*scale}]}). Add room.root to the scene. Explicit x,z are metres. Keep axes aligned. Read room.anchors.get('seat').getWorldPosition(point) for seat contact and 'floor' for ground. Set room.objects.get('seat').visible per frame. Append room.inspect() issues to inspectFrame. Pass an optional world Box3 for body contact checks. Bounds are conservative. Check feet, walls, clothing and grips separately. Keep checkStage enabled. Call room.dispose() at teardown.
