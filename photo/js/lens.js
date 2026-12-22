/**
 * Lens: a camera laid on its back, lens up. The pointer's distance from the
 * lens's axis sets the aperture: over the glass the seven blades open to f/1.4
 * and the barrel reaches out, away from it they stop down to f/16. The opening
 * is the one bright edge, and its radius is the real one, in proportion to
 * 1 / f-number. The slider is the reach, in world units.
 *
 * The pattern: a continuous field with one variable. Springs, a falloff by
 * distance, and a hit test on the plane of the lens's rim at rest.
 */
const {
  Cam, circ, clamp, facing, fit, lerp, mk, open, pointer, poly, prism, proj, put, register, ringAt,
  rings, seg, solid, spring, stepS, unproj, disposer,
} = HL;

const BODY = 24, GRIP = 37, MOUNT = 29, RING0 = 41, RING1 = 57, FRONT = 62; // heights, from the ground up
const R_RIM = 30, R_GLASS = 25, WIDE = 21.5, BLADES = 7;
const STOPS = ["1.4", "2", "2.8", "4", "5.6", "8", "11", "16"], LAST = STOPS.length - 1, REST = 3; // f/4
const OUT = [3, 19], OUT_REST = 9; // how far the front barrel reaches out, stopped down and wide open

/** The opening's radius at a stop: each stop closes it by √2, as on a real lens. */
const radius = (stop) => WIDE * Math.pow(2, -stop / 2);

/** The opening's corners at a stop; the blades turn as they close. */
function corners(stop) {
  const r = radius(stop), turn = 0.35 + stop * 0.11;
  return Array.from({ length: BLADES }, (_, i) => {
    const a = turn + (i / BLADES) * Math.PI * 2;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
}

/** Where a blade's edge, run on past its corner, meets the glass's rim. */
function blade(p, q) {
  const d = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / d, (q[1] - p[1]) / d];
  const b = q[0] * u[0] + q[1] * u[1], k = Math.sqrt(b * b + R_GLASS * R_GLASS - q[0] * q[0] - q[1] * q[1]) - b;
  return [q[0] + u[0] * k, q[1] + u[1] * k];
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.62);
  fit(C, [[-72, -44, 0], [66, 44, 0], [66, -44, 0], [-72, 44, 0], [-20, 58, 0], [-R_RIM, -R_RIM, FRONT + OUT[1]]], 200, 166);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);
  const box = (x0, y0, x1, y1, r, b, z0, z1) => { const [o, i] = rings(x0, y0, x1, y1, r, b); put(solid(g), prism(P, front, o, i, z0, z1)); };
  const drum = (R, z0, z1, b = 1.3) => put(solid(g), prism(P, front, circ(R, 72), circ(R - b, 72), z0, z1));
  let reach = value;

  // Back to front: the body, then the lens from its mount up, then what stands nearer than the lens.
  box(-72, -44, 66, 44, 13, 2, 0, BODY);
  drum(37, BODY, MOUNT);
  drum(33, MOUNT, RING0);
  drum(35.5, RING0, RING1);
  // the focus ring's grip: ribs on the side that faces the viewer
  const ribs = circ(35.5, 60).filter((q, i) => i % 2 === 0 && front(q)).map((q) => seg(P(q.u, q.v, RING0 + 2.5), P(q.u, q.v, RING1 - 2.5))).join("");
  mk("path", { d: ribs, class: "nf lo" }, g);
  drum(33, RING1, FRONT);

  // the front barrel, which reaches out, and the iris in its mouth
  const rim = circ(R_RIM, 72), lip = circ(R_RIM - 1.6, 72), glass = circ(R_GLASS, 72);
  const tube = solid(g), well = mk("path", {}, g), blades = mk("path", { class: "nf lo" }, g), hole = mk("path", { class: "hi" }, g);

  box(-18, 44, 24, 57, 5, 1.6, 2, 21);        // the finder's hump, on the camera's top plate
  box(40, -44, 66, 44, 12, 2, BODY - 2, GRIP); // the grip
  box(44, 44, 58, 48.5, 2.2, 1, 11, 27);       // the shutter button

  const stop = spring(REST, { eps: 0.004 }), out = spring(OUT_REST, { eps: 0.02 });
  let drawn = NaN;
  function draw() {
    const key = stop.x * 1000 + out.x;
    if (key === drawn) return;
    drawn = key;
    const z = FRONT + out.x, at = (p) => P(p[0], p[1], z), c = corners(clamp(stop.x, 0, LAST));
    put(tube, prism(P, front, rim, lip, FRONT, z));
    well.setAttribute("d", poly(ringAt(P, glass, z)));
    blades.setAttribute("d", c.map((q, i) => open([at(q), at(blade(c[(i + BLADES - 1) % BLADES], q))])).join(""));
    hole.setAttribute("d", poly(c.map(at)));
  }

  const B = register(stage, (dt) => {
    const a = stepS(stop, dt), b = stepS(out, dt);
    draw();
    return a || b;
  });
  bag.add(B.unregister);

  // Distance is measured on the rim's plane at rest, which never moves.
  function aim(p) {
    const near = p ? clamp(1 - (Math.hypot(...unproj(C, p[0], p[1], FRONT + OUT_REST)) - 8) / reach, 0, 1) : null;
    stop.t = p ? (1 - near) * LAST : REST;
    out.t = p ? lerp(OUT[0], OUT[1], near) : OUT_REST;
    read.textContent = p ? `f/${STOPS[Math.round(stop.t)]}` : "rest";
    B.wake();
  }

  let last = null;
  bag.add(pointer(stage, { move: (p) => { last = p; aim(p); }, leave: () => { last = null; aim(null); } }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { reach = v; if (last) aim(last); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "lens",
  means: "A camera on its back: the lens opens as the pointer nears its axis, and stops down as it leaves.",
  rules: [1, 3, 5, 9],
  range: [40, 80, 140],
  tour: [[330, 210], [250, 150], [195, 96], null],
  mount,
});
