import { TAU, mod, clamp, hash, edge, stepped } from "./math.js";
import {
  footprint,
  gridCapacity,
  ringRadius,
  gridPage,
} from "./sizing.js";

export function ringOrbit(e) {
  const r = e.s.ringSize / 20;
  e.rotation = [e.s.tiltX * Math.PI / 180, 0, e.s.tiltZ * Math.PI / 180];
  for (let i = 0; i < e.n; i++) {
    const a = TAU * (i / e.n + e.phase);
    e.add(i, { x: Math.sin(a) * r, z: Math.cos(a) * r, ry: a, bend: 0.22 });
  }
}
export function coverRing(e, vertical = false) {
  const r = ringRadius(e, e.n, e.size, e.s.ringSize / 20, {
    tangent: true,
    vertical,
  });
  const progress = stepped(e.phase, e.n, 0.35);
  for (let i = 0; i < e.n; i++) {
    const a = TAU * (i / e.n - progress),
      axis = Math.sin(a) * r;
    e.add(i, {
      x: vertical ? 0 : axis,
      y: vertical ? axis : 0,
      z: (Math.cos(a) - 1) * r,
      rx: vertical ? -a : 0,
      ry: vertical ? 0 : a,
    });
  }
}
// The wall is a continuous tiled spherical surface. Recycle tiles only beyond
// its side silhouette, with stable image order across the duration boundary.
// A closed surface has no exposed left/right seam when the view pulls back.
function closedSphereWall(e, radius, width, height, gap) {
  const angleFor = (extent, r) => 2 * Math.asin(Math.min(1, extent / (2 * Math.max(0.001, r))));
  const rows = Math.max(1, Math.floor(Math.PI / angleFor(height + gap, radius)));
  const latitudeStep = Math.PI / rows;
  const zoom = e.s.zoom / 100;
  const aspect = e.fw / e.fh;
  const tangent = Math.tan((18 + e.s.perspective * 0.65) * Math.PI / 360);
  const cameraZ = 5 / tangent * Math.max(1, 1 / aspect) / zoom;
  const roll = (e.s.tiltZ ?? 0) * Math.PI / 180;
  const offsetX = e.s.x / 10 * Math.max(1, aspect) / zoom;
  const offsetY = -e.s.y / 10 * Math.max(1, 1 / aspect) / zoom;
  const eyeX = -offsetX * Math.cos(roll) - offsetY * Math.sin(roll);
  const eyeY = offsetX * Math.sin(roll) - offsetY * Math.cos(roll);
  // Travel in image slots, matching the flat/inward wall. A larger sphere
  // now rotates more slowly instead of sweeping its whole circumference.
  const travel = e.phase * e.n * (e.s.direction === 1 ? 1 : -1);
  const offset = Math.floor(travel), fraction = travel - offset;
  e.rotation = [0, 0, roll];
  // Bound the visible spherical cap by the camera's rectangle BEFORE
  // generating tiles. Its depth stays finite as curvature approaches zero.
  const centerDistance = Math.hypot(eyeX, eyeY, cameraZ + radius);
  const capCos = Math.min(1, radius / centerDistance);
  const axisZ = (cameraZ + radius) / centerDistance;
  const minimumNormalZ = capCos * axisZ -
    Math.sqrt(Math.max(0, 1 - capCos * capCos)) * Math.sqrt(Math.max(0, 1 - axisZ * axisZ));
  const depth = radius * (1 - minimumNormalZ);
  const margin = Math.hypot(width, height);
  const viewY = (cameraZ + depth) * tangent + margin;
  const viewX = viewY * aspect + margin;
  const cosRoll = Math.abs(Math.cos(roll)), sinRoll = Math.abs(Math.sin(roll));
  const boundX = cosRoll * viewX + sinRoll * viewY + Math.abs(eyeX);
  const boundY = sinRoll * viewX + cosRoll * viewY + Math.abs(eyeY);
  const latitudeLimit = Math.asin(Math.min(1, boundY / radius));
  const firstRow = Math.max(0, Math.floor((Math.PI / 2 - latitudeLimit) / latitudeStep) - 1);
  const lastRow = Math.min(rows - 1, Math.ceil((Math.PI / 2 + latitudeLimit) / latitudeStep) + 1);
  for (let row = firstRow; row <= lastRow; row++) {
    // Stable image identity does not require visiting all preceding rows.
    const firstSlot = row * (e.n + 1);
    const lat = -Math.PI / 2 + (row + 0.5) * latitudeStep;
    const narrowest = Math.min(Math.PI / 2, Math.abs(lat) + angleFor(height, radius) / 2);
    const rowRadius = radius * Math.cos(narrowest);
    const cols = Math.max(1, Math.floor(TAU / angleFor(width + gap, rowRadius)));
    const cosLat = Math.cos(lat), sinLat = Math.sin(lat);
    // Visit only the visible longitude range, especially near flat curvature
    // where the sphere's hidden circumference would contain thousands of tiles.
    const a = cosLat * eyeX, b = cosLat * (cameraZ + radius);
    const length = Math.hypot(a, b);
    const facing = (radius - sinLat * eyeY) / Math.max(0.001, length);
    if (facing >= 1) continue;
    const center = Math.atan2(a, b);
    const half = Math.acos(Math.max(-1, facing));
    const step = TAU / cols;
    const turn = fraction * step;
    const longitudeLimit = Math.asin(Math.min(1, boundX / Math.max(0.001, radius * cosLat)));
    const intervals = longitudeLimit >= Math.PI / 2
      ? [[center - half, center + half]]
      : [[-longitudeLimit, longitudeLimit], [Math.PI - longitudeLimit, Math.PI + longitudeLimit], [-Math.PI - longitudeLimit, -Math.PI + longitudeLimit]];
    for (const [lo, hi] of intervals) {
      const first = Math.ceil((Math.max(lo, center - half) - turn) / step);
      const last = Math.floor((Math.min(hi, center + half) - turn) / step);
      for (let column = first; column <= last; column++) {
      const lon = column * step + turn;
      const nx = Math.sin(lon) * cosLat, ny = sinLat, nz = Math.cos(lon) * cosLat;
      // Hide back-facing tiles instead of fading them into ghost columns.
      if (nx * eyeX + ny * eyeY + nz * (cameraZ + radius) <= radius) continue;
      const x = radius * nx, y = radius * ny, z = radius * (nz - 1);
      const screenX = x * Math.cos(roll) - y * Math.sin(roll) + offsetX;
      const screenY = x * Math.sin(roll) + y * Math.cos(roll) + offsetY;
      const halfViewY = (cameraZ - z) * tangent;
      if (Math.abs(screenX) > halfViewY * aspect + margin || Math.abs(screenY) > halfViewY + margin) continue;
      // Unwrapped slot identity keeps images continuous as tiles advance,
      // and moving exactly e.n slots makes the video loop seamless.
      e.add(firstSlot + column - offset, {
        x, y, z,
        ry: lon, rx: -lat, width, bend: width / radius,
      });
      }
    }
  }
}
export function curvedWall(e) {
  const curvature = (e.s.curvature ?? 65) / 100;
  const width = Math.max(0.08, 2.25 * e.s.cardSize / 21);
  const height = width / e.ratio;
  const gap = Math.min(width, height) * (e.s.gap / 100);
  if (curvature > 0) {
    const radius = curvature > 0.001 ? 10 / curvature : 100000;
    closedSphereWall(e, radius, width, height, gap);
  } else {
    inwardWall(e, curvature, width, height, gap);
  }
}
// An inward wall has no finite spherical rim: extend a smooth concave grid
// beyond the camera rectangle, including when zoomed out or tilted.
function inwardWall(e, curvature, width, height, gap, vertical = false) {
  const zoom=e.s.zoom/100, aspect=e.fw/e.fh;
  const tangent=Math.tan((18+e.s.perspective*0.65)*Math.PI/360);
  const cameraZ=5/tangent*Math.max(1,1/aspect)/zoom;
  const roll=(e.s.tiltZ??0)*Math.PI/180, cos=Math.cos(roll), sin=Math.sin(roll);
  const ox=e.s.x/10*Math.max(1,aspect)/zoom, oy=-e.s.y/10*Math.max(1,1/aspect)/zoom;
  const eyeX=-ox*cos-oy*sin, eyeY=ox*sin-oy*cos;
  const halfY=cameraZ*tangent, halfX=halfY*aspect;
  const margin=2*Math.hypot(width,height);
  const boundX=Math.abs(cos)*halfX+Math.abs(sin)*halfY+margin;
  const boundY=Math.abs(sin)*halfX+Math.abs(cos)*halfY+margin;
  const dx=width+gap, dy=height+gap;
  const travel=e.phase*e.n*(e.s.direction===1?1:-1);
  const offset=Math.floor(travel), fraction=travel-offset;
  const shiftX=vertical ? 0 : fraction, shiftY=vertical ? fraction : 0;
  const firstCol=Math.floor((eyeX-boundX)/dx-shiftX), lastCol=Math.ceil((eyeX+boundX)/dx-shiftX);
  const firstRow=Math.floor((eyeY-boundY)/dy-shiftY), lastRow=Math.ceil((eyeY+boundY)/dy-shiftY);
  // Bound depth away from the camera. Increasing concavity cannot clip the
  // rim through the near plane or collapse the wall's horizontal coverage.
  const depth=Math.abs(curvature)*cameraZ*0.3;
  const span=Math.max(10,Math.hypot(halfX,halfY));
  const spanSquared=span*span;
  e.rotation=[0,0,roll];
  for(let col=firstCol;col<=lastCol;col++) {
    const x=(col+shiftX)*dx;
    for(let row=firstRow;row<=lastRow;row++) {
      const y=(row+shiftY)*dy;
      const falloff=Math.exp(-(x*x+y*y)/spanSquared);
      const z=depth*(1-falloff);
      const slope=2*depth*falloff/spanSquared;
      const frameY=(cameraZ-z)*tangent;
      if(Math.abs(x*cos-y*sin+ox)>frameY*aspect+margin || Math.abs(x*sin+y*cos+oy)>frameY+margin) continue;
      const slot=vertical ? col*(e.n+1)+row-offset : row*(e.n+1)+col-offset;
      e.add(slot, {
        x,y,z,width,
        rx:Math.atan(slope*y),ry:-Math.atan(slope*x),
        bend:-width*slope,
      });
    }
  }
}
// Meridians share the north/south poles. Images move along these paths;
// the surface and its tilted axis do not spin independently.
export function sphereCascade(e) {
  const curvature = (e.s.curvature ?? 65) / 100;
  const radius = Math.abs(curvature) > 0.001 ? 10 / Math.abs(curvature) : 100000;
  const width = Math.max(0.08, 2.25 * e.s.cardSize / 21);
  const height = width / e.ratio;
  const gap = Math.min(width, height) * e.s.gap / 100;
  if (curvature <= 0) {
    inwardWall(e, curvature, width, height, gap, true);
    return;
  }
  const angleFor = (size) => 2 * Math.asin(Math.min(1, size / (2 * radius)));
  const rowStep = TAU / Math.max(2, Math.floor(TAU / angleFor(height + gap)));
  const colStep = TAU / Math.max(4, Math.floor(TAU / angleFor(width + gap)));
  const travel = e.phase * e.n * (e.s.direction === 1 ? 1 : -1);
  const offset = Math.floor(travel), fraction = travel - offset;
  const turn = fraction * rowStep;
  const roll = (e.s.tiltZ ?? 0) * Math.PI / 180;
  const cos = Math.cos(roll), sin = Math.sin(roll);
  e.rotation = [0, 0, roll];
  const aspect = e.fw / e.fh, zoom = e.s.zoom / 100;
  const tangent = Math.tan((18 + e.s.perspective * 0.65) * Math.PI / 360);
  const cameraZ = 5 / tangent * Math.max(1, 1 / aspect) / zoom;
  const ox = e.s.x / 10 * Math.max(1, aspect) / zoom;
  const oy = -e.s.y / 10 * Math.max(1, 1 / aspect) / zoom;
  const eyeX = -ox * cos - oy * sin, eyeY = ox * sin - oy * cos;
  const margin = Math.hypot(width, height);
  const distance = Math.hypot(eyeX, eyeY, cameraZ + radius);
  const capCos = Math.min(1, radius / distance), axisZ = (cameraZ + radius) / distance;
  const minZ = capCos * axisZ - Math.sqrt(Math.max(0, 1-capCos*capCos)) * Math.sqrt(Math.max(0, 1-axisZ*axisZ));
  const farDepth = curvature > 0 ? radius * (1-minZ) : 0;
  const viewY = (cameraZ + farDepth) * tangent + margin, viewX = viewY * aspect + margin;
  const boundX = Math.abs(cos)*viewX + Math.abs(sin)*viewY + Math.abs(eyeX);
  const boundY = Math.abs(sin)*viewX + Math.abs(cos)*viewY + Math.abs(eyeY);
  const latLimit = curvature > 0 ? Math.asin(Math.min(1, boundY/radius)) : Math.min(14/radius,1.4);
  const minRowRadius = radius * Math.cos(latLimit);
  const lonLimit = curvature > 0 ? Math.asin(Math.min(1,boundX/Math.max(.001,minRowRadius))) : Math.min(18/radius,Math.PI/2);
  const firstCol = Math.ceil(-lonLimit/colStep), lastCol = Math.floor(lonLimit/colStep);
  const sign = Math.sign(curvature);
  for (let col=firstCol; col<=lastCol; col++) {
    const lon = col*colStep;
    let lo=-latLimit, hi=latLimit;
    if (curvature > 0) {
      const a=eyeY, b=Math.sin(lon)*eyeX + Math.cos(lon)*(cameraZ+radius);
      const facing=radius/Math.max(.001,Math.hypot(a,b));
      if(facing>=1) continue;
      const center=Math.atan2(a,b), half=Math.acos(facing);
      lo=Math.max(lo,center-half); hi=Math.min(hi,center+half);
    }
    const firstRow=Math.ceil((lo-turn)/rowStep), lastRow=Math.floor((hi-turn)/rowStep);
    for(let row=firstRow;row<=lastRow;row++) {
      const lat=row*rowStep+turn;
      const nx=Math.sin(lon)*Math.cos(lat), ny=Math.sin(lat), nz=Math.cos(lon)*Math.cos(lat);
      if(curvature>0 && nx*eyeX+ny*eyeY+nz*(cameraZ+radius)<=radius) continue;
      const x=curvature===0 ? radius*lon : radius*nx;
      const y=curvature===0 ? radius*lat : radius*ny;
      const z=sign*radius*(nz-1);
      const frameY=(cameraZ-z)*tangent;
      if(frameY<=0 || Math.abs(x*cos-y*sin+ox)>frameY*aspect+margin || Math.abs(x*sin+y*cos+oy)>frameY+margin) continue;
      // Removing whole slot turns preserves each image's path and loop identity.
      e.add(col*(e.n+1)+row-offset, {x,y,z,rx:-sign*lat,ry:sign*lon,width,bend:sign*width/radius});
    }
  }
}
export function sphereWall(e, variant = "wall") {
  const vertical = variant !== "wall",
    w = e.width(variant === "cascade" ? 1.28 : 2.25);
  const { cols, rows, dx, dy } = gridCapacity(e, w, {
    overscan: 3,
    area: 1.15,
  });
  const cursor = e.phase * e.n,
    shift = mod(cursor),
    offset = Math.floor(cursor);
  const xr = Math.max(16, cols * dx * 1.25),
    yr = Math.max(20, rows * dy * 1.25);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const x = (col - (cols - 1) / 2 - (vertical ? 0 : shift)) * dx * 1.08;
      const y = (row - (rows - 1) / 2 + (vertical ? shift : 0)) * dy * 1.08;
      const ax = x / xr,
        ay = variant === "totem" ? 0 : y / yr;
      const index = vertical
        ? (row - offset) * 7 + col
        : row * 7 + col + offset;
      e.add(index, {
        x: xr * Math.sin(ax),
        y: variant === "totem" ? y : yr * Math.sin(ay),
        z: -(1 - Math.cos(ax)) * xr - (1 - Math.cos(ay)) * yr,
        ry: ax,
        rx: -ay,
        width: w,
        bend: 0.08,
      });
    }
}
export function orbitGlobe(e) {
  const radius = 2.7 * ((e.s.globeSize ?? 50) / 50);
  const width = Math.max(0.01, e.s.cardSize / 10);
  const height = width / e.ratio;
  // Automatic spacing has a floor so small cards do not pack too tightly.
  const gap = Math.max(0.8, Math.min(width, height) * 0.25);
  // A regular latitude/longitude grid preserves the diagonal row alignment.
  // Its pitch intentionally allows overlap; changing card size changes density,
  // never the radius. Bound extreme settings to avoid excessive mesh allocation.
  const rowPitch = height * 0.65 + gap;
  const columnPitch = width * 0.65 + gap;
  const rows = Math.max(3, Math.min(24, Math.round(Math.PI * radius / rowPitch)));
  const columns = Math.max(4, Math.min(48, Math.floor(600 / rows), Math.round(TAU * radius / columnPitch)));
  const tilt = -(e.s.rowTilt ?? 30) * Math.PI / 180;
  const cos = Math.cos(tilt), sin = Math.sin(tilt);
  const fade = e.s.fade / 100;
  // Rotate positions around a tilted axis; card rotations stay zero so every
  // image remains upright and parallel to the camera's image plane.
  e.rotation = [0, 0, 0];
  for (let row = 0; row < rows; row++) {
    const latitude = -Math.PI / 2 + (row + 0.5) * Math.PI / rows;
    const bandRadius = Math.cos(latitude) * radius;
    const y = Math.sin(latitude) * radius;
    for (let col = 0; col < columns; col++) {
      const angle = TAU * (col / columns + (row % 2) / (2 * columns) - e.phase);
      const x = Math.sin(angle) * bandRadius;
      const z = Math.cos(angle) * bandRadius;
      const rear = clamp((1 - z / radius) / 2);
      const depthFade = rear * rear * (3 - 2 * rear);
      e.add(row * columns + col, {
        x: x * cos - y * sin,
        y: x * sin + y * cos,
        z,
        width,
        shade: 1 - depthFade * fade * 0.7,
        opacity: 1 - depthFade * fade * 0.65,
      });
    }
  }
}
export function spiral(e) {
  const count = 24,
    turns = 3.75,
    w = e.width(3.3),
    f = footprint(e, w);
  const r = ringRadius(e, Math.ceil(count / turns), w, e.s.ringSize / 22, {
    tangent: true,
  });
  const height = Math.max(28, count * f.dy);
  for (let i = 0; i < count; i++) {
    const p = mod(i / count + e.phase),
      a = p * TAU * turns;
    e.add(i, {
      x: Math.sin(a) * r,
      y: (0.5 - p) * height,
      z: Math.cos(a) * r - 1,
      ry: a,
      width: w,
      bend: 0.6,
      opacity: edge(p, 0.045),
    });
  }
}
export function depthScroll(e) {
  const w = e.width(2.5),
    f = footprint(e, w),
    count = Math.min(72, Math.max(8, Math.floor(90 / f.diameter)));
  const cursor = e.phase * e.n;
  for (let i = 0; i < count; i++) {
    const logical = i - Math.floor(cursor),
      identity = mod(logical, e.n),
      p = (i + mod(cursor)) / count,
      a = hash(identity + 3) * TAU,
      r = (1.3 + hash(identity + 8) * 9) * Math.max(1, w / 2.5);
    e.add(logical, {
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      z: -58 + p * 64,
      width: w,
      opacity: edge(p, 0.08),
    });
  }
}
export function ribbon(e, vertical = false) {
  const w = e.width(vertical ? 3.4 : 3.2),
    f = footprint(e, w),
    pitch = (vertical ? f.dy : f.dx) * 1.15;
  const amount = Math.max(e.n, Math.ceil((vertical ? e.fh : e.fw) / pitch) + 4),
    cursor = e.phase * e.n;
  for (let j = 0; j < amount; j++) {
    const v = (j - (amount - 1) / 2 - mod(cursor)) * pitch,
      angle = clamp(v / 24, -0.9, 0.9);
    e.add(j + Math.floor(cursor), {
      x: vertical ? 0 : v,
      y: vertical ? -v : 0,
      z: -v * v * 0.025,
      rx: vertical ? angle : 0,
      ry: vertical ? 0 : -angle,
      width: w,
    });
  }
}
export function isoCascade(e, focus = false) {
  const progress = focus ? stepped(e.phase, e.n, 0.48) : e.phase,
    w = e.width(4.2),
    f = footprint(e, w, focus ? 1.32 : 1);
  const pitch = f.diameter;
  for (let i = 0; i < e.n; i++) {
    const d = mod(i / e.n + progress) * e.n - e.n / 2;
    e.add(i, {
      x: d * pitch,
      y: d * pitch * 0.4,
      z: -Math.abs(d) * 0.4,
      ry: -0.65,
      rx: 0.08,
      rz: -0.13,
      width: w,
      scale: focus ? 1 + 0.32 * Math.exp(-d * d) : 1,
      opacity: edge((d + e.n / 2) / e.n, 0.06),
    });
  }
}
export function isoOrbit(e) {
  const w = e.width(1.65),
    g = gridCapacity(e, w, { area: 0.7 }),
    count = Math.min(g.count, e.n);
  const cols = Math.min(g.cols, Math.ceil(Math.sqrt(count))),
    rows = Math.ceil(count / cols);
  e.rotation = [0.95, 0.15, Math.sin(e.t) * 0.26 - 0.3];
  const page = gridPage(e, count),
    offset = page.offset;
  for (let i = 0; i < count; i++)
    e.add(i + offset, {
      x: ((i % cols) - (cols - 1) / 2) * g.dx,
      y: (Math.floor(i / cols) - (rows - 1) / 2) * g.dy,
      z: 0.12 * Math.sin(e.t + i * 0.65),
      opacity: count < e.n ? edge(page.phase, 0.08) : 1,
      width: w,
    });
}
export function flipGrid(e) {
  const w = e.width(Math.min(4.25, 4.25 * e.ratio)),
    g = gridCapacity(e, w);
  for (let cell = 0; cell < g.count; cell++) {
    const q = e.phase * e.n + cell * 0.18,
      cycle = Math.floor(q),
      f = mod(q),
      turn = stepped(f, 1, 0.45) * TAU;
    e.add(cell + cycle + (turn > Math.PI / 2 ? 1 : 0), {
      x: ((cell % g.cols) - (g.cols - 1) / 2) * g.dx,
      y: ((g.rows - 1) / 2 - Math.floor(cell / g.cols)) * g.dy,
      width: w,
      ry: turn,
    });
  }
}
export function tickerTilt(e) {
  const w = e.width(2.9),
    g = gridCapacity(e, w, { overscan: 3, area: 1.3 }),
    cursor = e.phase * e.n;
  e.rotation = [(e.s.tilt * Math.PI) / 180, 0, 0];
  for (let row = 0; row < g.rows; row++)
    for (let col = 0; col < g.cols; col++) {
      const progress = cursor * (row % 2 ? 1 : -1);
      e.add(row * 7 + col + Math.floor(progress), {
        x: (col - (g.cols - 1) / 2 - mod(progress)) * g.dx,
        y: (row - (g.rows - 1) / 2) * g.dy,
        width: w,
      });
    }
}
