// PERCEPÇÃO DIGITAL: a escultura óptica.
// As quatro lâminas seguem as curvas do símbolo da TRÍVIA. No centro, três
// anéis e uma lente formam a íris; com a rolagem as lâminas se abrem e os anéis
// se entrelaçam (enxergar, conectar, evoluir). No contato, o olho se refaz.
import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, BufferGeometry, CircleGeometry, Color, Float32BufferAttribute, Group, MathUtils, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene,
  ShaderMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { gsap } from 'gsap';

const { lerp, clamp, smoothstep, damp } = MathUtils;
const TAU = Math.PI * 2;
const Z = new Vector3(0, 0, 1);

// Estúdio fotográfico: fundo preto e poucas caixas de luz. São elas que
// desenham o cromo; luz ambiente uniforme deixaria o metal cinza e plástico.
function studio(renderer) {
  const scene = new Scene();
  // Rebatedor em degradê: dá corpo prateado às faces voltadas para a câmera.
  scene.add(new Mesh(new SphereGeometry(20, 48, 32), new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; void main(){
      float front = smoothstep(.1, .9, vD.z);
      float sweep = smoothstep(-.12, .5, vD.y + vD.x * .22) * smoothstep(.95, .5, vD.y);
      gl_FragColor = vec4(vec3(.006) + vec3(.62, .64, .66) * front * sweep + vec3(.05) * smoothstep(0., -.7, vD.y), 1.);
    }`,
  })));
  const box = (power, size, position, tint = 0xffffff) => {
    const mesh = new Mesh(new BoxGeometry(...size), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power) }));
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  box(15, [7, 1.6, 0.1], [0, 9, 3]);
  box(9, [0.7, 11, 0.1], [-9, 1, 4]);
  box(6, [0.5, 9, 0.1], [9, 2, 2]);
  box(2.2, [3, 3, 0.1], [5, -3, 9], 0xdfe6ea);
  box(3, [10, 0.4, 0.1], [0, -8, 3], 0xc8ccd0);
  box(5, [2.5, 0.5, 0.1], [-4, 4, -9]);
  const pmrem = new PMREMGenerator(renderer);
  const texture = pmrem.fromScene(scene, 0.015).texture;
  pmrem.dispose();
  return texture;
}

// Curvas do símbolo, medidas a partir do centro do olho: borda externa e interna
// de cada lâmina.
const bezier = (a, c, b) => (t) => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i]);
const THIN = {
  outer: bezier([-2.78, 0], [-1.32, 1.23], [-0.02, 1.62]),
  inner: bezier([-2.78, 0], [-1.32, 0.72], [-0.02, 1.04]),
};
const WIDE = {
  outer: bezier([0.19, 1.4], [1.67, 1.09], [2.62, 0.09]),
  // Termina no pequeno entalhe que o símbolo tem no canto.
  inner: (t) => {
    if (t < 0.9) return bezier([0.19, 0.97], [1.45, 0.63], [1.87, -0.06])(t / 0.9);
    const k = (t - 0.9) / 0.1;
    return [lerp(1.87, 1.77, k), lerp(-0.06, -0.22, k)];
  },
};

// Superfície contínua com perfil de superelipse. Uma extrusão comum deixaria as
// faces trianguladas, e o cromo denuncia cada aresta.
function bladeGeometry({ outer, inner }) {
  const N = 120; const M = 56; const position = []; const index = [];
  const signed = (v) => Math.sign(v) * Math.abs(v) ** (2 / 3.4);
  const ring = (t) => {
    const a = outer(t); const b = inner(t);
    const half = Math.min(0.1, Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.24);
    return Array.from({ length: M }, (_, j) => {
      const angle = (j / M) * TAU;
      const w = 0.5 - 0.5 * signed(Math.cos(angle));
      const x = lerp(a[0], b[0], w); const y = lerp(a[1], b[1], w);
      // Arqueada como uma lente, para o reflexo correr por ela.
      return [x, y, half * signed(Math.sin(angle)) - 0.06 * x * x - 0.2 * y * y + 0.26];
    });
  };
  for (let i = 0; i <= N; i++) position.push(...ring(i / N).flat());
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * M + j; const b = i * M + ((j + 1) % M);
      index.push(a, a + M, b, b, a + M, b + M);
    }
  }
  // Tampas, com vértices próprios para o corte ficar vivo.
  for (const end of [0, 1]) {
    const points = ring(end); const start = position.length / 3;
    const centre = [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0) / M);
    position.push(...points.flat(), ...centre);
    for (let j = 0; j < M; j++) {
      const a = start + j; const b = start + ((j + 1) % M);
      index.push(...(end ? [a, start + M, b] : [b, start + M, a]));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const BACKDROP = {
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, .99999, 1.); }',
  fragmentShader: /* glsl */`
    varying vec2 vUv;
    uniform float uTime, uLight, uPoint, uAspect, uCaustic;
    uniform vec2 uCenter;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float caustic(vec2 uv, float t){
      vec2 p = mod(uv * 6.28318, 6.28318) - 250.; vec2 i = p; float c = 1.;
      for (int n = 0; n < 4; n++){
        float s = t * (1. - 3.5 / float(n + 1));
        i = p + vec2(cos(s - i.x) + sin(s + i.y), sin(s - i.y) + cos(s + i.x));
        c += 1. / length(vec2(p.x / (sin(i.x + s) / .005), p.y / (cos(i.y + s) / .005)));
      }
      c = 1.17 - pow(c / 4., 1.4);
      return pow(abs(c), 8.);
    }
    void main(){
      vec2 p = (vUv - uCenter) * vec2(uAspect, 1.);
      float d = length(p);
      vec3 col = vec3(.00152);
      col += vec3(.0105, .011, .0118) * exp(-d * d * 3.6) * uLight;
      // Facho volumétrico, vindo do alto à esquerda.
      vec2 q = p - vec2(-.75, .85);
      float beam = exp(-pow(abs(q.x * .62 + q.y * .78) * 4.6, 2.)) * smoothstep(1.9, .1, length(q));
      col += vec3(.011, .0114, .012) * beam * uLight;
      // Cáustica: a luz que a lente projeta no fundo.
      float mask = smoothstep(.8, .0, length(p * vec2(.8, 1.5) + vec2(-.1, .5)));
      col += vec3(.075, .08, .083) * min(caustic(p * .95 + vec2(.2), uTime * .3), 1.8) * mask * mask * uCaustic;
      // O ponto de luz da abertura.
      float point = .00032 / (d * d + .00008) * .25;
      float flare = exp(-abs(p.y) * 190.) * exp(-abs(p.x) * 5.) * .55;
      col += (vec3(.93, 1., 1.) * point + vec3(.72, .95, 1.) * flare) * uPoint;
      col += (hash(vUv * 917. + fract(uTime)) - .5) * .0012;
      gl_FragColor = vec4(max(col, 0.), 1.);
      #include <colorspace_fragment>
    }`,
};

// Íris mecânica: um diafragma de oito lâminas cercado por aço usinado, visto (e
// refratado) através da lente.
const IRIS = {
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */`
    varying vec2 vP;
    uniform float uLight, uTime; uniform vec2 uMouse;
    float h(float n){ return fract(sin(n * 91.345) * 47453.5453); }
    float fibers(float a, float n){ float i = floor(a * n); float f = fract(a * n); return mix(h(mod(i, n)), h(mod(i + 1., n)), smoothstep(0., 1., f)); }
    void main(){
      float r = length(vP) / .56; float a = atan(vP.y, vP.x) / 6.28318 + .5;
      float aa = fwidth(r) * 1.5;
      // Brilho anisotrópico: leques de luz que acompanham o cursor.
      float ang = a * 6.28318 - uMouse.x * 1.4 + uTime * .08;
      float fan = pow(abs(cos(ang)), 6.) * 1.35 + pow(abs(sin(ang * 1.5 + .6)), 18.) * .5 + .07;
      // Coroa de aço: raios finos sobre ranhuras concêntricas.
      float line = fibers(a, 220.) * .6 + fibers(fract(a + .3), 90.) * .4;
      float groove = .72 + .28 * sin(r * 210.);
      vec3 steel = mix(vec3(.2, .205, .21), vec3(.95, .97, .98), line * line) * fan * groove;
      // Diafragma: cada lâmina sombreia a seguinte.
      const float N = 8.;
      float swirl = a + (r - .3) * .34 - uTime * .004;
      float leaf = fract(swirl * N);
      vec3 blade = vec3(.2, .205, .212) * (.12 + pow(leaf, 2.4) * 1.1) * (.55 + fan * .8);
      blade += vec3(.75) * smoothstep(.965, .995, leaf) * (.12 + fan * .5);
      float crown = smoothstep(.66 - aa, .66 + aa, r);
      vec3 col = mix(blade, steel, crown);
      col *= 1. - .85 * exp(-pow((r - .66) * 34., 2.));
      // Abertura poligonal, formada pelas bordas das lâminas.
      float seg = 6.28318 / N; float b = mod((a - uTime * .004) * 6.28318 + .3, seg) - seg * .5;
      float hole = r * cos(b) / cos(seg * .5);
      col *= smoothstep(.27 - aa, .27 + aa, hole) * smoothstep(1., .9, r);
      col += vec3(.015, .3, .33) * exp(-pow((hole - .275) * 46., 2.)) * .8;
      gl_FragColor = vec4(col * uLight, 1.);
      #include <colorspace_fragment>
    }`,
};

// Metal líquido: ondas com gradiente analítico, para a normal acompanhar a
// superfície e os reflexos escorrerem de verdade.
function liquify(material, time) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime;
        vec4 wave(vec3 p){
          vec3 a = vec3(4.1, 2.3, 5.2), b = vec3(-3.2, 5.1, 3.7), c = vec3(6.3, -4.4, 2.1);
          float x = dot(a, p) + uTime * .9, y = dot(b, p) - uTime * .7, z = dot(c, p) + uTime * .5;
          return vec4(a * cos(x) + b * cos(y) + c * cos(z) * .6, sin(x) + sin(y) + sin(z) * .6) * .017;
        }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec4 w = wave(position);
        objectNormal = normalize(normal - (w.xyz - dot(w.xyz, normal) * normal));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = position + normal * w.w;');
  };
}

export function createSculpture(root, { onReady, onFail } = {}) {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  const canvas = renderer.domElement;
  const coarse = matchMedia('(pointer: coarse)').matches;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x050505);
  renderer.transmissionResolutionScale = coarse ? 0.7 : 1;

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.z = 9;
  scene.environment = studio(renderer);

  const time = { value: 0 };
  const light = { value: 0 };
  const mouse = { value: new Vector2() };

  const backdrop = new ShaderMaterial({
    ...BACKDROP, depthWrite: false, depthTest: false,
    uniforms: { uTime: time, uLight: light, uPoint: { value: 0 }, uAspect: { value: 1 }, uCaustic: { value: 0 }, uCenter: { value: new Vector2(0.5, 0.5) } },
  });
  const wall = new Mesh(new PlaneGeometry(2, 2), backdrop);
  wall.frustumCulled = false;
  wall.renderOrder = -1;
  scene.add(wall);

  const sculpture = new Group();
  scene.add(sculpture);

  const metal = (options) => new MeshPhysicalMaterial({ metalness: 1, roughness: 0.09, color: 0xd6d9dc, ...options });

  // Lâminas
  const chrome = metal({ roughness: 0.11, color: 0xe4e6e8 });
  const thin = bladeGeometry(THIN);
  const wide = bladeGeometry(WIDE);
  const blades = [[thin, 0, [-1, 0.75]], [wide, 0, [1, 0.8]], [thin, Math.PI, [1, -0.75]], [wide, Math.PI, [-1, -0.8]]].map(([geometry, turn, dir]) => {
    const pivot = new Group();
    const mesh = new Mesh(geometry, chrome);
    mesh.rotation.z = turn;
    pivot.add(mesh);
    sculpture.add(pivot);
    return { pivot, dir: new Vector2(...dir).normalize() };
  });

  // Anéis: posição no olho, posição entrelaçada e posição de túnel
  const liquid = metal({ color: 0x8e9296, roughness: 0.05 });
  liquify(liquid, time);
  const rings = [
    { tube: 0.15, eye: 0.57, tilt: [0, 0], material: metal({ color: 0xe9ecee, roughness: 0.06 }) },
    { tube: 0.085, eye: 0.755, tilt: [0.2, -0.16], material: metal({ roughness: 0.2, color: 0xb9bcc0 }) },
    { tube: 0.11, eye: 0.9, tilt: [-0.12, 0.2], material: liquid },
  ].map((ring, i) => {
    const mesh = new Mesh(new TorusGeometry(1, ring.tube, coarse ? 32 : 48, coarse ? 140 : 220), ring.material);
    const angle = (i * TAU) / 3 + Math.PI / 2;
    const radial = new Vector3(Math.cos(angle), Math.sin(angle), 0);
    sculpture.add(mesh);
    return {
      ...ring, mesh,
      eyeQ: new Quaternion().setFromAxisAngle(new Vector3(ring.tilt[0], ring.tilt[1], 0).normalize(), Math.hypot(...ring.tilt)),
      chainP: radial.clone().multiplyScalar(0.66),
      chainQ: new Quaternion().setFromAxisAngle(radial, 0.62),
      tunnelP: new Vector3(0, 0, -i * 2.1),
    };
  });

  // Íris, lente e o fio de luz do anel (a única cor, a mesma do logo)
  const core = new Group();
  const iris = new Mesh(new CircleGeometry(0.56, 96), new ShaderMaterial({ ...IRIS, uniforms: { uLight: light, uTime: time, uMouse: mouse } }));
  iris.position.z = -0.12;
  const glass = new MeshPhysicalMaterial({
    roughness: 0, transmission: 1, thickness: 0.32, ior: 1.5, dispersion: coarse ? 0 : 4, specularIntensity: 1,
    clearcoat: 1, clearcoatRoughness: 0.02, attenuationColor: new Color(0xe6f2f3), attenuationDistance: 4,
  });
  const lens = new Mesh(new SphereGeometry(0.54, 64, 48), glass);
  lens.scale.z = 0.42;
  const threadMaterial = new MeshBasicMaterial({ color: 0x12e6f0, toneMapped: false });
  const thread = new Mesh(new TorusGeometry(0.505, 0.006, 8, 160), threadMaterial);
  thread.position.z = 0.1;
  core.add(iris, lens, thread);
  sculpture.add(core);

  // Estado
  const intro = { point: 0, light: 0, build: 0 };
  const pointer = { x: 0, y: 0 };
  const view = { x: 0, y: 0, scale: 1, turn: 0, hero: 0, close: 0, tunnel: 0, step: 0, focus: 0 };
  const sections = Object.fromEntries([...document.querySelectorAll('[data-stage]')].map((el) => [el.dataset.stage, el]));
  const worldHeight = 2 * camera.position.z * Math.tan(MathUtils.degToRad(16));
  let width = 1; let height = 1; let dpr = 1;

  // innerHeight muda quando a barra do navegador móvel recolhe; o palco não.
  function resize() {
    width = root.clientWidth; height = root.clientHeight;
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    backdrop.uniforms.uAspect.value = camera.aspect;
  }

  function target() {
    const vh = height;
    const top = (name) => sections[name]?.getBoundingClientRect() ?? { top: Infinity, bottom: Infinity, height: 1 };
    const concept = top('concept'); const philo = top('philosophy'); const contact = top('contact');
    const hero = smoothstep(1 - concept.top / vh, 0, 1);
    const step = clamp(-concept.top / Math.max(1, concept.height - vh), 0, 1) * 2;
    const inPhilo = philo.top < vh;
    const walk = clamp((vh - philo.top) / (philo.height + vh), 0, 1);
    const close = smoothstep((vh - contact.top) / vh, 0.1, 0.95);
    const world = worldHeight * camera.aspect;
    const narrow = camera.aspect < 0.9;
    const eyeScale = Math.min(0.94, (world * 0.94) / 5.6);
    const ringScale = Math.min(0.92, (world * 0.86) / 3.6);

    let pose;
    if (inPhilo) pose = { x: 0, y: 0, scale: lerp(narrow ? 0.75 : 1.25, narrow ? 1.1 : 2.1, walk) };
    else {
      const from = narrow ? { x: 0, y: 0.85, scale: eyeScale } : { x: Math.min(1.3, world * 0.14), y: 0.72, scale: eyeScale };
      const to = narrow ? { x: 0, y: 0.95, scale: ringScale } : { x: world * 0.22, y: 0, scale: ringScale };
      pose = { x: lerp(from.x, to.x, hero), y: lerp(from.y, to.y, hero), scale: lerp(from.scale, to.scale, hero) };
    }
    if (close > 0) {
      const end = narrow ? { x: 0, y: 1.25, scale: eyeScale * 0.95 } : { x: 0, y: 1.05, scale: eyeScale * 0.78 };
      pose = { x: lerp(pose.x, end.x, close), y: lerp(pose.y, end.y, close), scale: lerp(pose.scale, end.scale, close) };
    }
    return {
      ...pose,
      hero: inPhilo ? 1 - close : hero,
      tunnel: inPhilo ? 1 - close : 0,
      step, focus: inPhilo ? 0 : hero,
      turn: inPhilo ? walk * 2.4 * (1 - close) : (-step * TAU) / 3,
    };
  }

  const q = new Quaternion(); const spin = new Quaternion(); const v = new Vector3();
  let jumpFrom = null;
  function update(dt) {
    const goal = target();
    // Entre as seções cobertas a cena troca de pose: ali não há o que suavizar.
    const snap = jumpFrom === null || (jumpFrom > 0.5) !== (goal.tunnel > 0.5 || goal.tunnel > 0);
    jumpFrom = goal.tunnel > 0 ? 1 : 0;
    for (const key of ['x', 'y', 'scale', 'turn', 'hero', 'tunnel', 'step', 'focus']) {
      view[key] = snap && goal.tunnel === 1 ? goal[key] : damp(view[key], goal[key], 6, dt);
    }
    mouse.value.x = damp(mouse.value.x, pointer.x, 3.2, dt);
    mouse.value.y = damp(mouse.value.y, pointer.y, 3.2, dt);

    const t = time.value;
    light.value = intro.light;
    scene.environmentIntensity = intro.light * 1.15;
    // Oscila em vez de girar: uma volta completa poria uma caixa de luz bem no
    // centro da lente.
    scene.environmentRotation.set(mouse.value.y * 0.16, Math.sin(t * 0.17) * 0.2 + mouse.value.x * 0.3, 0);

    sculpture.position.set(view.x, view.y, 0);
    sculpture.scale.setScalar(view.scale * lerp(0.9, 1, intro.build));
    sculpture.rotation.set(
      -mouse.value.y * 0.2 + Math.sin(t * 0.31) * 0.035,
      mouse.value.x * 0.3 + Math.sin(t * 0.23) * 0.06,
      view.turn,
    );

    const open = view.hero;
    const build = intro.build;
    for (const { pivot, dir } of blades) {
      const away = open * open;
      pivot.visible = open < 0.985;
      pivot.position.set(dir.x * away * 5.5, dir.y * away * 3.6, away * 3.4 - (1 - build) * 0.8);
      pivot.rotation.set(0, 0, (1 - build) * 0.7 + open * 0.55);
      pivot.scale.setScalar(Math.max(0.001, lerp(0.72, 1, build) * (1 - away * 0.55)));
    }

    rings.forEach((ring, i) => {
      const weight = Math.max(0, 1 - Math.abs(view.step - i));
      ring.material.envMapIntensity = lerp(1, 0.3 + weight * 1.05, view.focus);
      v.copy(ring.chainP).lerp(ring.tunnelP, view.tunnel);
      ring.mesh.position.set(0, 0, 0).lerp(v, open);
      // No olho, os anéis externos giram devagar, como os de um giroscópio.
      spin.setFromAxisAngle(Z, t * 0.12 * (i - 1));
      q.copy(spin).multiply(ring.eyeQ);
      spin.copy(ring.chainQ).slerp(ring.eyeQ, view.tunnel);
      ring.mesh.quaternion.copy(q).slerp(spin, open);
      ring.mesh.scale.setScalar(lerp(ring.eye * lerp(0.2, 1, build), lerp(1, 1.05 + i * 0.32, view.tunnel), open));
    });

    core.scale.setScalar(lerp(1, 0.62, open) * lerp(0.35, 1, build));
    core.position.z = lerp(0, -2.4, view.tunnel * open);
    core.rotation.z = -sculpture.rotation.z;
    threadMaterial.color.setRGB(0.07, 0.9, 0.94).multiplyScalar(intro.light * lerp(0.95, 0.6, open));

    backdrop.uniforms.uPoint.value = intro.point;
    backdrop.uniforms.uCaustic.value = intro.light;
    v.set(view.x, view.y, 0).project(camera);
    backdrop.uniforms.uCenter.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
  }

  // Laço: só roda com o palco visível, e baixa a qualidade se o aparelho sofrer
  let running = false; let last = 0; let frame = 0; let slow = 0; let counted = 0;
  function adapt(ms) {
    if (++counted <= 30 || ms > 250) return;
    slow = lerp(slow || ms, ms, 0.05);
    if (counted < 90 || slow < 23) return;
    counted = 0; slow = 0;
    if (dpr > 0.8) { dpr = Math.max(0.75, dpr * 0.75); resize(); }
    else if (glass.transmission) {
      Object.assign(glass, { transmission: 0, dispersion: 0, transparent: true, opacity: 0.22, needsUpdate: true });
    }
  }
  function loop(now) {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    const ms = now - last;
    last = now;
    const dt = Math.min(ms / 1000, 0.05);
    time.value += dt;
    update(dt);
    renderer.render(scene, camera);
    adapt(ms);
  }
  const visible = new Set();
  function toggle() {
    const next = visible.size > 0 && !document.hidden;
    if (next === running) return;
    running = next;
    if (running) { last = performance.now(); counted = 0; frame = requestAnimationFrame(loop); } else cancelAnimationFrame(frame);
  }

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target);
    toggle();
  });
  document.addEventListener('visibilitychange', toggle);
  if (!coarse) addEventListener('pointermove', (e) => { pointer.x = (e.clientX / width) * 2 - 1; pointer.y = -((e.clientY / height) * 2 - 1); }, { passive: true });
  new ResizeObserver(resize).observe(root);
  canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); running = false; observer.disconnect(); canvas.remove(); onFail?.(); });

  dpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 1.75);
  resize();

  // Compila sem travar a página; só então a abertura começa.
  renderer.compileAsync(scene, camera).then(() => {
    root.prepend(canvas);
    Object.values(sections).forEach((el) => observer.observe(el));
    onReady?.();
    const opening = gsap.timeline();
    if (scrollY > innerHeight * 0.5) opening.to(intro, { light: 1, build: 1, duration: 0.6 });
    else {
      opening
        .to(intro, { point: 1, duration: 0.9, ease: 'power2.in' }, 0.15)
        .to(intro, { light: 1, duration: 2.6, ease: 'power2.inOut' }, 0.75)
        .to(intro, { build: 1, duration: 3, ease: 'expo.out' }, 0.95)
        .to(intro, { point: 0, duration: 1.8, ease: 'power2.out' }, 1.15);
    }
  }).catch(() => onFail?.());
}
