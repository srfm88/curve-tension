// Copyright (C) 2026 srfm
// SPDX-License-Identifier: GPL-3.0-or-later
// This program is free software: you can redistribute it and/or modify it under
// the terms of the GNU General Public License as published by the Free Software
// Foundation, either version 3 of the License, or (at your option) any later
// version. It is distributed WITHOUT ANY WARRANTY. See the LICENSE file.

import assert from "node:assert/strict";
import {
  findCubicSegments,
  handlesForTensions,
  selectedSegments,
  segmentTensions,
} from "../curve-math.js";

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// 1. Quarter curve from (0,0) to (100,100), corner at (0,100)
//    handle 1 vertical, 58 long; handle 2 horizontal, 70 long
let r = segmentTensions({ x: 0, y: 0 }, { x: 0, y: 58 }, { x: 30, y: 100 }, { x: 100, y: 100 });
near(r.t1, 0.58);
near(r.t2, 0.7);
near(r.corner.x, 0);
near(r.corner.y, 100);

// 2. Setting tensions back gives the expected handles
let h = handlesForTensions({ x: 0, y: 0 }, { x: 100, y: 100 }, r.corner, 0.64, 0.64);
assert.deepEqual(h.h1, { x: 0, y: 64 });
assert.deepEqual(h.h2, { x: 36, y: 100 });

// 3. Non-rectangular box (slanted handle), round trip
r = segmentTensions({ x: 0, y: 0 }, { x: 20, y: 60 }, { x: 150, y: 200 }, { x: 300, y: 200 });
const h3 = handlesForTensions({ x: 0, y: 0 }, { x: 300, y: 200 }, r.corner, r.t1, r.t2, false);
near(h3.h1.x, 20);
near(h3.h1.y, 60);
near(h3.h2.x, 150);
near(h3.h2.y, 200);

// 4. Parallel handles and zero-length handles give null
assert.equal(segmentTensions({ x: 0, y: 0 }, { x: 0, y: 50 }, { x: 100, y: 50 }, { x: 100, y: 0 }), null);
assert.equal(segmentTensions({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 30, y: 100 }, { x: 100, y: 100 }), null);

// 5. Segment finding on a closed "o"-like contour (4 cubic segments) + a line contour
//    pointTypes: 0 = on, 2 = cubic off
const path = {
  coordinates: [],
  pointTypes: [],
  contourInfo: [],
};
function addContour(points, closed) {
  for (const [x, y, t] of points) {
    path.coordinates.push(x, y);
    path.pointTypes.push(t);
  }
  path.contourInfo.push({ endPoint: path.pointTypes.length - 1, isClosed: closed });
}
// circle-ish: starts with on-curve
addContour(
  [
    [100, 0, 0], [155, 0, 2], [200, 45, 2],
    [200, 100, 0], [200, 155, 2], [155, 200, 2],
    [100, 200, 0], [45, 200, 2], [0, 155, 2],
    [0, 100, 0], [0, 45, 2], [45, 0, 2],
  ],
  true
);
// rectangle: no cubic segments
addContour([[0, 0, 0], [10, 0, 0], [10, 10, 0], [0, 10, 0]], true);
let segs = findCubicSegments(path);
assert.equal(segs.length, 4);
assert.deepEqual(segs[3], { i0: 9, i1: 10, i2: 11, i3: 0 }); // wraps around

// contour starting with an off-curve point
const path2 = { coordinates: [], pointTypes: [], contourInfo: [] };
const pts = [
  [45, 0, 2],
  [100, 0, 0], [155, 0, 2], [200, 45, 2],
  [200, 100, 0], [200, 155, 2], [155, 200, 2],
  [100, 200, 0], [45, 200, 2], [0, 155, 2],
  [0, 100, 0], [0, 45, 2],
];
for (const [x, y, t] of pts) {
  path2.coordinates.push(x, y);
  path2.pointTypes.push(t);
}
path2.contourInfo.push({ endPoint: 11, isClosed: true });
segs = findCubicSegments(path2);
assert.equal(segs.length, 4);
assert.deepEqual(segs[3], { i0: 10, i1: 11, i2: 0, i3: 1 });

// 6. Selection rules
assert.equal(selectedSegments(path, [1]).length, 1); // a handle
assert.equal(selectedSegments(path, [0, 3]).length, 1); // both on-curves
assert.equal(selectedSegments(path, [0]).length, 0); // one on-curve only
assert.equal(selectedSegments(path, [0, 3, 6, 9]).length, 4); // all on-curves

console.log("All tests passed");
