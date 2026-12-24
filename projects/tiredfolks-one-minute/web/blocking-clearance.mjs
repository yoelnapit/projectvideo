/**
 * Find the signed clearance of a capsule from an axis-aligned solid box.
 * Points, radius, and box bounds use the same coordinate system and units.
 * A zero-length segment represents a sphere. Along is a fraction of the segment.
 */
export function capsuleBoxClearance(start, end, radius, min, max) {
  const direction = end.map((coordinate, axis) => coordinate - start[axis]);
  const cuts = [0, 1];

  // Between crossings of the six box planes, distance squared is a quadratic.
  for (let axis = 0; axis < 3; axis++) {
    if (direction[axis] === 0) continue;
    for (const bound of [min[axis], max[axis]]) {
      const crossing = (bound - start[axis]) / direction[axis];
      if (crossing > 0 && crossing < 1) cuts.push(crossing);
    }
  }
  cuts.sort((a, b) => a - b);

  let closestSquared = Infinity;
  let along = 0;
  for (let i = 1; i < cuts.length; i++) {
    const lo = cuts[i - 1];
    const hi = cuts[i];
    if (hi === lo) continue;
    const middle = (lo + hi) / 2;
    let quadratic = 0;
    let linear = 0;
    for (let axis = 0; axis < 3; axis++) {
      const atMiddle = start[axis] + middle * direction[axis];
      if (atMiddle >= min[axis] && atMiddle <= max[axis]) continue;
      const bound = atMiddle < min[axis] ? min[axis] : max[axis];
      quadratic += direction[axis] ** 2;
      linear += direction[axis] * (start[axis] - bound);
    }
    const candidate = quadratic > 0 ? Math.min(hi, Math.max(lo, -linear / quadratic)) : lo;
    let squared = 0;
    for (let axis = 0; axis < 3; axis++) {
      const point = start[axis] + candidate * direction[axis];
      const nearest = Math.min(max[axis], Math.max(min[axis], point));
      squared += (nearest - point) ** 2;
    }
    if (squared < closestSquared) {
      closestSquared = squared;
      along = candidate;
    }
  }
  return {gap: Math.sqrt(closestSquared) - radius, along};
}
