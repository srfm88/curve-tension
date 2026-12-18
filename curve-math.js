// Copyright (C) 2026 srfm
// SPDX-License-Identifier: GPL-3.0-or-later
// This program is free software: you can redistribute it and/or modify it under
// the terms of the GNU General Public License as published by the Free Software
// Foundation, either version 3 of the License, or (at your option) any later
// version. It is distributed WITHOUT ANY WARRANTY. See the LICENSE file.

// Curve Tension: geometry helpers (no Fontra dependencies, testable on its own)
//
// Handle tension (percentage):
// for a cubic segment p0 -> h1 -> h2 -> p3, extend both handles until they meet
// at point I. Tension of handle 1 = |h1 - p0| / |I - p0|, handle 2 likewise.
// 100 % = handle reaches the intersection (very square), ~55 % = circle-like.

const ON_CURVE = 0x00;
const OFF_CURVE_CUBIC = 0x02;
const POINT_TYPE_MASK = 0x07;

export function lineIntersection(p0, h1, p3, h2) {
  // Lines p0->h1 and p3->h2. Returns { point, t1, t2 } or null if parallel.
  const d1x = h1.x - p0.x;
  const d1y = h1.y - p0.y;
  const d2x = h2.x - p3.x;
  const d2y = h2.y - p3.y;
  const denom = d1x * d2y - d1y * d2x;
  if (Math.abs(denom) < 1e-9) {
    return null;
  }
  const ex = p3.x - p0.x;
  const ey = p3.y - p0.y;
  const t1 = (ex * d2y - ey * d2x) / denom; // along p0->h1, 1 = at h1
  const t2 = (ex * d1y - ey * d1x) / denom; // along p3->h2, 1 = at h2
  return { point: { x: p0.x + t1 * d1x, y: p0.y + t1 * d1y }, t1, t2 };
}

export function segmentTensions(p0, h1, h2, p3) {
  // Returns { t1, t2, corner } with tensions as fractions (0.58 = 58 %),
  // or null when the handles don't meet in front of both points.
  if (samePoint(p0, h1) || samePoint(p3, h2)) {
    return null;
  }
  const hit = lineIntersection(p0, h1, p3, h2);
  if (!hit || hit.t1 <= 0 || hit.t2 <= 0) {
    return null;
  }
  return { t1: 1 / hit.t1, t2: 1 / hit.t2, corner: hit.point };
}

export function handlesForTensions(p0, p3, corner, t1, t2, round = true) {
  const r = round ? Math.round : (v) => v;
  return {
    h1: { x: r(p0.x + t1 * (corner.x - p0.x)), y: r(p0.y + t1 * (corner.y - p0.y)) },
    h2: { x: r(p3.x + t2 * (corner.x - p3.x)), y: r(p3.y + t2 * (corner.y - p3.y)) },
  };
}

function samePoint(a, b) {
  return Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;
}

export function findCubicSegments(path) {
  // path: Fontra VarPackedPath (or any object with coordinates, pointTypes,
  // contourInfo). Returns [{ i0, i1, i2, i3 }] absolute point indices.
  const segments = [];
  let start = 0;
  for (const contour of path.contourInfo) {
    const end = contour.endPoint;
    const n = end - start + 1;
    const type = (k) => path.pointTypes[start + k] & POINT_TYPE_MASK;
    const onIdx = [];
    for (let k = 0; k < n; k++) {
      if (type(k) === ON_CURVE) {
        onIdx.push(k);
      }
    }
    const pairs = [];
    for (let j = 0; j + 1 < onIdx.length; j++) {
      pairs.push([onIdx[j], onIdx[j + 1]]);
    }
    if (contour.isClosed && onIdx.length) {
      pairs.push([onIdx[onIdx.length - 1], onIdx[0] + n]);
    }
    for (const [a, b] of pairs) {
      if (b - a === 3) {
        const k1 = (a + 1) % n;
        const k2 = (a + 2) % n;
        if (type(k1) === OFF_CURVE_CUBIC && type(k2) === OFF_CURVE_CUBIC) {
          segments.push({
            i0: start + a,
            i1: start + k1,
            i2: start + k2,
            i3: start + (b % n),
          });
        }
      }
    }
    start = end + 1;
  }
  return segments;
}

export function selectedSegments(path, selectedPointIndices) {
  // A segment counts as selected when one of its handles is selected,
  // or when both of its on-curve points are selected.
  const sel = new Set(selectedPointIndices || []);
  return findCubicSegments(path).filter(
    (s) => sel.has(s.i1) || sel.has(s.i2) || (sel.has(s.i0) && sel.has(s.i3))
  );
}

export function getPt(path, index) {
  return { x: path.coordinates[index * 2], y: path.coordinates[index * 2 + 1] };
}
