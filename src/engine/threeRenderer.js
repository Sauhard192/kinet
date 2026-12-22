import { shadowStyle, shadowSpreadFilter } from "./shadow.js";
import { cardAspect, cropScale, imageSize } from "./crop.js";
import * as THREE from "three";
import { cardTexture, focusCards, render as render2d, renderOverlay } from "./renderer.js";
import { layout3d } from "./layout3d.js";

const transitionOffset = new THREE.Vector3();
const inverseComposition = new THREE.Quaternion();

// One shared WebGL context serves the stage, exports and every visible thumbnail.
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearColor(0x000000, 0);
const shadowCanvas = document.createElement("canvas");
const shadowContext = shadowCanvas.getContext("2d");
const scene = new THREE.Scene(),
  group = new THREE.Group();
scene.add(group);
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 150);
const geometry = new THREE.PlaneGeometry(1, 1);
const curvedGeometries = new Map();
// Finely divided card for crumpled and accordion-folded paper (the shader
// moves its vertices). 120 columns, so 2–12 fold panels meet on vertex lines.
const crumpleGeometry = new THREE.PlaneGeometry(1, 1, 120, 120);
// Lens Sweep: divided so the lens can bend the card's surface.
const lensGeometry = new THREE.PlaneGeometry(1, 1, 64, 64);
const cylinderCardGeometries = new Map();
const cylinderBlocker = new THREE.Mesh(
  new THREE.CylinderGeometry(1, 1, 1, 256, 1, true),
  new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, side: THREE.DoubleSide }),
);
cylinderBlocker.rotation.z = Math.PI / 2;
cylinderBlocker.renderOrder = -1000;
cylinderBlocker.visible = false;
group.add(cylinderBlocker);
// Lens Sweep's glass. One transparent sheet over the whole wall (gaps
// included) carries only light and shade, in lens radii. The lens is a dome of
// glass under a large soft studio light at the upper left:
// - reflections come from the dome's own curve, so the light bends with it and
//   slides across the glass as the lens moves under it;
// - the glass darkens, and reflects more of the room, toward its edge;
// - the wall gets a soft shadow with the light the lens gathers inside it.
const lensGlass = new THREE.Mesh(
  new THREE.PlaneGeometry(4, 4),
  new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    // Where the lens is, in frame half-heights.
    uniforms: { place: { value: new THREE.Vector2() } },
    vertexShader: `varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `varying vec2 vAt;
uniform vec2 place;
// A rectangular studio light seen in direction dir, square to the viewer so
// its reflection wraps round the dome. Brightest on its outer side.
float softbox(vec3 dir, vec3 light, vec2 size, float blur) {
  float facing = dot(dir, light);
  if (facing <= 0.0) return 0.0;
  vec3 side = normalize(cross(light, vec3(0.0, 0.0, 1.0)));
  vec3 up = cross(side, light);
  if (up.z > 0.0) up = -up;
  vec2 at = vec2(dot(dir, side), dot(dir, up)) / facing;
  vec2 edge = smoothstep(size + blur, size - blur, abs(at));
  return edge.x * edge.y * mix(0.12, 1.0, smoothstep(-size.y, size.y, at.y));
}
void main() {
  float r = length(vAt);
  float soft = fwidth(r);
  float inside = 1.0 - smoothstep(1.0 - soft, 1.0 + soft, r);
  // How far a point faces away from the light, -1 to 1.
  float away = dot(vAt / max(r, 0.001), normalize(vec2(0.6, -0.8)));

  // On the wall: the shadow, a touch of contact, and gathered light in it.
  float drop = 0.4 * (1.0 - smoothstep(0.78, 1.42, length(vAt - vec2(0.08, -0.13))));
  float contact = 0.2 * (1.0 - smoothstep(1.0, 1.07, r));
  float wallShade = 1.0 - (1.0 - drop) * (1.0 - contact);
  vec2 focus = mat2(0.8, 0.6, -0.6, 0.8) * (vAt - vec2(0.68, -0.9));
  float caustic = exp(-dot(focus * vec2(1.6, 4.5), focus * vec2(1.6, 4.5)));
  wallShade *= 1.0 - 0.75 * caustic;

  // The dome's surface and what it mirrors back to the viewer.
  vec2 p = vAt * 0.93;
  float z = sqrt(max(0.0, 1.0 - dot(p, p)));
  vec3 n = vec3(p, z);
  vec3 mirrored = vec3(2.0 * z * n.xy, 2.0 * z * z - 1.0);
  vec3 lamp = normalize(vec3(-0.62 - 0.22 * place.x, 0.72 - 0.22 * place.y, 0.24));
  float fresnel = 0.05 + 0.95 * pow(1.0 - z, 3.0);
  float key = softbox(mirrored, lamp, vec2(0.62, 0.3), 0.035);
  float bloom = pow(max(dot(mirrored, lamp), 0.0), 7.0);
  // The far side of the glass mirrors the same light upside down, fainter.
  vec3 back = vec3(-2.0 * z * n.xy * 0.82, 2.0 * z * z - 1.0);
  float ghost = softbox(normalize(back), lamp, vec2(0.34, 0.13), 0.08);
  // The room: lighter above, dark below; only shows near the edge.
  float room = fresnel * smoothstep(-0.1, 0.9, -away) * smoothstep(1.0, 0.9, r);
  float curve = smoothstep(0.5, 1.0, r);
  float glass = curve * curve * (0.4 - 0.16 * away);
  float gathered = smoothstep(0.6, 0.93, r) * (1.0 - smoothstep(0.93, 1.0, r)) * pow(max(away, 0.0), 2.0);

  vec3 light = vec3(1.0) * (0.6 * key + 0.1 * bloom)
    + vec3(0.86, 0.93, 1.0) * (0.34 * room + 0.16 * ghost)
    + vec3(1.0, 0.97, 0.9) * 0.42 * gathered;
  light = min(light, vec3(0.92)) * inside + vec3(1.0, 0.96, 0.88) * 0.2 * caustic * (1.0 - inside);
  float shade = mix(wallShade, glass, inside);
  float glow = max(light.r, max(light.g, light.b));
  float alpha = 1.0 - (1.0 - shade) * (1.0 - glow);
  gl_FragColor = vec4(light / max(alpha, 0.0001), alpha);
}`,
  }),
);
lensGlass.renderOrder = 1000;
lensGlass.visible = false;
group.add(lensGlass);
function cylinderCardGeometry(width, height, radius) {
  const bend = height / radius;
  const aspect = width / height;
  const key = `${bend.toFixed(6)}:${aspect.toFixed(6)}`;
  if (!cylinderCardGeometries.has(key)) {
    const g = new THREE.PlaneGeometry(1, 1, 1, 24);
    const positions = g.attributes.position;
    for (let i=0; i<positions.count; i++) {
      const y = positions.getY(i);
      positions.setXYZ(i, positions.getX(i), Math.sin(y*bend)/bend, (Math.cos(y*bend)-1)/(bend*aspect));
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    cylinderCardGeometries.set(key,g);
  }
  return cylinderCardGeometries.get(key);
}
function geometryFor(bend) {
  const key = Math.round(bend * 64);
  if (!key) return geometry;
  if (!curvedGeometries.has(key)) {
    const g = new THREE.PlaneGeometry(1, 1, 20, 1),
      p = g.attributes.position,
      b = key / 64;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setXYZ(i, Math.sin(x * b) / b, p.getY(i), (Math.cos(x * b) - 1) / b);
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    curvedGeometries.set(key, g);
  }
  return curvedGeometries.get(key);
}
const meshes = [],
  textures = new Map(),
  raycaster = new THREE.Raycaster();
const anisotropy = renderer.capabilities.getMaxAnisotropy();
let bufferWidth = 0,
  bufferHeight = 0;
function textureFor(image) {
  if (!textures.has(image)) {
    const texture = new THREE.CanvasTexture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    texture.userData.version = image.version;
    textures.set(image, texture);
    if (textures.size > 96) {
      const [old, tex] = textures.entries().next().value;
      tex.dispose();
      textures.delete(old);
    }
  }
  const texture = textures.get(image);
  // A GIF's canvas shows a new frame: upload it again.
  if (texture.userData.version !== image.version) {
    texture.userData.version = image.version;
    texture.needsUpdate = true;
  }
  return texture;
}
// Crumpled paper creases, shared by the vertex shader (shape) and the
// fragment shader (lighting): 15 seeded straight fold lines of decreasing
// size, each a sharp triangle wave. Returns the height (x) and its slope
// (yz). The slope is constant between folds and flips across each fold, so
// lighting it per pixel gives flat facets with crisp fold lines and no noise.
const creaseGlsl = `
vec3 paperCreases(vec2 p, float seed) {
  float h = 0.0;
  vec2 slope = vec2(0.0);
  for (int k = 0; k < 15; k++) {
    float fk = float(k) + seed * 17.31;
    float angle = fract(sin(fk * 12.9898) * 43758.5453) * 6.2831;
    float offset = fract(sin(fk * 78.233) * 12543.17);
    float freq = 1.6 + float(k) * 0.45;
    vec2 dir = vec2(cos(angle), sin(angle));
    float w = fract(dot(p, dir) * freq + offset) - 0.5;
    h += (abs(w) - 0.25) / freq;
    slope += sign(w) * dir;
  }
  return vec3(h, slope);
}
// How far a point of the crumpled sheet is bent (radians on each axis).
vec2 paperBend(vec2 s) {
  // Sides curl more than top and bottom, so the sheet stays tall.
  return vec2(s.x * 1.9 + s.x * s.x * s.x * 9.0, s.y * 1.3 + s.y * s.y * s.y * 3.0);
}`;
function makeCard() {
  const material = new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide,
    alphaTest: 0.001,
    transparent: true,
  });
  const uniforms = {
    cylinderClip: { value: new THREE.Vector4() },
    cylinderArc: { value: 0 },
    radius: { value: 0.03 },
    aspect: { value: 0.86 },
    cropScale: { value: new THREE.Vector2(1, 1) },
    // Paper Carousel: 0 = flat card, 1 = a crumpled ball; seed varies the folds.
    crumple: { value: 0 },
    crumpleSeed: { value: 0 },
    // Accordion Fold: 0 = flat, 1 = folded shut; folds = number of panels.
    fold: { value: 0 },
    folds: { value: 6 },
    // The part of the image this card shows (x, y, width, height from the
    // bottom left); a negative size mirrors it.
    region: { value: new THREE.Vector4(0, 0, 1, 1) },
    // Show only the card's front (1) or back (-1); 0 shows both.
    facing: { value: 0 },
    // Page Turn: [side of the spine, the turning page's edge, its shadow, 0].
    lit: { value: new THREE.Vector4() },
    // Page Turn: a page in motion [progress, spine lag, corner lead, on].
    page: { value: new THREE.Vector4() },
    // Slot Reels: vertical motion blur, as a share of the image's height.
    blurY: { value: 0 },
    // Lens Sweep: the lens from this card's centre [x, y, radius, zoom].
    lens: { value: new THREE.Vector4() },
    meshSize: { value: new THREE.Vector2(1, 1) },
    // The paper's back colour (Paper Carousels).
    paperBack: { value: new THREE.Color("#f2eee6") },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    // Crumpled paper: fold the card along seeded creases and bulge it into a
    // soft pillow whose edges curl back; pass the flat card position on so
    // the fragment shader can light the folds.
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float crumple; uniform float crumpleSeed; uniform float aspect; uniform float fold; uniform float folds; varying vec2 vPaper;
uniform vec4 region; uniform vec4 lens; uniform vec2 meshSize; uniform vec4 page; varying vec2 vRaw; varying vec2 vLens; varying float vPage;
float pageEase(float t) { t=clamp(t,0.0,1.0); return t<0.5 ? 4.0*t*t*t : 1.0-pow(2.0-2.0*t,3.0)/2.0; }${creaseGlsl}`,
      )
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
   vRaw = uv;
#ifdef USE_MAP
   vMapUv = region.xy + vMapUv * region.zw;
#endif`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
   // Card space in card widths (y scaled by the card's aspect).
   vPaper = vec2(position.x, position.y / aspect);
   if (crumple > 0.0) {
     vec2 p = vPaper;
     float h = paperCreases(p, crumpleSeed).x;
     // A soft, slightly uneven outline: the sheet shrinks and its corners
     // round off as the edges curl in.
     float a = atan(p.y, p.x);
     float rag = sin(a * 5.0 + crumpleSeed * 2.3) * 0.5 + sin(a * 9.0 - crumpleSeed * 1.7) * 0.3;
     vec2 shrunk = p * (0.88 + 0.06 * rag * smoothstep(0.2, 0.55, length(p)));
     // Bend angle: gentle in the middle, tightening toward the edges so they
     // curl up toward the screen and just over the front.
     vec2 l = paperBend(shrunk);
     vec3 d = vec3(sin(l.x) * cos(l.y), sin(l.y), cos(l.x) * cos(l.y));
     // Sides wrap on a tight curve, top and bottom on a looser one.
     float R = 0.4, Ry = 0.62;
     // Folds appear early in the crumple, then the sheet cups inward: its
     // edges curl toward the viewer.
     float fold = sqrt(crumple);
     d = vec3(-d.x, -d.y, d.z);
     vec3 pillow = vec3(R * sin(l.x), Ry * sin(l.y), R * (1.0 - cos(l.x)) + Ry * (1.0 - cos(l.y)));
     transformed = mix(vec3(p, 0.0), pillow, crumple);
     transformed += mix(vec3(0.0, 0.0, 1.0), d, crumple) * 0.08 * h * fold;
     transformed.y *= aspect;
   }
   // Accordion fold: vertical panels tilt alternately in and out, so the
   // card closes into a zigzag like a folded paper map.
   if (fold > 0.0) {
     float th = fold * 1.45;
     float u = (position.x + 0.5) * folds;
     float idx = floor(min(u, folds - 0.001));
     float f = u - idx;
     float tri = mod(idx, 2.0) < 0.5 ? f : 1.0 - f;
     transformed.x = position.x * cos(th);
     transformed.z += (tri - 0.5) * sin(th) / folds;
   }
   // Turning page: an arc from the spine whose free edge leads, so it lifts,
   // curls over and lays down smoothly, never dipping below the book.
   vPage = 0.0;
   if (page.w > 0.0) {
     float t = page.x * (1.0 + page.z) - page.z * (position.y + 0.5);
     float root = 3.14159265 * pageEase((t - page.y) / (1.0 - page.y));
     float bend = 3.14159265 * pageEase(t / (1.0 - page.y)) - root;
     float s = position.x + 0.5;
     vPage = root + bend * s;
     vec2 at = abs(bend) < 0.001 ? s * vec2(cos(root), sin(root))
       : vec2(sin(vPage) - sin(root), cos(root) - cos(vPage)) / bend;
     transformed.x = at.x - 0.5;
     transformed.z += at.y;
   }
   vLens = vec2(0.0);
   // Lens: even magnification in the middle, squeezed toward the edge, which
   // stays put so the wall runs on unbroken outside the glass. A point shown
   // at R (in radii) comes from R / zoom + (1 - 1 / zoom) * R^3 on the wall;
   // this solves that for R.
   if (lens.z > 0.0) {
     vec2 q = transformed.xy * meshSize - lens.xy;
     float from = length(q) / lens.z;
     if (from > 0.0001 && from < 1.0) {
       float a = 1.0 / lens.w;
       float R = from * lens.w / (1.0 + (lens.w - 1.0) * from);
       for (int k = 0; k < 6; k++) R -= (a * R + (1.0 - a) * R * R * R - from) / (a + 3.0 * (1.0 - a) * R * R);
       q *= R / from;
     }
     transformed.xy = (q + lens.xy) / meshSize;
     vLens = q / lens.z;
   }`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
uniform float radius; uniform float aspect; uniform vec2 cropScale; uniform vec4 cylinderClip; uniform float cylinderArc; uniform float crumple; uniform float crumpleSeed; uniform float fold; uniform float folds; uniform vec3 paperBack; uniform float facing; uniform vec4 lit; uniform float blurY; uniform vec4 page; uniform vec4 lens; varying vec2 vRaw; varying vec2 vLens; varying float vPage; varying vec2 vPaper;${creaseGlsl}`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `${THREE.ShaderChunk.map_fragment.replace("vMapUv", "((vMapUv - 0.5) * cropScale + 0.5)").replace("#ifdef DECODE_VIDEO_TEXTURE", `if(blurY>0.0) {
     // Samples start at a different height in each pixel, so the blur is a
     // smooth streak instead of a stack of ghost copies.
     float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
     vec4 sum=vec4(0.0);
     for(int k=0;k<16;k++) {
       float at=clamp(vMapUv.y+((float(k)+jitter)/16.0-0.5)*blurY,0.0,1.0);
       sum+=texture2D(map,(vec2(vMapUv.x,at)-0.5)*cropScale+0.5,1.0);
     }
     sampledDiffuseColor=sum/16.0;
   }
   #ifdef DECODE_VIDEO_TEXTURE`)}
   if(lens.z>0.0) {
     // Glass splits colours a little where it bends light most.
     float split=0.012*smoothstep(0.55,0.95,length(vLens))*(1.0-step(1.0,length(vLens)));
     if(split>0.0) {
       vec2 off=normalize(vLens)*split;
       diffuseColor.r*=texture2D(map,(clamp(vMapUv+off,0.0,1.0)-0.5)*cropScale+0.5).r/max(sampledDiffuseColor.r,0.001);
       diffuseColor.b*=texture2D(map,(clamp(vMapUv-off,0.0,1.0)-0.5)*cropScale+0.5).b/max(sampledDiffuseColor.b,0.001);
     }
   }
   if(facing!=0.0 && (gl_FrontFacing?1.0:-1.0)!=facing) discard;
   if(lit.x!=0.0) {
     float away=lit.x>0.0?vRaw.x:1.0-vRaw.x;
     float light=1.0-0.38*exp(-away*13.0);
     light*=1.0-lit.z*(1.0-smoothstep(lit.y-0.05,lit.y+0.4,away));
     if(page.w>0.0) {
       // Lit from the upper left; both sides of the sheet.
       float facingLight=(cos(vPage)+0.35*sin(vPage))*(gl_FrontFacing?1.0:-1.0);
       light*=0.42+0.58*clamp(facingLight,0.0,1.0);
     }
     diffuseColor.rgb*=light;
   }
   if(cylinderArc!=0.0) {
     float angle=cylinderClip.x+(vMapUv.y-0.5)*cylinderArc;
     if(cylinderClip.y*sin(angle)+cylinderClip.z*cos(angle)<=cylinderClip.w) discard;
   }
   vec2 dimensions=vec2(aspect,1.0);
   float r=radius*min(aspect,1.0);
   vec2 q=abs((vMapUv-.5)*dimensions)-(dimensions*.5-r);
   float d=length(max(q,0.0))+min(max(q.x,q.y),0.0)-r;
   // Fade the rounded edge over one pixel instead of discarding it. A hard
   // discard also threw away the partly covered pixels along the card's
   // straight sides (their centres fall just outside), which left every edge
   // jagged. The fade sits half a pixel out so straight sides stay to the
   // hardware anti-aliasing and only the corners are shaped here.
   float coverage=clamp(1.0-d/max(fwidth(d),1e-5),0.0,1.0);
   if(coverage<=0.0) discard;
   diffuseColor.a*=coverage;
   // Crumpled paper: light each facet from the upper left, so the folds read.
   if(crumple>0.0) {
     // The back of the paper (seen where the edges curl over): off-white
     // unless the project picks a colour.
     if(!gl_FrontFacing) diffuseColor.rgb=paperBack;
     vec2 l=paperBend(vPaper*0.86);
     // Normal of the inward-cupped sheet (facing the viewer).
     vec3 d=vec3(-sin(l.x)*cos(l.y),-sin(l.y),cos(l.x)*cos(l.y));
     vec2 slope=paperCreases(vPaper,crumpleSeed).yz;
     vec3 n=normalize(mix(vec3(0.0,0.0,1.0),d,crumple)-sqrt(crumple)*0.22*vec3(slope,0.0));
     float light=dot(n,normalize(vec3(-0.4,0.55,1.0)));
     float shade=0.5+0.6*light+0.25*pow(max(0.0,light),8.0);
     diffuseColor.rgb*=mix(1.0,shade,crumple);
   }
   // Accordion fold: each panel faces a little left or right; light them
   // from the upper left so alternate panels catch light and shadow.
   if(fold>0.0) {
     float th=fold*1.45;
     float idx=floor(min((vPaper.x+0.5)*folds,folds-0.001));
     float side=mod(idx,2.0)<0.5?-1.0:1.0;
     vec3 n=vec3(side*sin(th),0.0,cos(th));
     float light=dot(n,normalize(vec3(-0.5,0.3,1.0)));
     diffuseColor.rgb*=mix(1.0,0.45+0.65*light,sqrt(fold));
   }
  `,
    );
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.uniforms = uniforms;
  // Shaders bend cards beyond their flat bounds.
  mesh.frustumCulled = false;
  group.add(mesh);
  meshes.push(mesh);
  return mesh;
}
function configure(width, height, project, time, options = {}) {
  const layout = layout3d(project, time, {
      aspectFor: (i) =>
        cardAspect(project, cardTexture(project, i, options.mono)),
    }),
    { cards, size, ratio, settings: s, kind } = layout;
  focusCards(cards, options.focusSlot);
  if (width > bufferWidth || height > bufferHeight) {
    bufferWidth = Math.max(bufferWidth, width);
    bufferHeight = Math.max(bufferHeight, height);
    renderer.setSize(bufferWidth, bufferHeight, false);
  }
  renderer.setViewport(0, 0, width, height);
  camera.aspect = width / height;
  camera.fov = 18 + s.perspective * 0.65;
  camera.position.set(
    0,
    0,
    (5 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) *
      Math.max(1, height / width),
  );
  // Deep layouts place cards far beyond the usual 150-unit range.
  camera.far = ["Curved Parallax", "Depth Scroll"].includes(project.template) ? 1000 : 150;
  camera.updateProjectionMatrix();
  group.position.set(
    (s.x / 10) * Math.max(1, width / height),
    (-s.y / 10) * Math.max(1, height / width),
    0,
  );
  group.scale.setScalar(s.zoom / 100);
  group.rotation.set(...layout.rotation, "ZXY");
  inverseComposition.copy(group.quaternion).invert();
  cylinderBlocker.visible = layout.occluder?.type === "cylinder";
  if (cylinderBlocker.visible) {
    const { radius, length, z } = layout.occluder;
    cylinderBlocker.scale.set(radius, length, radius);
    cylinderBlocker.position.set(0, 0, z);
  }
  const lens = layout.lens;
  lensGlass.visible = !!lens;
  if (lens) {
    lensGlass.position.set(lens.x, lens.y, 0);
    lensGlass.scale.setScalar(lens.radius);
    lensGlass.material.uniforms.place.value.set(lens.x / 5, lens.y / 5);
  }
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i],
      mesh = meshes[i] || makeCard();
    mesh.visible = c.opacity >= 0.001 && c.scale >= 0.001;
    // Opaque cards draw in the opaque pass, where the depth test alone
    // decides which card shows where they overlap. In the transparent pass
    // they were drawn in an order sorted by card centre, which flips as two
    // overlapping cards pass each other and made the overlap blink. Their
    // rounded corners keep a smooth edge through alpha-to-coverage (the
    // GPU's multisampling) instead of blending. Only faded cards blend.
    const faded = c.opacity < 0.999;
    if (mesh.material.transparent !== faded) {
      mesh.material.transparent = faded;
      mesh.material.alphaToCoverage = !faded;
      mesh.material.needsUpdate = true;
    }
    mesh.material.opacity = c.opacity;
    mesh.material.depthWrite = !faded;
    mesh.userData.slot = c.i;
    mesh.position.set(c.x, c.y, c.z);
    if (c.transitionX || c.transitionY) {
      transitionOffset.set(c.transitionX || 0, c.transitionY || 0, 0).applyQuaternion(inverseComposition);
      mesh.position.add(transitionOffset);
    }
    mesh.rotation.set(c.rx, c.ry, c.rz, "YXZ");
    const image = cardTexture(project, c.i, options.mono, time),
      effectiveRatio =
        c.surface && c.height ? c.width / c.height : cardAspect(project, image),
      // The whole image's shape, when this card shows only a part of it.
      imageRatio = c.region ? effectiveRatio * Math.abs(c.region[3] / c.region[2]) : effectiveRatio,
      dimensions = imageSize(image);
    mesh.geometry = c.crumple > 0.001 || c.fold > 0.001
      ? crumpleGeometry
      : lens || c.page
      ? lensGeometry
      : c.cylinderRadius
      ? cylinderCardGeometry(c.width, c.width / effectiveRatio, c.cylinderRadius)
      : geometryFor(c.bend);
    mesh.userData.uniforms.crumple.value = c.crumple > 0.001 ? c.crumple : 0;
    mesh.userData.uniforms.crumpleSeed.value = c.seed ?? c.i;
    mesh.userData.uniforms.fold.value = c.fold > 0.001 ? c.fold : 0;
    mesh.userData.uniforms.folds.value = c.folds ?? 6;
    if (c.crumple > 0.001) mesh.userData.uniforms.paperBack.value.set(/^#[0-9a-f]{6}$/i.test(project.paperBack || "") ? project.paperBack : "#f2eee6");
    if (c.region) mesh.userData.uniforms.region.value.set(...c.region);
    else mesh.userData.uniforms.region.value.set(0, 0, 1, 1);
    mesh.userData.uniforms.facing.value = c.facing ?? 0;
    if (c.lit) mesh.userData.uniforms.lit.value.set(...c.lit);
    else mesh.userData.uniforms.lit.value.set(0, 0, 0, 1);
    if (c.page) mesh.userData.uniforms.page.value.set(...c.page);
    else mesh.userData.uniforms.page.value.set(0, 0, 0, 0);
    // A turning page is not where its flat card is: clicks pass through it.
    mesh.userData.pick = !c.page;
    mesh.userData.uniforms.blurY.value = c.blurY > 0.004 ? c.blurY : 0;
    if (lens) mesh.userData.uniforms.lens.value.set(lens.x - c.x, lens.y - c.y, lens.radius, lens.zoom);
    else mesh.userData.uniforms.lens.value.set(0, 0, 0, 1);
    mesh.userData.uniforms.meshSize.value.set(c.width * c.scale, (c.width * c.scale) / effectiveRatio);
    const clip = c.cylinderClip;
    mesh.userData.uniforms.cylinderClip.value.set(clip?.angle ?? 0, clip?.eyeY ?? 0, clip?.eyeZ ?? 0, clip?.radius ?? 0);
    mesh.userData.uniforms.cylinderArc.value = clip ? c.width / effectiveRatio / clip.radius : 0;
    mesh.scale.set(
      c.width * c.scale,
      (c.width * c.scale) / effectiveRatio,
      c.width * c.scale,
    );
    mesh.userData.uniforms.cropScale.value.set(
      ...cropScale(dimensions.width, dimensions.height, imageRatio),
    );
    const tex = textureFor(image);
    if (mesh.material.map !== tex) {
      const hadMap = !!mesh.material.map;
      mesh.material.map = tex;
      if (!hadMap) mesh.material.needsUpdate = true;
    }
    // Darken distant cards without making overlapping faces transparent.
    mesh.material.color.setScalar(
      c.shade * (["Globe Gallery", "Curved Parallax", "Depth Scroll"].includes(project.template) ? 1 : Math.max(0.25, 1 - (Math.max(0, -c.z) * s.fade) / 1200)),
    );
    mesh.userData.uniforms.radius.value = Math.min(0.5, s.radius / 100);
    mesh.userData.uniforms.aspect.value = imageRatio;
  }
  for (let i = cards.length; i < meshes.length; i++) meshes[i].visible = false;
  // Slider edits can create new cylinder bends. Retain active geometry, bound old entries.
  if (cylinderCardGeometries.size > 128) {
    const active = new Set(meshes.filter((mesh) => mesh.visible).map((mesh) => mesh.geometry));
    for (const [key, geometry] of cylinderCardGeometries) {
      if (!active.has(geometry)) {
        geometry.dispose();
        cylinderCardGeometries.delete(key);
      }
    }
  }
  if (project.template === "Globe Gallery") {
    const globeRadius = 2.7 * ((s.globeSize ?? 50) / 50) * s.zoom / 100;
    group.position.z -= Math.max(0, globeRadius - camera.position.z * 0.55);
  }
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  return layout;
}
// Supersampling: the GPU's own antialiasing takes only ~4 samples per pixel,
// so near-flat card edges can still show steps. With `supersample` the scene
// is drawn at up to that many times the size and shrunk onto the canvas,
// within a pixel budget so large stages and 4K exports stay affordable.
const SUPERSAMPLE_BUDGET = 9e6;
function supersampleScale(width, height, wanted = 1) {
  if (!(wanted > 1)) return 1;
  const max = renderer.capabilities.maxTextureSize,
    scale = Math.min(wanted, Math.sqrt(SUPERSAMPLE_BUDGET / (width * height)), max / width, max / height);
  // Below ~1.25× the shrink blurs more than it smooths.
  return scale >= 1.25 ? scale : 1;
}
export function renderThree(ctx, width, height, project, time, options = {}) {
  if (renderer.getContext().isContextLost())
    throw Error("WebGL context was lost. Reload the editor to resume.");
  const scale = supersampleScale(width, height, options.supersample),
    drawWidth = Math.round(width * scale),
    drawHeight = Math.round(height * scale);
  const layout = configure(drawWidth, drawHeight, project, time, options);
  render2d(
    ctx,
    width,
    height,
    { ...project, count: 0, texts: [], logo: null },
    time,
    options,
  );
  renderer.render(scene, camera);
  if (project.shadow) {
    const shadow = shadowStyle(project, layout.settings, width, height);
    if (shadowCanvas.width !== width) shadowCanvas.width = width;
    if (shadowCanvas.height !== height) shadowCanvas.height = height;
    shadowContext.clearRect(0,0,width,height);
    shadowContext.drawImage(renderer.domElement,0,bufferHeight-drawHeight,drawWidth,drawHeight,0,0,width,height);
    shadowContext.globalCompositeOperation = "source-in";
    shadowContext.fillStyle = shadow.color;
    shadowContext.fillRect(0,0,width,height);
    shadowContext.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.filter = `${shadow.spread ? shadowSpreadFilter(shadow.spread) + " " : ""}blur(${shadow.blur}px)`;
    ctx.globalAlpha = shadow.opacity;
    ctx.drawImage(shadowCanvas,shadow.x,shadow.y);
    ctx.restore();
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    renderer.domElement,
    0,
    bufferHeight - drawHeight,
    drawWidth,
    drawHeight,
    0,
    0,
    width,
    height,
  );
  ctx.restore();
  renderOverlay(ctx, width, height, project, time);
}
const pickNormal = new THREE.Vector3();
export function pickThree(width, height, project, time, x, y) {
  const { lens } = configure(width, height, project, time);
  raycaster.setFromCamera(
    new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2),
    camera,
  );
  if (lens) {
    // The lens moves the picture, not the cards the ray meets: aim at the
    // spot of the wall that shows under the pointer.
    const { origin, direction } = raycaster.ray,
      wall = group.worldToLocal(origin.clone().addScaledVector(direction, (group.position.z - origin.z) / direction.z)),
      dx = wall.x - lens.x,
      dy = wall.y - lens.y,
      at = Math.hypot(dx, dy) / lens.radius;
    if (at < 1) {
      // The same curve the shader draws with.
      const k = 1 / lens.zoom + (1 - 1 / lens.zoom) * at * at;
      wall.set(lens.x + dx * k, lens.y + dy * k, 0);
      direction.copy(group.localToWorld(wall)).sub(origin).normalize();
    }
  }

  const blockedAt = cylinderBlocker.visible
    ? (raycaster.intersectObject(cylinderBlocker)[0]?.distance ?? Infinity)
    : Infinity;
  const hit = raycaster.intersectObjects(meshes).find((h) => {
    if (h.distance > blockedAt) return false;
    if (!h.object.visible || !h.object.userData.pick) return false;
    const uniforms = h.object.userData.uniforms;
    // Cards that show one side only are not there from the other.
    const facing = uniforms.facing.value;
    if (facing) {
      pickNormal.copy(h.face.normal).transformDirection(h.object.matrixWorld);
      if (pickNormal.dot(raycaster.ray.direction) * facing > 0) return false;
    }
    const region = uniforms.region.value,
      u = region.x + h.uv.x * region.z,
      v = region.y + h.uv.y * region.w;
    const clip = uniforms.cylinderClip.value;
    const angle = clip.x + (h.uv.y-0.5)*uniforms.cylinderArc.value;
    if (uniforms.cylinderArc.value!==0 && clip.y*Math.sin(angle)+clip.z*Math.cos(angle)<=clip.w) return false;
    const ratio = h.object.userData.uniforms.aspect.value,
      r = h.object.userData.uniforms.radius.value * Math.min(ratio, 1);
    const qx = Math.abs((u - 0.5) * ratio) - (ratio * 0.5 - r),
      qy = Math.abs(v - 0.5) - (0.5 - r);
    return (
      Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
        Math.min(Math.max(qx, qy), 0) -
        r <=
      0
    );
  });
  return hit?.object.userData.slot ?? -1;
}
export function disposeThree() {
  for (const m of meshes) m.material.dispose();
  geometry.dispose();
  lensGeometry.dispose();
  lensGlass.geometry.dispose();
  lensGlass.material.dispose();
  cylinderBlocker.geometry.dispose();
  cylinderBlocker.material.dispose();
  for (const g of cylinderCardGeometries.values()) g.dispose();
  cylinderCardGeometries.clear();
  for (const g of curvedGeometries.values()) g.dispose();
  curvedGeometries.clear();
  for (const t of textures.values()) t.dispose();
  textures.clear();
  renderer.dispose();
}
if (import.meta.hot) import.meta.hot.dispose(disposeThree);
