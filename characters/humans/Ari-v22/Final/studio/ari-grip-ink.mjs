// Optional Ari V19 grip setter. Keep the Project Video inverted hull in sync with the GLB surface.
// Use after calling animeOutline(actor.root). If no outline is installed, it also works normally.
export function setAriGrip(actor, side, value) {
  if (side !== 'L' && side !== 'R') throw new RangeError('Ari grip side must be L or R');
  const key = 'Grip' + side;
  actor.express(key, value);
  for (const [mesh, ix] of actor.morphs.get(key)) {
    for (const hull of mesh.children) {
      if (!hull.userData.outline) continue;
      if (!hull.morphTargetInfluences) hull.updateMorphTargets();
      if (!hull.morphTargetInfluences) continue;
      const j = hull.morphTargetDictionary?.[key] ?? ix;
      hull.morphTargetInfluences[j] = mesh.morphTargetInfluences[ix];
    }
  }
}
