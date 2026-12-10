/* MIKODES home, round K: one calm persistent WebGL scene.
   The real glb M (three shards), PMREM studio env, morphing physical materials, springs, subtle pointer life,
   a scroll-keyed camera (orbit + dolly, composed with setViewOffset), a soft diagonal violet beam world that
   cross-fades between section grades, and one ring of product screens. No debris, no particles, no glitch.
   Own post pass: gentle bloom, grade, vignette. Render only when visible, DPR <= 1.5, adaptive quality. */
/* SHARD -> SCREEN (round O): on Chain / Connect / Agent the shard no longer sits behind the text. As the section enters it cracks, breaks into
   ~160 thin glass tiles (80 on mobile), the tiles tumble to the platform demo card's real screen rect (#chD, #coD, #agD, read live from the DOM
   by layout offsets so the page's own 3D tilt / clip / sticky animation never moves the target) and lock into a flat grid, crossfading from black
   glass to a texture of that card (assets/home/cards/*.webp, made by tools/capture_cards.py). Then the real card takes over:
     __gl.assembled = [p0, p1, p2]   0..1 handoff per platform; also written live as  card.style.setProperty('--assembled', p)  on #chD/#coD/#agD.
                                     p is 0 until the tiles have locked, ramps 0->1 while the tiles are fully in place, tiles hide at 1. Reversible on scroll back.
   Desktop (>1000px, sticky pin): progress = (scrollY - sectionTop) / (1.15 * viewportH). Narrow layouts (card scrolls in the flow): progress follows the card's position in the viewport.
   Reduced motion: no tiles, p jumps 0/1 at half way.
   API for the page agent (window.__gl):
     __gl.shardRect(i)  i = 0 Chain, 1 Connect, 2 Agent. Current screen-space bounding rect of that shard's real silhouette
                        (CSS px, viewport coordinates, computed from its projected vertices):
                        {x,y,w,h,left,top,right,bottom,cx,cy,visible}. visible=false when the shard is parked far away (scale ~0).
     __gl.crack         0..1, how far the crack moment has progressed (read only, scroll driven).
     __gl.intro(), __gl.exit(i), __gl.reset()  as before. */
/* PLAY LAYER (round P), all additive, all off under prefers-reduced-motion:
     Drag / flick the hero M (pointer + touch, horizontal drag) to spin it with inertia; it springs back to the front. Double click / double tap = mini crack-and-heal.
     Scroll velocity: fast scrolling bends the light rig, stretches the bloom and tilts M + shards (spring damped, calm when idle).
     Section glint: a light sweep crosses the M / shard (and one very faint diagonal band crosses the frame) when a new section starts.
     Orbit: between #agent and #modules the three shards orbit once around a point, leave a light trail and dock into a slim three colour halo that fades as the modules grid arrives.
     Return: in #end the three demo screens re-form out of tiles and stream back into the arriving shards (reverse of the assembly), then the M clicks together and glows once.
   New hooks on window.__gl (read only, 0..1 unless noted):
     __gl.spin    current hero spin angle in radians (0 at rest)       __gl.vel     smoothed scroll velocity -1..1
     __gl.orbit   orbit progress q across the #agent -> #modules gap   __gl.ret     return progress (#end tiles streaming home)
     __gl.glow    end glow envelope                                    __gl.glint() fire a section glint by hand
     __gl.heal()  fire the crack-and-heal moment by hand                __gl.q       [dpr, bloom, msaa, avg ms] as before (window.__glQ) */
/* MASS SHATTER + PICK ROW (round R):
   The crack lines are now a CPU-built Voronoi map (one canvas texture per shard, thin crisp lines, major cracks first, fine cracks later) and the SAME cells
   become ~480 thick obsidian fragments (80 on phones): one InstancedMesh, one draw call, polygons read from a float texture by gl_InstanceID.
   Scroll scrubbed and fully reversible (pure function of scrollY):  e1 = burst out of the crack centre (flash + thin shockwave ring, no bloom), e2 = swirl, regroup by
   colour and fly into the three parked shards (the real shard shows again at e2 = 1). Fragments never cross the headline / subline (DOM rects) nor the names row.
   Pick row: shards 1.4-1.5x bigger inside the measured gap, slow 3D swing with thickness + bevel, crisp coloured rim, coloured glow pool + faint reflection (extras:
   dropped first by adaptive quality), hover / focus on '#pick3 a' lifts and spins that shard faster, brightens its rim and dims the other two.
   __gl.shatter = { e1, e2, active, n } (read only). */
const html = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
window.__glP = 0;
const prog = p => { window.__glP = Math.max(window.__glP, p); };
const fail = e => { console.warn('3D unavailable, showing the poster:', (e && e.message) || e); html.classList.add('nogl'); window.__glFail = true; prog(1); ['#chD', '#coD', '#agD'].forEach(q => { const e = $(q); e && e.style.setProperty('--assembled', '1'); }); };

const GLSL_NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
`;

async function boot() {
  const canvas = $('#gl');
  if (!canvas) throw new Error('no canvas');
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) throw new Error('WebGL2 not available');
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  const to = ms => new Promise((_, rej) => setTimeout(() => rej(new Error('3D load timeout')), ms));
  const [THREE, { GLTFLoader }] = await Promise.race([Promise.all([
    import('three'), import('three/addons/loaders/GLTFLoader.js')]), to(15000)]);
  prog(.35);
  const gltfP = new GLTFLoader().loadAsync('assets/mikodes-m.glb').then(g => (prog(.62), g));
  const gltf = await Promise.race([gltfP, to(15000)]);
  const V = THREE.Vector3;
  const mobile0 = innerWidth <= 760;

  /* ---------------- renderer + targets ---------------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  let dpr = Math.min(devicePixelRatio || 1, mobile0 ? 1.25 : 1.5);
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x0b0b0c, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  let bloomOn = true;
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: mobile0 ? 0 : 4, depthBuffer: true });
  const rtB = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  { /* neutral black studio: a near-black room with one big softbox, tall strip lights, a top strip and a back rim strip.
       The long thin panels are what give the glass its long white edge highlights. No colour anywhere. */
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x020203);
    const panel = (w, h, I, x, y, z, soft) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false,
        uniforms: { I: { value: I }, S: { value: soft } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: 'varying vec2 vUv; uniform float I,S; void main(){ vec2 d=abs(vUv-.5)*2.; float e=1.-smoothstep(1.-S,1.,max(d.x,d.y)); gl_FragColor=vec4(vec3(I*e),1.); }' }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); };
    panel(9, 6, 3.2, -6, 7, 9, .5);        // softbox key, upper left front
    panel(1.6, 12, 6, -11, 1, 1, .35);     // tall strip left
    panel(1.6, 12, 4.5, 11, 0, -2, .35);   // tall strip right
    panel(14, 1.3, 3.2, 0, 10, -2, .4);    // long top strip
    panel(12, 1, 4, 0, 2, -11, .4);        // back rim strip
    panel(10, 2.5, .5, 0, -4, 10, .8);     // low front fill
    scene.environment = pm.fromScene(sc, .02).texture;
  }
  pm.dispose();
  scene.fog = new THREE.Fog(0x0b0b0c, 14, 34);

  const camera = new THREE.PerspectiveCamera(32, 1, .1, 120);
  const ACCc = new THREE.Color(1, 1, 1);
  const LI = { key: 1.4, rimA: 1.1, rimB: 1.6, pl: 14, hemi: .25 };
  const key = new THREE.DirectionalLight(0xffffff, LI.key); key.position.set(4, 6, 7); scene.add(key);
  const rimA = new THREE.DirectionalLight(0xf4f4f6, LI.rimA); rimA.position.set(-7, 2, -5); scene.add(rimA);
  const rimB = new THREE.DirectionalLight(0xffffff, LI.rimB); rimB.position.set(7, -2, -4); scene.add(rimB);
  const pl = new THREE.PointLight(0xffffff, LI.pl, 16, 1.6); pl.position.set(0, 0, 5); scene.add(pl);   // follows the pointer
  const hemi = new THREE.HemisphereLight(0xffffff, 0x151515, LI.hemi); scene.add(hemi);

  /* ---------------- the M: three shards, baked to their own centres ---------------- */
  const shards = ['Shard_Chain', 'Shard_Connect', 'Shard_Agent'].map(n => gltf.scene.getObjectByName(n));
  if (shards.some(s => !s || !s.geometry)) throw new Error('GLB is missing a shard');
  gltf.scene.updateMatrixWorld(true);
  const all = new THREE.Box3();
  shards.forEach(s => { s.geometry = s.geometry.clone(); s.geometry.applyMatrix4(s.matrixWorld); s.geometry.computeBoundingBox(); all.union(s.geometry.boundingBox); });
  const mc = all.getCenter(new V()), MW = all.max.x - all.min.x;
  const home = [];
  const rig = new THREE.Group(); scene.add(rig);
  shards.forEach(s => {
    const c = s.geometry.boundingBox.getCenter(new V()); s.geometry.translate(-c.x, -c.y, -c.z); s.geometry.computeBoundingBox(); s.geometry.computeBoundingSphere();
    home.push(c.sub(mc).multiplyScalar(5.1 / MW));
    s.position.set(0, 0, 0); s.rotation.set(0, 0, 0); s.scale.setScalar(5.1 / MW); s.parent && s.parent.remove(s); rig.add(s);
  });
  const S0 = 5.1 / MW;   // world scale so the M is 5.1 wide

  // morphing physical materials. transmission is set from the start (never toggled from 0).
  const C = c => new THREE.Color(c);
  const LOOK = {   // obsidian: near-black body, no emissive colour at all (the platform colour lives in the rim shader only)
    porc: { col: C(0x050506), met: .3, rough: .05, cc: 1, ccr: .015, tr: .001, emi: C(0x000000), ei: 0, env: 2, att: C(0xffffff) },
    cyan: { col: C(0x050506), met: .3, rough: .05, cc: 1, ccr: .015, tr: .001, emi: C(0x000000), ei: 0, env: 2, att: C(0xffffff) },
    gold: { col: C(0x060506), met: .32, rough: .05, cc: 1, ccr: .015, tr: .001, emi: C(0x000000), ei: 0, env: 2, att: C(0xffffff) },
    glass: { col: C(0x050506), met: .3, rough: .04, cc: 1, ccr: .01, tr: .001, emi: C(0x000000), ei: 0, env: 2.1, att: C(0xffffff) },
    glow: { col: C(0x050506), met: .3, rough: .05, cc: 1, ccr: .015, tr: .001, emi: C(0x000000), ei: 0, env: 2, att: C(0xffffff) },
    iri: { col: C(0x050506), met: .3, rough: .04, cc: 1, ccr: .01, tr: .001, emi: C(0x000000), ei: 0, env: 2.2, att: C(0xffffff) },
    iriC: { col: C(0x050506), met: .3, rough: .04, cc: 1, ccr: .01, tr: .001, emi: C(0x000000), ei: 0, env: 2.2, att: C(0xffffff) },
  };

  const pairs = [['porc', 'gold'], ['porc', 'glass'], ['cyan', 'glow']];
  const ENVA = { value: 0 };   // slow environment rotation, shared by every obsidian material
  const mats = shards.map((s, i) => {
    const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .2, metalness: 0, clearcoat: 1, clearcoatRoughness: .05,
      transmission: 0, thickness: 2, ior: 1.5, attenuationDistance: 1.3, attenuationColor: 0xffffff, specularIntensity: 1,
      iridescence: mobile0 ? 0 : .001, iridescenceIOR: 2.2, iridescenceThicknessRange: [260, 920] });
    const cu = { uCrack: { value: 0 }, uPulse: { value: 0 }, uSeed: { value: i * 7.31 + 1.7 }, uR: { value: 1 },
      uRimC: { value: new THREE.Color(1, 1, 1) }, uRimI: { value: .3 }, uSwP: { value: -9 }, uSwA: { value: 0 }, uSC: { value: new V() }, uSE: { value: 2.8 }, uCap: { value: .62 }, uDk: { value: 1 }, uCoc: { value: 0 }, uWave: { value: 0 }, uEnvA: ENVA, uCM: { value: null }, uBB: { value: new THREE.Vector4(0, 0, 1, 0) }, uCC: { value: new V() }, uTint: { value: 0 } };
    s.geometry.computeBoundingSphere(); cu.uR.value = s.geometry.boundingSphere.radius;
    m.userData.cu = cu;
    m.customProgramCacheKey = () => 'obsP' + (mobile0 ? 'm' : 'd');
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, cu);
      if (!mobile0) { const rot = THREE.ShaderChunk.envmap_physical_pars_fragment.split('inverseTransformDirection( reflectVec, viewMatrix )').join('envRotM() * inverseTransformDirection( reflectVec, viewMatrix )')
          .split('vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );').join('vec3 worldNormal = envRotM() * inverseTransformDirection( normal, viewMatrix );');
        sh.fragmentShader = sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>', 'uniform float uEnvA; mat3 envRotM(){ float c=cos(uEnvA), s=sin(uEnvA); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }\n' + rot); }
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vW = (modelMatrix*vec4(position,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vObj; varying vec3 vW; uniform float uCrack,uPulse,uSeed,uR,uRimI,uSwP,uSwA,uSE,uCap,uDk,uCoc,uWave,uTint; uniform vec3 uRimC,uSC,uCC; uniform sampler2D uCM; uniform vec4 uBB;
        `)
        .replace('#include <opaque_fragment>', `
        { float lm=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); if(lm>uCap) outgoingLight*=(uCap+(1.-exp(-(lm-uCap)*2.2))*.55*uCap)/lm; }   // soft shoulder: a flat face can never blow out to white
        { vec3 nv=normalize(normal), vv=normalize(vViewPosition); float nd=1.-clamp(dot(nv,vv),0.,1.), fr=pow(nd,4.6);
          outgoingLight+=uRimC*fr*uRimI;
          ${mobile0 ? '' : 'outgoingLight+=vec3(pow(nd,5.4),pow(nd,4.4),pow(nd,3.6))*.05*(.4+uRimI)*(1.-.5*step(.5,uCoc));   // thin dispersion fringe on the glass edge: red leads, blue trails'}
                                                       // thin rim light in the platform colour
          vec2 sp=(vW.xy-uSC.xy)/uSE; float sc=dot(sp,vec2(.82,.57));
          float band=exp(-pow((sc-uSwP)*3.,2.)); outgoingLight+=vec3(1.)*band*uSwA*(.12+.5*fr+.18*clamp(nv.y*.5+.5,0.,1.)); }   // highlight sweep
        { float gy=clamp(.5-.5*vObj.y/uR,0.,1.); outgoingLight+=uRimC*uTint*(.3+.9*gy*gy); }   // glass tint: the platform colour pools toward the foot
        outgoingLight*=mix(vec3(1.),normalize(uRimC+1e-3)*1.55,clamp(uTint*9.,0.,.62));   // glass highlights take the platform colour, never grey
        outgoingLight*=uDk;   // obsidian body stays black while cracked / shattered
        if(uCrack>.001){
          vec4 cm=texture2D(uCM,(vObj.xy-uBB.xy)*uBB.z+uBB.w);                                      // CPU Voronoi map: r = major cracks, g = fine cracks (the same cells become the fragments)
          float Lm=smoothstep(.2,.6,cm.r), Ln=smoothstep(.2,.6,cm.g);
          float dist0=length((vW.xy-uCC.xy)/2.7), reach=uCrack*1.45;
          float front=smoothstep(reach,reach-.25,dist0), front2=smoothstep(reach-.22,reach-.5,dist0);
          float wave=exp(-pow((dist0-reach+.16)/.2,2.))+uWave*exp(-pow((dist0-uWave*1.7)/.3,2.));  // light runs along the cracks
          vec3 hot=mix(vec3(1.,.92,.76),vec3(.84,.92,1.),smoothstep(.2,.9,dist0))*(1.5+wave*1.4+uPulse*1.1);
          float ln=(Lm*front+Ln*front2*.85)*min(1.,uCrack*4.);                                      // thin, crisp, bright: no halo, no inner glow
          outgoingLight=mix(outgoingLight,hot,clamp(ln,0.,1.));
        }
        #include <opaque_fragment>
        gl_FragColor.a=uCoc;`);
    };
    s.material = m; return m;
  });
  /* faux floor reflection: mirrored dark copies under the M, fading with depth, only while the M sits as a hero object */
  const reflG = new THREE.Group(); rig.add(reflG);
  const reflMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { uA: { value: 0 }, uFl: { value: 0 } },
    vertexShader: 'varying float vD; varying vec3 vN; uniform float uFl; void main(){ vN=normalize(normalMatrix*normal); vec4 wp=modelMatrix*vec4(position,1.); vD=uFl-wp.y; gl_Position=projectionMatrix*viewMatrix*wp; }',
    fragmentShader: 'varying float vD; varying vec3 vN; uniform float uA; void main(){ float f=exp(-max(vD,0.)*1.5); float e=.3+.7*pow(1.-abs(vN.z),1.3); gl_FragColor=vec4(vec3(.32,.32,.34),uA*f*e*.2); }' });
  const refl = shards.map(s => { const m = new THREE.Mesh(s.geometry, reflMat); m.renderOrder = -1; m.frustumCulled = false; reflG.add(m); return m; });
  let floorY = 0; { let lo = 1e9; shards.forEach((s, i) => { lo = Math.min(lo, home[i].y + s.geometry.boundingBox.min.y * S0); }); floorY = lo - .12; }
  const RIM = [new THREE.Color(1, .72, .22), new THREE.Color(.62, .5, 1), new THREE.Color(.2, .8, 1)];
  const WHITE = new THREE.Color(1, 1, 1), mWorld = new V(), rigC = new V();
  const MIX1 = {};
  function mixLook(a, b, w, o) { const L = (x, y) => x + (y - x) * w;
    o.col = (o.col || new THREE.Color()).copy(a.col).lerp(b.col, w); o.emi = (o.emi || new THREE.Color()).copy(a.emi).lerp(b.emi, w); o.att = (o.att || new THREE.Color()).copy(a.att).lerp(b.att, w);
    for (const k of ['met', 'rough', 'cc', 'ccr', 'tr', 'ei', 'env']) o[k] = L(a[k], b[k]); return o; }
  function morph(i, w, ir, dk) {
    mixLook(LOOK[pairs[i][0]], LOOK[pairs[i][1]], w, MIX1);
    const a = MIX1, b = LOOK[i === 2 ? 'iriC' : 'iri'], m = mats[i]; w = ir; const L = (x, y) => x + (y - x) * w;
    m.iridescence = Math.max(.001, ir * .1);
    m.color.copy(a.col).lerp(b.col, w).multiplyScalar(.25 + .75 * dk); m.metalness = L(a.met, b.met); m.roughness = L(a.rough, b.rough);
    m.clearcoat = L(a.cc, b.cc); m.clearcoatRoughness = L(a.ccr, b.ccr); m.transmission = 0;   // no transmission pass: its low-res buffer showed as black square blocks on a slow frame
    m.emissive.copy(a.emi).lerp(b.emi, w); m.emissiveIntensity = L(a.ei, b.ei) * dk; m.envMapIntensity = L(a.env, b.env) * dk;
    m.attenuationColor.copy(a.att).lerp(b.att, w);
    if (mobile0) { // cheap tier: no transmission, half-metal, own colour as a floor of emissive light
      m.transmission = 0; m.iridescence = 0; m.metalness = .45; m.roughness = Math.max(m.roughness, .16);
      m.color.multiplyScalar(1.4); m.envMapIntensity *= .85; m.emissive.setRGB(.03, .03, .034); m.emissiveIntensity = dk;
    }
  }

  /* ---------------- the world behind the M: gradient, one soft violet beam, contact shadow ---------------- */
  const gradeU = side => ({ [side + 'Top']: { value: new THREE.Color() }, [side + 'Bot']: { value: new THREE.Color() }, [side + 'Glow']: { value: new THREE.Color() }, [side + 'GP']: { value: new THREE.Vector2(.5, .5) } });
  const bgU = Object.assign({}, gradeU('a'), gradeU('b'), {
    uMix: { value: 0 }, uAsp: { value: 1.6 }, uTime: { value: 0 }, uCam: { value: new THREE.Vector2() },
    uSh: { value: new THREE.Vector3(.5, .3, .1) }, uShA: { value: 0 }, uShC: { value: new THREE.Color(.5, .5, .55) },
  });
  const bgMat = new THREE.ShaderMaterial({ uniforms: bgU, depthWrite: false, depthTest: false, fog: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,.99999,1.); }`,
    fragmentShader: `varying vec2 vUv;
      uniform vec3 aTop,aBot,aGlow,bTop,bBot,bGlow; uniform vec2 aGP,bGP; uniform float uMix,uAsp,uTime; uniform vec2 uCam; uniform vec3 uSh; uniform float uShA; uniform vec3 uShC;
      vec3 world(vec3 top,vec3 bot,vec3 glow,vec2 gp,vec2 uv){
        vec3 c=mix(bot,top,smoothstep(-.1,1.1,uv.y));
        vec2 p=(uv-gp-vec2(uCam.x*.02,0.))*vec2(uAsp,1.); vec2 dir=normalize(vec2(1.,-.9)), nrm=vec2(-dir.y,dir.x);
        float al=dot(p,dir), ac=dot(p,nrm)+.03*sin(al*2.3+uTime*.1)+.025*sin(uTime*.06);
        float w=.2+.09*al, bm=exp(-ac*ac/(w*w))*smoothstep(-1.7,-.3,al)*(1.-smoothstep(.5,1.9,al));
        vec3 hz=mix(glow*.3,vec3(.34,.34,.36),smoothstep(-.7,1.,al));
        return c+hz*bm*.2+glow*exp(-ac*ac/(w*w*10.))*.02;
      }
      void main(){
        vec2 uv=vUv;
        vec3 c=mix(world(aTop,aBot,aGlow,aGP,uv),world(bTop,bBot,bGlow,bGP,uv),uMix);
        vec2 sd=(uv-uSh.xy)*vec2(uAsp,1.); sd.y*=3.2; float cs=exp(-dot(sd,sd)/(uSh.z*uSh.z));
        c*=1.-uShA*cs; c+=uShC*uShA*exp(-dot(sd,sd)/(uSh.z*uSh.z*.18))*.045;   // dark contact shadow with a faint tinted glow at its core
        gl_FragColor=vec4(c,0.);
      }` });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat); bg.frustumCulled = false; bg.renderOrder = -100; scene.add(bg);

  /* ---------------- product screens on one ring (work) ---------------- */
  const WORK = []; /* the product ring is now a DOM accordion with the new screens */
  const CPI = mobile0 ? 1 : 2, NC = WORK.length * CPI;
  const cardsG = new THREE.Group(); rig.add(cardsG);
  const cardFog = { value: new THREE.Vector4(.004, .004, .005, 14) }, bgTime = { value: 0 };
  const tl8 = new THREE.TextureLoader();
  const cardSets = WORK.map(([n, ar]) => {
    const tex = tl8.load(`assets/work/${n}.jpg`); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const h = ar < 1 ? 1.7 : 1.15, w = h * ar;
    const m = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, uAsp: { value: w / h }, uFog: cardFog, uTime: bgTime }, side: THREE.DoubleSide, alphaToCoverage: !mobile0,
      vertexShader: `varying vec2 vUv; varying float vF,vD; void main(){ vUv=uv; mat4 mm=modelViewMatrix*instanceMatrix; vec4 mv=mm*vec4(position,1.);
        vec3 n=normalize(mat3(mm)*vec3(0.,0.,1.)); vF=abs(dot(n,normalize(-mv.xyz))); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D map; uniform float uAsp,uTime; uniform vec4 uFog; varying vec2 vUv; varying float vF,vD;
        void main(){ vec2 p=(vUv-.5)*vec2(uAsp,1.); float rr=.05; vec2 hs=vec2(uAsp,1.)*.5-rr; float r=length(max(abs(p)-hs,0.))-rr;
          float fw=fwidth(r)*1.2; float a=1.-smoothstep(-fw,fw,r); if(a<.02) discard;
          vec3 c=texture2D(map,vUv).rgb*1.15;
          c*=.55+.45*pow(vF,.6);
          c=mix(c,vec3(1.),smoothstep(-.012,0.,r)*.4);
          c=mix(c,uFog.rgb,smoothstep(uFog.a*.55,uFog.a*1.9,vD)*.75);
          gl_FragColor=vec4(c,a); }` });
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, h), m, CPI); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; cardsG.add(im);
    return im;
  });
  const CD = [];
  for (let g = 0; g < NC; g++) CD.push({ p: new V(), v: new V(), q: new THREE.Quaternion(), s: 0, wi: g % 5, k: .05 });
  const cq = new THREE.Quaternion(), ce = new THREE.Euler(), cpv = new V();
  let ringRot = 0;
  const CT = { p: new V(), q: new THREE.Quaternion(), s: 0 };
  function cardTarget(g, t, out) {
    const ang = (g - ringRot) / NC * 6.2832, R = 4.2, front = Math.max(0, Math.cos(ang));
    out.p.set(Math.sin(ang) * R, Math.sin(ang * 2 + t * .4) * .08, Math.cos(ang) * R - R * .55);
    ce.set(0, ang, 0); out.q.setFromEuler(ce); out.s = (1.35 + .5 * front * front) * (mobile0 ? 1.7 : 1);
    return out;
  }

  /* ---------------- shard -> screen: glass tiles ---------------- */
  const PL = [
    { sec: '#chain', card: '#chD', img: 'chain' }, { sec: '#connect', card: '#coD', img: 'connect' }, { sec: '#agent', card: '#agD', img: 'agent' }];
  const NT = mobile0 ? 40 : 160;
  const rnd32 = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const tileGeo = new THREE.BoxGeometry(1, 1, 1);
  const tileMats = [], tileMesh = [], tileData = [];
  PL.forEach((pl, i) => {
    const R = rnd32(1234 + i * 77), sh = shards[i], g = sh.geometry, pos = g.attributes.position, idx = g.index;
    const triN = idx ? idx.count / 3 : pos.count / 3, v3 = [new V(), new V(), new V()];
    const d = [];
    for (let k = 0; k < NT; k++) {
      const tr = Math.floor(R() * triN); for (let c = 0; c < 3; c++) v3[c].fromBufferAttribute(pos, idx ? idx.getX(tr * 3 + c) : tr * 3 + c);
      let a = R(), b = R(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
      const lp = new V().addScaledVector(v3[0], 1 - a - b).addScaledVector(v3[1], a).addScaledVector(v3[2], b);
      d.push({ lp, axis: new V(R() - .5, R() - .5, R() - .5).normalize(), om: (R() - .5) * 9, q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6.28, R() * 6.28, R() * 6.28)),
        rv: new V(R() - .5, R() - .5, R() - .5), R: .8 + R() * 2.6, dl: R(), sz: .9 + R() * 1.3, tri: R() > .5 ? 1 : 0, arc: (R() - .3) * 1.6, cell: 0 });
    }
    d.sort((p, q) => p.lp.x - q.lp.x);   // left tiles → left columns
    tileData.push(d);
    const iS = new THREE.InstancedBufferAttribute(new Float32Array(NT * 4), 4); iS.setUsage(THREE.DynamicDrawUsage);
    const iUV = new THREE.InstancedBufferAttribute(new Float32Array(NT * 4), 4);
    const geo = tileGeo.clone(); geo.setAttribute('iS', iS); geo.setAttribute('iUV', iUV);
    const tex = new THREE.TextureLoader().load(`assets/home/cards/${pl.img}.webp`, t => { t.needsUpdate = true; tileMats[i].userData.ok = true; tileMats[i].userData.ta = t.image.width / t.image.height; });
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.ShaderMaterial({ uniforms: { uFit: { value: new THREE.Vector2(1, 1) }, uTx: { value: 1 }, uMap: { value: tex }, uRim: { value: new THREE.Color().copy([new THREE.Color(1, .72, .22), new THREE.Color(.62, .5, 1), new THREE.Color(.2, .8, 1)][i]) } }, fog: false,
      vertexShader: `attribute vec4 iS; attribute vec4 iUV; varying vec3 vN; varying vec3 vV; varying vec2 vF; varying vec2 vT; varying vec4 vS; varying float vFront;
        void main(){ mat4 mm=modelViewMatrix*instanceMatrix; vec4 mv=mm*vec4(position,1.); vN=mat3(mm)*normal; vV=-mv.xyz; vF=uv; vT=iUV.xy+uv*iUV.zw; vS=iS; vFront=step(.5,normal.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uTx; uniform vec2 uFit; uniform vec3 uRim; varying vec3 vN; varying vec3 vV; varying vec2 vF; varying vec2 vT; varying vec4 vS; varying float vFront;
        void main(){
          float th=mix(1.,2.2,smoothstep(.55,.95,vS.y));
          if(vS.z>.5 && vF.x+vF.y>th) discard;
          vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 v=normalize(vV);
          float fr=pow(1.-clamp(dot(n,v),0.,1.),4.);
          vec3 h1=normalize(normalize(vec3(.5,.8,.7))+v), h2=normalize(normalize(vec3(-.8,.25,.55))+v);
          float s1=pow(max(dot(n,h1),0.),70.), s2=pow(max(dot(n,h2),0.),50.);
          vec3 glass=vec3(.008)+vec3(1.)*(s1*.7+s2*.4)*(.3+.7*fr)+uRim*fr*.3+uRim*.008;
          float ed=min(min(vF.x,1.-vF.x),min(vF.y,1.-vF.y)); float bev=(1.-smoothstep(0.,.1,ed))*(1.-smoothstep(.55,.95,vS.y));
          glass+=(vec3(.8,.85,1.)*.5+uRim*.35)*bev*(.35+.65*s1+.4*fr);   // thickness: bevelled edges catch the light
          glass+=(1.-vFront)*(vec3(.55,.6,.8)*(s1+s2)+uRim*.12)*(1.-smoothstep(.55,.95,vS.y));
          vec2 tuv=.5+(vT-.5)*uFit; vec4 t=texture2D(uMap,tuv);
          float m=smoothstep(.5,1.,vS.y)*vFront*step(max(abs(tuv.x-.5),abs(tuv.y-.5)),.5);
          if(m>.5 && t.a<.5) discard;
          gl_FragColor=vec4(mix(glass,t.rgb,m*uTx),0.);
        }` });
    const im = new THREE.InstancedMesh(geo, m, NT); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.visible = false; scene.add(im);
    tileMats.push(m); tileMesh.push(im); m.userData.iS = iS; m.userData.iUV = iUV; m.userData.cols = 0;
  });
  /* ---------------- mass shatter: Voronoi obsidian fragments, one InstancedMesh ---------------- */
  const NFR = mobile0 ? 80 : 480, KV = 8, FCOL = [[1, .72, .22], [.62, .5, 1], [.2, .8, 1]];
  const frag = { n: 0, mesh: null, mat: null, d: [], hz: 0.1, lite: false };
  {
    const R = rnd32(777), TAUF = Math.PI * 2;
    const hull2 = pts => { pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const lo = [], up = []; for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
      for (let k = pts.length - 1; k >= 0; k--) { const p = pts[k]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
      up.pop(); lo.pop(); return lo.concat(up); };   // CCW convex hull
    const area = p => { let a = 0; for (let k = 0; k < p.length; k++) { const q = p[(k + 1) % p.length]; a += p[k][0] * q[1] - q[0] * p[k][1]; } return a / 2; };
    const inHull = (h, x, y) => { for (let k = 0; k < h.length; k++) { const a = h[k], b = h[(k + 1) % h.length]; if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false; } return true; };
    const clip = (P, T, si, sj, j) => {   // keep the side of the bisector that is closer to si; tags name the neighbour behind each edge
      const dx = sj[0] - si[0], dy = sj[1] - si[1], mx = (si[0] + sj[0]) / 2, my = (si[1] + sj[1]) / 2, f = p => (p[0] - mx) * dx + (p[1] - my) * dy;
      const OP = [], OT = [];
      for (let k = 0; k < P.length; k++) {
        const a = P[k], b = P[(k + 1) % P.length], t = T[k], fa = f(a), fb = f(b);
        if (fa <= 0) { OP.push(a); OT.push(t); if (fb > 0) { const u = fa / (fa - fb); OP.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); OT.push(j); } }
        else if (fb <= 0) { const u = fa / (fa - fb); OP.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); OT.push(t); }
      }
      return [OP, OT]; };
    const hulls = shards.map(s => { const pos = s.geometry.attributes.position, pts = []; for (let k = 0; k < pos.count; k++) pts.push([pos.getX(k), pos.getY(k)]); return hull2(pts); });
    const areas = hulls.map(h => Math.abs(area(h))), totA = areas.reduce((a, b) => a + b, 0);
    const all = [];
    shards.forEach((sh, i) => {
      const h = hulls[i], n = Math.max(6, Math.round(NFR * areas[i] / totA));
      const xs = h.map(p => p[0]), ys = h.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const sites = [];
      while (sites.length < n) {   // best-candidate blue noise: even but irregular chunks
        let best = null, bd = -1; const nc = 5 + Math.floor(R() * 5);
        for (let c = 0; c < nc; c++) { let x, y, g = 0; do { x = x0 + R() * (x1 - x0); y = y0 + R() * (y1 - y0); } while (!inHull(h, x, y) && ++g < 80);
          let md = 1e9; for (const q of sites) md = Math.min(md, (q[0] - x) ** 2 + (q[1] - y) ** 2); if (md > bd) { bd = md; best = [x, y]; } }
        sites.push(best);
      }
      const nCo = Math.max(2, Math.round(n / 12)), co = [sites[Math.floor(R() * n)]];   // coarse parents decide which cracks are the major ones
      while (co.length < nCo) { let bi = 0, bd = -1; sites.forEach((q, k) => { const d = Math.min(...co.map(c => (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2)); if (d > bd) { bd = d; bi = k; } }); co.push(sites[bi]); }
      const par = sites.map(q => { let bi = 0, bd = 1e9; co.forEach((c, k) => { const d = (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2; if (d < bd) { bd = d; bi = k; } }); return bi; });
      const cells = [];
      sites.forEach((si, a) => {
        let P = h.map(p => [p[0], p[1]]), T = h.map(() => -1);
        const order = sites.map((q, k) => k).filter(k => k !== a).sort((p, q) => ((sites[p][0] - si[0]) ** 2 + (sites[p][1] - si[1]) ** 2) - ((sites[q][0] - si[0]) ** 2 + (sites[q][1] - si[1]) ** 2));
        for (const j of order) {
          let mr = 0; for (const p of P) mr = Math.max(mr, (p[0] - si[0]) ** 2 + (p[1] - si[1]) ** 2);
          if ((sites[j][0] - si[0]) ** 2 + (sites[j][1] - si[1]) ** 2 > 4 * mr) break;
          [P, T] = clip(P, T, si, sites[j], j); if (P.length < 3) break;
        }
        if (P.length >= 3) cells.push({ a, P, T });
      });
      // crack map: r = edges between different coarse parents, g = every other internal edge
      const S = mobile0 ? 512 : 1024, pad = 6, md = Math.max(x1 - x0, y1 - y0), sc = (S - 2 * pad) / md;
      const cv = document.createElement('canvas'); cv.width = cv.height = S; const cx = cv.getContext('2d');
      cx.fillStyle = '#000'; cx.fillRect(0, 0, S, S); cx.globalCompositeOperation = 'lighter'; cx.lineCap = 'round'; cx.lineJoin = 'round';
      const px = p => [pad + (p[0] - x0) * sc, S - (pad + (p[1] - y0) * sc)];
      for (const pass of [0, 1]) { cx.strokeStyle = pass ? 'rgb(255,0,0)' : 'rgb(0,255,0)'; cx.lineWidth = pass ? (mobile0 ? 3.2 : 4.2) : (mobile0 ? 2 : 2.6);
        cx.beginPath(); for (const c of cells) for (let k = 0; k < c.P.length; k++) { const tg = c.T[k]; if (tg < 0) continue; const major = par[c.a] !== par[tg]; if (major !== !!pass) continue;
          const A = px(c.P[k]), B = px(c.P[(k + 1) % c.P.length]); cx.moveTo(A[0], A[1]); cx.lineTo(B[0], B[1]); }
        cx.stroke(); }
      const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
      const cu = mats[i].userData.cu; cu.uCM.value = tex; cu.uBB.value.set(x0, y0, sc / S, pad / S);
      for (const c of cells) {   // reduce to KV vertices (drop the vertex that changes the outline least), local coords around the centroid
        let P = c.P, T = c.T;
        const kt = (() => { const q = R(); return q < .2 ? 3 : q < .34 ? 4 : KV; })();   // some acute triangles / quads among the natural 4-7 sided cells
        while (P.length > Math.min(KV, kt)) { if (P.length <= 3) break; let bk = 0, ba = 1e9; for (let k = 0; k < P.length; k++) { const a = P[(k + P.length - 1) % P.length], b = P[k], d = P[(k + 1) % P.length]; const ar = Math.abs((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])); if (ar < ba) { ba = ar; bk = k; } }
          P = P.filter((q, k) => k !== bk); T = T.filter((q, k) => k !== bk); }
        let A2 = 0, gx = 0, gy = 0; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], cr = a[0] * b[1] - b[0] * a[1]; A2 += cr; gx += (a[0] + b[0]) * cr; gy += (a[1] + b[1]) * cr; }
        if (Math.abs(A2) < 1e-12) continue; gx /= 3 * A2; gy /= 3 * A2;
        const poly = P.map(q => [q[0] - gx, q[1] - gy]); let rad = 0; poly.forEach(q => rad = Math.max(rad, Math.hypot(q[0], q[1])));
        while (poly.length < KV) poly.push(poly[poly.length - 1]);
        all.push({ i, cx: gx, cy: gy, poly, rad });
      }
    });
    // shuffle so a reduced count (adaptive quality) thins every shard evenly
    for (let k = all.length - 1; k > 0; k--) { const j = Math.floor(R() * (k + 1)); [all[k], all[j]] = [all[j], all[k]]; }
    const N = all.length; frag.n = N;
    let hz = 0; shards.forEach(s => { const b = s.geometry.boundingBox; hz = Math.max(hz, (b.max.z - b.min.z) / 2); }); frag.hz = hz;
    const data = new Float32Array(KV * N * 4), aCol = new Float32Array(N * 3), aRnd = new Float32Array(N * 4);
    all.forEach((F, k) => {
      F.poly.forEach((q, v) => { data[(k * KV + v) * 4] = q[0]; data[(k * KV + v) * 4 + 1] = q[1]; data[(k * KV + v) * 4 + 2] = F.rad; });
      aCol.set(FCOL[F.i], k * 3); for (let c = 0; c < 4; c++) aRnd[k * 4 + c] = R();
      const hm = home[F.i], vx = hm.x + S0 * F.cx, vy = hm.y + S0 * F.cy, vl = Math.hypot(vx, vy) || 1;   // direction away from the crack centre (the middle of the M)
      let dx = vx / vl + (R() - .5) * 1.1, dy = vy / vl + (R() - .5) * 1.1; if (dy > 0) dy *= .4; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      const Rr = (.9 + 5.2 * Math.pow(R(), 1.5)) * (dy < 0 ? 1 : .5) * (mobile0 ? .5 : 1);
      F.hx = hm.x + S0 * F.cx; F.hy = hm.y + S0 * F.cy; F.hz = hm.z;
      F.dx = dx * Rr; F.dy = dy * Rr; F.dz = (R() - .3) * 2.2;
      F.ax = new V(R() - .5, R() - .5, R() - .5).normalize(); F.th = (R() - .5) * 15; F.sz = (.35 + 1.9 * Math.pow(R(), 2.6)) * (mobile0 ? 1.45 : 1); F.stx = R() < .38 ? 1.5 + R() * 1.6 : 1 + R() * .3;   /* big plates, small chips, long splinters */ F.dl = R(); F.dl2 = R(); F.sw = [1, -1, 1][F.i]; F.r1 = R();
      F.rs = F.rad * S0;
    });
    frag.d = all;
    const polyTex = new THREE.DataTexture(data, KV, N, THREE.RGBAFormat, THREE.FloatType); polyTex.minFilter = polyTex.magFilter = THREE.NearestFilter; polyTex.needsUpdate = true;
    // geometry: polygon prism with a chamfer on both faces: cap / bevel / wall / bevel / cap
    const rings = [[.9, 1], [1, .6], [1, -.6], [.9, -1]], pos = [], typ = [], tri = (a, b, c, t) => { for (const q of [a, b, c]) { pos.push(q[0], q[1], q[2]); typ.push(t); } };
    const vtx = (k, r) => [k % KV, rings[r][0], rings[r][1]];
    for (let k = 1; k < KV - 1; k++) { tri(vtx(0, 0), vtx(k, 0), vtx(k + 1, 0), 0); tri(vtx(0, 3), vtx(k + 1, 3), vtx(k, 3), 0); }
    for (let k = 0; k < KV; k++) { const kn = k + 1;
      tri(vtx(k, 1), vtx(kn, 1), vtx(kn, 0), 1); tri(vtx(k, 1), vtx(kn, 0), vtx(k, 0), 1);          // top chamfer
      tri(vtx(k, 2), vtx(kn, 2), vtx(kn, 1), 2); tri(vtx(k, 2), vtx(kn, 1), vtx(k, 1), 2);          // wall
      tri(vtx(k, 3), vtx(kn, 3), vtx(kn, 2), 1); tri(vtx(k, 3), vtx(kn, 2), vtx(k, 2), 1); }        // bottom chamfer
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aType', new THREE.Float32BufferAttribute(typ, 1));
    geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(aCol, 3)); geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(aRnd, 4));
    const fm = new THREE.MeshPhysicalMaterial({ color: 0x050506, metalness: .3, roughness: .05, clearcoat: 1, clearcoatRoughness: .015, envMapIntensity: 2, flatShading: true, side: THREE.DoubleSide });
    const fu = { uPoly: { value: polyTex }, uHz: { value: hz }, uGap: { value: .985 }, uThk: { value: .85 }, uGl: { value: 0 }, uRimI: { value: .5 }, uBody: { value: 1 }, uTime: { value: 0 }, uCapF: { value: .7 }, uColW: { value: 1 } };
    fm.userData.fu = fu; fm.customProgramCacheKey = () => 'fragR';
    fm.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, fu);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        uniform sampler2D uPoly; uniform float uHz,uGap,uThk; attribute float aType; attribute vec3 aCol; attribute vec4 aRnd; varying float vType; varying vec3 vCol; varying vec4 vRnd;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 pc=texelFetch(uPoly,ivec2(int(position.x+.5),gl_InstanceID),0); float fl=clamp((.85-uThk)/.4,0.,1.); float hh=mix(uHz*.85,min(uHz*.85,pc.z*(.15+.1*aRnd.w)),fl); transformed=vec3(pc.xy*position.y*uGap,position.z*hh); vType=aType; vCol=aCol; vRnd=aRnd; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying float vType; varying vec3 vCol; varying vec4 vRnd; uniform float uGl,uRimI,uBody,uTime,uCapF,uColW;`)
        .replace('#include <opaque_fragment>', `
        { vec3 nv=normalize(normal), vv=normalize(vViewPosition); float nd=1.-clamp(dot(nv,vv),0.,1.), fr=pow(nd,3.8);
          float bev=step(.5,vType)*step(vType,1.5);                                                  // chamfer faces catch the glint
          float tw=.5+.5*sin(uTime*(1.6+vRnd.y*3.)+vRnd.x*40.);
          float sh1=pow(max(dot(nv,normalize(vec3(.5,.8,.6))),0.),38.)*2.2+pow(max(dot(nv,normalize(vec3(-.8,.2,.55))),0.),60.)*1.7+pow(max(dot(nv,normalize(vec3(.1,-.7,.7))),0.),48.)*1.1;
          outgoingLight+=mix(vec3(1.),vCol,.5*uColW)*sh1*(.5+.5*vRnd.z);                          // crisp specular glints as the sliver spins
          outgoingLight+=mix(vec3(1.),vCol*1.5,uColW)*bev*(.25+.75*tw)*.5*(.3+uColW);             // thin bright edge, platform colour once regrouped
          vec3 gl=mix(vec3(1.),vCol,.3*uColW); outgoingLight+=gl*bev*uGl*(.4+.6*tw)*.7;
          outgoingLight+=vCol*fr*uRimI*(.5+.5*bev)*uColW;
          float lm=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)); if(lm>uCapF) outgoingLight*=(uCapF+(1.-exp(-(lm-uCapF)*2.2))*.7*uCapF)/lm; }
        outgoingLight*=uBody;
        #include <opaque_fragment>`);
    };
    const im = new THREE.InstancedMesh(geo, fm, N); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.visible = false; rig.add(im);
    frag.mesh = im; frag.mat = fm;
  }
  const lyRect = el => { let x = 0, y = 0; for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y, w: el.offsetWidth, h: el.offsetHeight }; };   // layout box, ignores transforms
  const cardEls = [null, null, null], asm = [0, 0, 0], asmW = [-1, -1, -1], brk = [false, false, false];

  /* ---------------- orbit: the three shards circle once and dock into a slim halo ---------------- */
  const orbM = shards.map((s, i) => { const m = new THREE.Mesh(s.geometry, mats[i]); m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
  const ringU = { uAng: { value: new THREE.Vector3() }, uBase: { value: new THREE.Vector3() }, uTr: { value: 0 }, uTrL: { value: 1 }, uFill: { value: 0 }, uA: { value: 0 }, uBase0: { value: .03 },
    c0: { value: new THREE.Color(1, .78, .42) }, c1: { value: new THREE.Color(.74, .64, 1) }, c2: { value: new THREE.Color(.42, .86, 1) } };
  const ringM = new THREE.Mesh(new THREE.RingGeometry(.989, 1, mobile0 ? 96 : 192, 1), new THREE.ShaderMaterial({ uniforms: ringU, transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vP; uniform vec3 uAng,uBase,c0,c1,c2; uniform float uTr,uTrL,uFill,uA,uBase0;
      const float TAU=6.2831853;
      float behind(float a,float th){ return mod(a-th,TAU); }
      float near(float a,float th){ return abs(mod(a-th+3.14159265,TAU)-3.14159265); }
      void main(){ float th=atan(vP.y,vP.x); vec3 col=vec3(0.); float al=uBase0;
        for(int i=0;i<3;i++){ float an=i==0?uAng.x:(i==1?uAng.y:uAng.z), bs=i==0?uBase.x:(i==1?uBase.y:uBase.z); vec3 cc=i==0?c0:(i==1?c1:c2);
          float d=behind(an,th); float tr=smoothstep(uTrL,0.,d); tr*=tr*uTr;
          float fl=(1.-smoothstep(uFill*.45,uFill,near(bs,th)))*step(.001,uFill);
          float a=max(tr,fl*.9); col+=cc*a; al=max(al,a); }
        gl_FragColor=vec4(col*1.7+vec3(.2)*al,clamp(al,0.,1.)*uA); }` }));
  ringM.visible = false; ringM.frustumCulled = false; ringM.renderOrder = 9; scene.add(ringM);
  /* pick row extras: a coloured glow pool and a faint mirrored reflection under each parked shard */
  const ONE = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide };
  const poolM = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial(Object.assign({ uniforms: { uC: { value: new THREE.Color(RIM[i].r, RIM[i].g, RIM[i].b) }, uA: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vUv; uniform vec3 uC; uniform float uA; void main(){ vec2 p=(vUv-.5)*2.; float d=length(p); float g=exp(-d*d*3.6)*.55+exp(-d*d*14.)*.45+exp(-pow((d-.6)/.09,2.))*.12; g*=smoothstep(1.,.72,d); gl_FragColor=vec4(uC*g*uA,1.); }' }, ONE)));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 1; scene.add(m); return m; });
  const reflM = mobile0 ? [] : shards.map((sh, i) => { const m = new THREE.Mesh(sh.geometry, new THREE.ShaderMaterial(Object.assign({ uniforms: { uC: { value: new THREE.Color(RIM[i].r, RIM[i].g, RIM[i].b) }, uA: { value: 0 }, uFl: { value: 0 }, uFade: { value: 1 } },
      vertexShader: 'varying float vD; varying vec3 vN; varying vec3 vV; uniform float uFl; void main(){ vec4 wp=modelMatrix*vec4(position,1.); vD=max(wp.y-uFl,0.); wp.y=2.*uFl-wp.y; vN=normalize(mat3(modelMatrix)*normal); vN.y=-vN.y; vV=normalize(cameraPosition-wp.xyz); gl_Position=projectionMatrix*viewMatrix*wp; }',
      fragmentShader: 'varying float vD; varying vec3 vN; varying vec3 vV; uniform vec3 uC; uniform float uA,uFade; void main(){ float f=exp(-clamp(vD/uFade,0.,8.)*3.2); float e=.25+.75*pow(clamp(1.-abs(dot(normalize(vN),normalize(vV))),0.,1.),1.3); gl_FragColor=vec4(mix(uC,vec3(1.),.25)*f*e*uA,1.); }' }, ONE)));
    m.matrixAutoUpdate = false; m.visible = false; m.frustumCulled = false; m.renderOrder = 0; scene.add(m); return m; });
  const oQ = new THREE.Quaternion(), oQ2 = new THREE.Quaternion(), oX = new V(), oY = new V(), oC = new V(), oR = new V(), oAx = new V(1, 0, 0);
  function orbitStep(y, t, dtn) {
    const m = secs['#modules'];
    orb.q = 0;
    if (reduce || !m || !intro.done) { orbM.forEach(o => o.visible = false); ringM.visible = false; orb.vis = 0; return; }
    const q = clamp((y - (m.T - vh * .35)) / (vh * 1.25)); orb.q = q;
    if (q <= 0 || q >= 1) { orbM.forEach(o => o.visible = false); ringM.visible = false; orb.vis = 0; orb.docked = false; return; }
    const ins = sm(clamp(q / .12)), spinP = eio(clamp((q - .06) / .62)), dock = sm(clamp((q - .66) / .16)), fade = 1 - sm(clamp((q - .7) / .16));
    orb.vis = ins * (1 - dock) * fade * .55;
    if (dock > .5 && !orb.docked) { orb.docked = true; flash = Math.max(flash, .14); } if (dock < .3) orb.docked = false;
    const fwd = camera.getWorldDirection(tFw), dP = tC.set(sm8.tx, sm8.ty, sm8.tz).sub(camera.position).dot(fwd), wpp = 2 * dP * Math.tan(camera.fov * Math.PI / 360) / vh;
    const Rpx = mobile ? Math.min(vw * .3, vh * .17) : Math.min(vw * .15, vh * .24), cx = vw * (mobile ? .5 : .74);
    const cy = Math.max(m.T + m.H * .3 - y + Rpx * .75 + 24, vh * .5);   // always below the heading band (top 30% of #modules)
    if (cy > vh + Rpx) { orbM.forEach(o => o.visible = false); ringM.visible = false; orb.vis = 0; return; }
    tR.set(cx / vw * 2 - 1, -(cy / vh) * 2 + 1, .5).unproject(camera).sub(camera.position).normalize();
    oC.copy(camera.position).addScaledVector(tR, dP / tR.dot(fwd));
    const Rw = Rpx * wpp * (1 + .012 * Math.sin(t * 1.3));
    oQ.copy(camera.quaternion).multiply(oQ2.setFromAxisAngle(oAx, .95));
    oX.set(1, 0, 0).applyQuaternion(oQ); oY.set(0, 1, 0).applyQuaternion(oQ);
    const want = (mobile ? 38 : 84) * wpp;
    for (let i = 0; i < 3; i++) {
      const base = i * TAU / 3 + 1.1, a = base + TAU * spinP, o = orbM[i], r0 = shards[i].geometry.boundingSphere.radius * S0;
      const vis = Math.max(ins * (1 - dock * .94) * fade * .8, 0);
      o.visible = vis > .003;
      o.position.copy(oC).addScaledVector(oX, Math.cos(a) * Rw).addScaledVector(oY, Math.sin(a) * Rw);
      o.quaternion.copy(camera.quaternion).multiply(oQ2.setFromEuler(eu.set(.22 + .28 * Math.sin(a + i), .55 * Math.sin(a * 1.0 + i * 2.1) + .35, .3 * Math.sin(a * .7) + (1 - ins) * 2.4)));
      o.scale.setScalar(Math.max(1e-4, S0 * want / r0 * vis));
      ringU.uAng.value.setComponent(i, ((a % TAU) + TAU) % TAU); ringU.uBase.value.setComponent(i, ((base + TAU * spinP) % TAU + TAU) % TAU);
    }
    ringM.visible = true; ringM.position.copy(oC); ringM.quaternion.copy(oQ); ringM.scale.setScalar(Rw);
    ringU.uTr.value = sm(clamp((q - .07) / .1)) * (1 - dock); ringU.uTrL.value = 1.05 + 1.2 * Math.sin(Math.PI * clamp((q - .06) / .62));
    ringU.uFill.value = dock * .8; ringU.uA.value = sm(clamp(q / .08)) * fade * .42; ringU.uBase0.value = .035 * sm(clamp((q - .04) / .1));
  }

  /* ---------------- post: bright pass + composite ---------------- */
  const quadGeo = new THREE.BufferGeometry();
  quadGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  quadGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const qScene = new THREE.Scene(), qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(quadGeo); quad.frustumCulled = false; qScene.add(quad);
  const brightMat = new THREE.ShaderMaterial({ uniforms: { tS: { value: null }, uPx: { value: new THREE.Vector2() } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D tS; uniform vec2 uPx; varying vec2 vUv;
      vec3 sn(vec3 c){ return (any(isnan(c))||any(isinf(c))) ? vec3(0.) : clamp(c,0.,24.); }   // a NaN/Inf scene pixel (grazing specular, half-float overflow) must never reach the blur: it spread into black square blocks
      vec3 b(vec2 o){ vec3 c=sn(texture2D(tS,vUv+o*uPx).rgb); float l=max(c.r,max(c.g,c.b)); return c*smoothstep(.85,2.2,l); }
      void main(){ vec3 c=b(vec2(-1.5,-1.5))+b(vec2(1.5,-1.5))+b(vec2(-1.5,1.5))+b(vec2(1.5,1.5))+b(vec2(0.)) ; gl_FragColor=vec4(c*.2,1.); }` });
  const pU = { tS: { value: null }, tB: { value: null }, uBPx: { value: new THREE.Vector2() }, uBloom: { value: .8 }, uFlash: { value: 0 }, uMix: { value: 0 },
    aTint: { value: new V(1, 1, 1) }, bTint: { value: new V(1, 1, 1) }, aVig: { value: .5 }, bVig: { value: .5 }, uVel: { value: 0 }, uGl: { value: new THREE.Vector2(-1, 0) }, uPx: { value: new THREE.Vector2() }, uDof: { value: 0 }, uCA: { value: 0 }, uPxR: { value: 6 }, uShock: { value: new THREE.Vector4(.5, .5, 0, 0) } };
  const postMat = new THREE.ShaderMaterial({ uniforms: pU,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D tS,tB; uniform vec2 uBPx,uPx; uniform float uBloom,uFlash,uMix,aVig,bVig,uVel,uDof,uCA,uPxR; uniform vec4 uShock; uniform vec2 uGl; uniform vec3 aTint,bTint; varying vec2 vUv;
      ${GLSL_NOISE}
      vec3 sn(vec3 c){ return (any(isnan(c))||any(isinf(c))) ? vec3(0.) : clamp(c,0.,24.); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      vec3 toSRGB(vec3 c){ return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
      void main(){
        vec2 uv=vUv;
        if(uShock.w>.002){ vec2 dd=(uv-uShock.xy)*vec2(uPx.y/uPx.x,1.); float r2=length(dd); float q2=(r2-uShock.z)/.07; float w2=exp(-q2*q2); uv+=dd/max(r2,1e-3)*vec2(uPx.x/uPx.y,1.)*w2*uShock.w*.011; }   // soft refractive heat ripple, nothing drawn
        vec4 s0=texture2D(tS,uv); s0.a=(isnan(s0.a)||isinf(s0.a))?0.:clamp(s0.a,0.,1.); vec3 col=sn(s0.rgb);
        if(uCA>0.){ vec2 d=uv-.5; vec2 o=d*uCA*(.35+dot(d,d)*3.); col.r=sn(texture2D(tS,uv+o).rgb).r; col.b=sn(texture2D(tS,uv-o).rgb).b; }   // faint radial dispersion, strongest at the edges
        if(uDof>0.){ vec2 px=uPx*4.; float coc=max(max(s0.a,texture2D(tS,uv+vec2(px.x,0.)).a),max(max(texture2D(tS,uv-vec2(px.x,0.)).a,texture2D(tS,uv+vec2(0.,px.y)).a),texture2D(tS,uv-vec2(0.,px.y)).a));
          coc=clamp(coc-.04,0.,1.)*uDof;
          if(coc>.02){ vec3 acc=col; float ws=1.; for(int i=0;i<14;i++){ float a=float(i)*2.39996; float r=sqrt((float(i)+.5)/14.)*coc*uPxR; acc+=sn(texture2D(tS,uv+vec2(cos(a),sin(a))*r*uPx).rgb); ws+=1.; } col=mix(col,acc/ws,.85); } }   // far shards go soft during the split
        if(uBloom>0.){ vec3 bb=vec3(0.); for(int i=0;i<12;i++){ float a=float(i)*.5236; vec2 o=vec2(cos(a),sin(a))*uBPx*(.9+mod(float(i),3.)*.9); o.y*=1.+abs(uVel)*1.1; o.y+=uVel*uBPx.y*1.2; bb+=sn(texture2D(tB,uv+o).rgb); }
          bb+=sn(texture2D(tB,uv).rgb)*2.; col+=bb/14.*uBloom*1.9; }
        col*=mix(aTint,bTint,uMix);
        if(uGl.y>.001){ float gs=uv.x*.72+uv.y*.52-(uGl.x*1.5-.1); col+=vec3(exp(-gs*gs*70.))*uGl.y*.03; }
        col=aces(col);
        vec2 vd=(uv-.5)*vec2(1.1,1.); float vg=smoothstep(.25,1.05,length(vd))*mix(aVig,bVig,uMix);
        col*=1.-vg;
        col=toSRGB(col);
        col+=(h21(uv*vec2(1733.,977.))-.5)*.014;   // static dither only, stops banding in the dark gradient
        col+=uFlash*vec3(.9,.95,1.);
        gl_FragColor=vec4(col,1.);
      }` });

  /* ---------------- grades (section worlds) ---------------- */
  const GR = {   // neutral graphite worlds; a whisper of the platform colour in the glow only
    pearl: { top: 0x151515, bot: 0x0b0b0c, glow: 0x8c8c8c, gp: [.62, .62], tint: [1, 1, 1], vig: .5, fog: 0x0b0b0c },
    desk: { top: 0x141414, bot: 0x0b0b0c, glow: 0x7e7e7e, gp: [.3, .7], tint: [1, 1, 1], vig: .55, fog: 0x0b0b0c },
    ind: { top: 0x141414, bot: 0x0b0b0c, glow: 0x828282, gp: [.5, .55], tint: [1, 1, 1], vig: .6, fog: 0x0b0b0c },
    gold: { top: 0x141413, bot: 0x0b0b0c, glow: 0x8a7d62, gp: [.58, .6], tint: [1.01, 1, .98], vig: .65, fog: 0x0b0b0c },
    violet: { top: 0x151515, bot: 0x0b0b0c, glow: 0x7e7a88, gp: [.42, .6], tint: [1, 1, 1], vig: .6, fog: 0x0b0b0c },
    cyan: { top: 0x141414, bot: 0x0b0b0c, glow: 0x74787c, gp: [.5, .6], tint: [1, 1, 1], vig: .65, fog: 0x0b0b0c },
    end: { top: 0x151515, bot: 0x0b0b0c, glow: 0x8c8c8c, gp: [.5, .55], tint: [1, 1, 1], vig: .55, fog: 0x0b0b0c },
  };
  for (const k in GR) { const g = GR[k]; g.cTop = C(g.top); g.cBot = C(g.bot); g.cGlow = C(g.glow); g.cFog = C(g.fog); }
  function setGrade(side, g) {
    bgU[side + 'Top'].value.copy(g.cTop); bgU[side + 'Bot'].value.copy(g.cBot); bgU[side + 'Glow'].value.copy(g.cGlow);
    bgU[side + 'GP'].value.set(g.gp[0], g.gp[1]);
    pU[side + 'Tint'].value.set(...g.tint); pU[side + 'Vig'].value = g.vig;
  }

  /* ---------------- states (one per scroll key) ---------------- */
  const TAU = Math.PI * 2;
  const D = { lay: 'M', f: -1, az: 0, el: .1, roll: 0, sx: .5, sy: .5, fw: .4, fh: .6, span: 5.6, spanH: 2.6, w: [0, 0, 0], g: 'desk', dim: 1, sh: 0, ir: 0, cards: 0 };
  const ST8 = {
    load: { az: .2, el: .06, sx: .5, sy: .46, fw: .34, fh: .3, g: 'pearl', ir: 1, m: { fw: .6, fh: .22, sy: .42 } },
    hero: { az: -.5, el: .2, sx: .68, sy: .6, fw: .5, fh: .5, g: 'pearl', ir: 1, sh: .5, m: { sx: .5, sy: .47, fw: .88, fh: .3 } },
    hero2: { az: -.1, el: .16, sx: .7, sy: .62, fw: .5, fh: .5, g: 'pearl', ir: .8, sh: .4, dim: .6, m: { sx: .5, sy: .47, fw: .88, fh: .3 } },
    strip: { az: -.2, el: .12, sx: .86, sy: .28, fw: .3, fh: .3, g: 'pearl', ir: .6, sh: 0, dim: .5, m: { sx: .5, sy: .2, fw: .5, fh: .2 } },
    how0: { az: .5, el: .1, sx: .8, sy: .5, fw: .5, fh: .6, g: 'desk', ir: .5, dim: .08, m: { sx: .5, sy: .5, fw: .9 } },
    how1: { az: 1.5, el: .12, sx: .8, sy: .5, fw: .5, fh: .6, g: 'desk', ir: .5, dim: .08, m: { sx: .5, sy: .5, fw: .9 } },
    film0: { az: .9, el: .1, sx: .5, sy: .8, fw: .32, fh: .3, g: 'ind', ir: .6, dim: .9, m: { sy: .78, fw: .62 } },
    film1: { below: 1, lay: 'M', az: .2, el: .14, sx: .5, sy: .45, fw: .46, fh: .5, g: 'ind', ir: 1, m: { sy: .4, fw: .85 } },
    shatter: { below: 1, lay: 'M', burst: true, az: -.3, el: .1, roll: .05, sx: .5, sy: .66, fw: .84, fh: .7, span: 12.6, spanH: 5, g: 'ind', w: [.6, .6, .6], ir: .4, m: { fw: 1.2, sy: .66 } },
    split: { lay: 'split', az: 0, el: .06, sx: .5, sy: .68, fw: .86, fh: .5, span: 12.6, spanH: 3.6, g: 'ind', w: [1, 1, 1], ir: 0, m: { fw: 1.3, sy: .68 } },
    chainA: { lay: 'F0', f: 0, az: .55, el: .14, sx: .72, sy: .5, fw: .5, fh: .62, span: 3.6, spanH: 3.4, g: 'gold', w: [1, 1, 1], m: { sx: .5, sy: .13, fw: .4, fh: .2, dim: .45 } },
    chainB: { lay: 'F0', f: 0, az: .55, el: .14, sx: .72, sy: .5, fw: .5, fh: .62, span: 3.6, spanH: 3.4, g: 'gold', w: [1, 1, 1], m: { sx: .5, sy: .13, fw: .4, fh: .2, dim: .45 } },
    connectA: { lay: 'F1', f: 1, az: .15, el: .1, sx: .72, sy: .5, fw: .5, fh: .62, span: 3.6, spanH: 3.4, g: 'violet', w: [1, 1, 1], m: { sx: .5, sy: .13, fw: .4, fh: .2, dim: .45 } },
    connectB: { lay: 'F1', f: 1, az: .15, el: .1, sx: .72, sy: .5, fw: .5, fh: .62, span: 3.6, spanH: 3.4, g: 'violet', w: [1, 1, 1], m: { sx: .5, sy: .13, fw: .4, fh: .2, dim: .45 } },
    agentA: { lay: 'F2', f: 2, az: -.35, el: .16, sx: .72, sy: .5, fw: .5, fh: .62, span: 3.6, spanH: 3.4, g: 'cyan', w: [1, 1, 1], m: { sx: .5, sy: .13, fw: .4, fh: .2, dim: .45 } },
    agentB: { lay: 'F2', f: 2, az: -.35, el: .16, sx: .72, sy: .5, fw: .5, fh: .62, span: 3.6, spanH: 3.4, g: 'cyan', w: [1, 1, 1], m: { sx: .5, sy: .13, fw: .4, fh: .2, dim: .45 } },
    modules: { lay: 'gone', az: 0, el: .06, sx: .5, sy: .3, fw: .86, fh: .5, span: 12.6, spanH: 3.6, g: 'cyan', w: [1, 1, 1], dim: .2, m: { fw: 1.3 } },
    proof: { lay: 'gone', az: .3, el: .1, sx: .5, sy: .3, fw: .86, fh: .5, span: 12.6, spanH: 3.6, g: 'ind', w: [1, 1, 1], dim: .2, m: { fw: 1.3 } },
    work0: { lay: 'gone', az: 0, el: .06, sx: .68, sy: .52, fw: .66, fh: .8, span: 10, spanH: 6.5, g: 'ind', w: [1, 1, 1], dim: .3, cards: 0, m: { sx: .5, sy: .72, fw: 1.7, fh: .5 } },
    work1: { lay: 'gone', az: 0, el: .06, sx: .68, sy: .52, fw: .66, fh: .8, span: 10, spanH: 6.5, g: 'ind', w: [1, 1, 1], dim: .3, cards: 0, m: { sx: .5, sy: .72, fw: 1.7, fh: .5 } },
    join: { lay: 'gone', az: .6, el: .1, sx: .5, sy: .3, fw: .86, fh: .5, span: 12.6, spanH: 3.6, g: 'ind', w: [1, 1, 1], dim: .2, m: { fw: 1.3 } },
    end0: { az: 1.4, el: .22, sy: .4, fw: .3, fh: .32, g: 'end', ir: 1, sh: .3, w: [0, 0, 0], dim: .6, m: { sy: .32, fw: .6, fh: .22 } },
    end1: { az: 0, el: .1, sy: .36, fw: .36, fh: .38, g: 'end', ir: 1, sh: .5, w: [0, 0, 0], m: { sy: .3, fw: .74, fh: .24 } },
    end2: { az: -.12, el: .12, sy: .36, fw: .36, fh: .38, g: 'end', ir: 1, sh: .5, w: [0, 0, 0], m: { sy: .3, fw: .74, fh: .24 } },
  };
  // [section, scroll fraction inside it, state, hold at both ends of the segment leading here]
  const KEYS = [
    ['#top', 0, 'hero'], ['#top', 1, 'hero2', 0],
    ['#strip', 0, 'strip', 0], ['#strip', 1, 'strip', 0],
    ['#how', 0, 'how0'], ['#how', 1, 'how1', 0],
    ['#film', 0, 'join', 0], ['#film', .9, 'join', 0],
    ['#chain', 0, 'chainA', .3], ['#chain', .2, 'chainB', 0], ['#chain', 1, 'chainB', .1],
    ['#connect', 0, 'connectA', .1], ['#connect', .2, 'connectB', 0], ['#connect', 1, 'connectB', .1],
    ['#agent', 0, 'agentA', .1], ['#agent', .2, 'agentB', 0], ['#agent', .8, 'agentB', 0], ['#agent', 1, 'modules', 0],
    ['#work', 0, 'work0'], ['#work', 1, 'work1', 0],
    ['#end', -.6, 'join', 0], ['#end', -.05, 'end0', 0], ['#end', .4, 'end0', 0], ['#end', .74, 'end1', 0], ['#end', 1, 'end2', 0],
  ];
  let mobile = innerWidth <= 760;
  const stateOf = name => { const o = Object.assign({}, D, ST8[name], mobile && ST8[name].m ? ST8[name].m : {}); if (mobile && o.dim < .4) o.dim = .4; return o; };
  let keyPos = [], keyState = [], secs = {};

  /* layouts: per shard position (world, M centred on the origin), euler and scale */
  const SPREAD = [[-4.4, 1.4, 1.2], [.2, -3, .6], [4.4, 1.7, 1.4]];
  const SPLIT = [[-5, -.2, .3], [0, -1.3, -.3], [5, -.3, .4]];
  const SHAT = [[-6, .2, 2], [.6, -2.4, -4], [6.4, -.9, 2.5]], SHR = [[2.4, 1.6, .8], [-1.8, 2.6, -1.2], [1.4, -2.2, 2]];
  const FAR = [[-10, 3.5, -17], [10.5, -2.5, -19], [3.5, 5.5, -22]];
  const lay = { p: [new V(), new V(), new V()], r: [new V(), new V(), new V()], s: [1, 1, 1] };
  function layout(name, t, o) {
    for (let i = 0; i < 3; i++) {
      const p = o.p[i], r = o.r[i]; let s = 1;
      if (name === 'M') { p.copy(home[i]); r.set(0, 0, 0); }
      else if (name === 'splitS') { p.set(...SPLIT[i]).multiplyScalar(.55); r.set(.1, t * .25 + i, 0); s = .6; }
      else if (name === 'split' && rowOK) { p.copy(rowP[i]); p.y += (pk.bob[i] + pk.lift[i]) / pk.ppu; r.set(pk.pitch[i], pk.yaw[i], pk.roll[i]); s = rowS[i]; }   // same size, synced swing with a phase offset: the three read as one family
      else if (name === 'split') { p.set(...SPLIT[i]); r.set(.12 + Math.sin(t * .4 + i) * .08, Math.sin(t * .3 + i * 2) * .5 + i * .3, Math.sin(t * .27 + i) * .05); s = 1.2; }
      else if (name === 'shatter') { p.set(...SHAT[i]); r.set(SHR[i][0] + t * .3, SHR[i][1] + t * .25, SHR[i][2]); s = 1.3; }
      else if (name === 'gone') { p.set(...FAR[i]); r.set(t * .1 + i, t * .13, i); s = .01; }
      else if (name === 'spread') { p.copy(home[i]).add(new V(...SPREAD[i])); r.set(Math.sin(t * .5 + i) * .3 + i * .7, t * .22 + i, Math.cos(t * .4 + i) * .2); s = 1.05; }
      else if (name[0] === 'F') {
        const fi = +name[1];
        if (i === fi) { const sc = lastY * .0011; p.set(0, 0, 0); r.set(.12 + Math.sin(sc * .9) * .08 + Math.sin(t * .4) * .015, sc * .5 + Math.sin(t * .3) * .04, Math.sin(sc * .7) * .05); s = 1.45; }   // pose follows scroll, so the same scroll = the same pose
        else { const k = (i - fi + 3) % 3; p.set(...FAR[k]); r.set(t * .1 + i, t * .13, i); }
      }
      o.s[i] = s;
    }
    return o;
  }
  // split state: each shard parks above its own name in the Chain / Connect / Agent row (right of it on mobile), read live from the DOM
  const rowP = [new V(), new V(), new V()], rowS = [.4, .4, .4]; let rowOK = false, rowEls = null, rowSeen = false;
  /* pick row state: hover / focus per name, per shard swing + lift, measured geometry of the gap */
  const pk = { hov: -1, hv: [0, 0, 0], oth: [0, 0, 0], yaw: [.5, .5, .5], pitch: [.2, .2, .2], roll: [0, 0, 0], bob: [0, 0, 0], lift: [0, 0, 0], ph: 0, psi: [0, 0, 0], ppu: 100, half: 60,
    sx: [0, 0, 0], floor: 0, cy: 0, ok: false, poolW: [new V(), new V(), new V()], hs: 100 };
  const shk = { e1: 0, e2: 0, act: 0, gate: 0, cx: .5, cy: .5, ms: 0 };
  $$('#pick3 a').forEach((a, i) => {   // hover / keyboard focus on a name lifts its shard
    const on = () => { pk.hov = i; ptr.t = performance.now(); }, off = () => { if (pk.hov === i) pk.hov = -1; ptr.t = performance.now(); };
    a.addEventListener('pointerenter', on); a.addEventListener('pointerleave', off); a.addEventListener('focus', on); a.addEventListener('blur', off);
  });
  const rr = new V(), rd = new V(), rf = new V(), rc = new V();
  /* bottom of the headline block (both stacked headlines + their sublines), viewport px, smoothed */
  const hb = { v: 0, ok: false, els: null };
  function headBottom(f) {
    hb.els = hb.els || $$('#fa h2, #fa .acc, #pk h2, #pk .acc');
    let b = 0; for (const e of hb.els) { const r = e.getBoundingClientRect(); if (r.height > 0) b = Math.max(b, r.bottom); }
    if (!hb.ok) { hb.v = b; hb.ok = true; } else hb.v += (b - hb.v) * Math.min(1, .25 * f);
    return hb.v;
  }
  const worldAt = (sx, sy, dcam, out) => { rr.set(sx / vw * 2 - 1, -(sy / vh) * 2 + 1, .5).unproject(camera); rd.copy(rr).sub(camera.position).normalize(); return out.copy(camera.position).addScaledVector(rd, dcam / rd.dot(rf)); };
  function rowUpdate(f60) {
    rowEls = rowEls || $$('#pick3 a b'); rowOK = false;
    if (rowEls.length < 3) return;
    camera.getWorldDirection(rf);
    const dcam = rc.set(sm8.tx, sm8.ty, sm8.tz).sub(camera.position).dot(rf);
    const ppu = vh / (2 * dcam * Math.tan(camera.fov * Math.PI / 360));
    const BH = headBottom(f60 || 1), rects = [];
    for (let i = 0; i < 3; i++) { const rg = document.createRange(); rg.selectNodeContents(rowEls[i]); const R = rg.getBoundingClientRect(); if (!R.width) return; rects.push({ R, fs: parseFloat(getComputedStyle(rowEls[i]).fontSize) || 40 }); }   // text box (not the block); the dot sits .36em left of it
    let half, cy, floor = 0;
    // vertical extent of a shard relative to its bounding radius (the shard swings about its own vertical axis, so its height is what must fit)
    let vr = 0; shards.forEach(sh => { const bb = sh.geometry.boundingBox; vr = Math.max(vr, (bb.max.y - bb.min.y) / sh.geometry.boundingSphere.radius); }); vr = Math.min(2, vr * 1.08);
    if (!mobile) {   // one size and one height for all three, strictly between the subline and the labels, centred over dot + label
      const top = BH + 14, bot = Math.min(...rects.map(o => o.R.top)) - 12, G = bot - top;
      const reserve = 14 + Math.min(26, G * .1);   // gentle bob + hover lift above, glow pool below
      half = Math.max(14, Math.min(100, (G - reserve - 8) / vr));
      const hs = half * vr; cy = top + 7 + Math.max(0, G - reserve - hs) * .35 + hs / 2 + 6; floor = cy + hs / 2 + 2; pk.hs = hs;
    } else {
      half = 38; for (let i = 0; i < 3; i++) half = Math.min(half, Math.max(26, (vw - 10 - rects[i].R.right - 16) / 2));
      if (rects[1].R.top - rects[0].R.top > 40) half = Math.min(half, (rects[1].R.top - rects[0].R.top) / 2 - 8);
      half = Math.max(24, half); pk.hs = half * vr;
    }
    pk.ppu = ppu; pk.half = half;
    for (let i = 0; i < 3; i++) {
      const { R, fs } = rects[i], r0 = shards[i].geometry.boundingSphere.radius * S0;
      const k = half / (r0 * ppu);
      const tx = mobile ? R.right + 16 + half : (R.left - .36 * fs + R.right) / 2, ty = mobile ? (R.top + R.bottom) / 2 : cy;
      worldAt(tx, ty, dcam, rr); rig.worldToLocal(rr);
      rowP[i].copy(rr); rowS[i] = k; pk.sx[i] = tx;
      worldAt(tx, mobile ? ty + half * vr * .5 + 4 : floor, dcam + .08, pk.poolW[i]);
    }
    pk.floor = floor; pk.cy = cy; pk.ok = true;
    rowOK = true; rowSeen = true;
  }
  const LA = { p: [new V(), new V(), new V()], r: [new V(), new V(), new V()], s: [1, 1, 1] }, LB = { p: [new V(), new V(), new V()], r: [new V(), new V(), new V()], s: [1, 1, 1] };

  /* ---------------- measuring ---------------- */
  let vw = innerWidth, vh = innerHeight;
  const docTop = el => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; };
  function measure() {
    mobile = vw <= 760;
    secs = {};
    $$('main>section').forEach(s => secs['#' + s.id] = { T: docTop(s), H: s.offsetHeight, el: s });
    keyPos = KEYS.map(([sel, f]) => { const s = secs[sel]; return s ? s.T + f * Math.max(0, s.H - vh) : 0; });
    keyState = KEYS.map(k => stateOf(k[2]));
    { const hbd = $('.hbody'); if (hbd && !mobile) { const hr = lyRect(hbd), right = hr.x + hr.w + 18;   // the hero M never sits over the body copy
        keyState.forEach((st, i) => { if (KEYS[i][2] === 'hero' || KEYS[i][2] === 'hero2') { const fw = Math.min(st.fw, Math.max(.3, (vw - right - 12) / vw)); st.fw = fw; st.sx = Math.max(st.sx, (right + fw * vw / 2) / vw); } }); } }
    const ft = $('footer'); secs.footer = { T: ft ? docTop(ft) : 1e9 };
  }
  function size() {
    vw = innerWidth; vh = innerHeight;
    renderer.setSize(vw * dpr, vh * dpr, false); canvas.style.width = vw + 'px'; canvas.style.height = vh + 'px';
    rt.setSize(Math.round(vw * dpr), Math.round(vh * dpr)); rtB.setSize(Math.round(vw * dpr / 4), Math.round(vh * dpr / 4));
    brightMat.uniforms.uPx.value.set(1 / (vw * dpr), 1 / (vh * dpr)); pU.uPx.value.set(1 / (vw * dpr), 1 / (vh * dpr)); pU.uPxR.value = 3.4 * dpr; pU.uBPx.value.set(4 / (vw * dpr), 4 / (vh * dpr));
    camera.aspect = vw / vh; camera.updateProjectionMatrix();
    bgU.uAsp.value = vw / vh;
    measure();
  }
  size();
  /* card textures exist per card width (tools/capture_cards2.py → cards/cards.json): use the one nearest the live card, so the tiles show the card exactly as laid out (no crop, no squash) */
  let cardMan = null; const cardCur = ['', '', ''];
  function pickCards() {
    if (!cardMan) return;
    PL.forEach((pl, i) => {
      const el = document.querySelector(pl.card), list = cardMan[pl.img]; if (!el || !list || !list.length || !tileMats[i]) return;
      const w = el.offsetWidth, best = list.reduce((a, b) => Math.abs(b[0] - w) < Math.abs(a[0] - w) ? b : a);
      if (best[2] === cardCur[i]) return; cardCur[i] = best[2];
      new THREE.TextureLoader().load(`assets/home/cards/${best[2]}`, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const old = tileMats[i].uniforms.uMap.value;
        tileMats[i].uniforms.uMap.value = t; tileMats[i].userData.ta = t.image.width / t.image.height; tileMats[i].userData.ok = true; if (old && old !== t) old.dispose(); });
    });
  }
  fetch('assets/home/cards/cards.json').then(r => r.json()).then(m => { cardMan = m; pickCards(); }).catch(() => {});
  let rsT = 0; addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { size(); pickCards(); }, 120); });
  window.ScrollTrigger && window.ScrollTrigger.addEventListener('refresh', measure);
  addEventListener('load', measure);
  document.fonts && document.fonts.ready.then(measure);

  /* ---------------- pointer ---------------- */
  const ptr = { x: vw * .5, y: vh * .5, nx: 0, ny: 0, t: -1e9, vx: 0, vy: 0 };
  const INTER = 'a,button,input,textarea,select,summary,label,[role=button],[data-go],.btn,.nav,.mtab,.mtabs,.gcard,.replay';
  const overM = (x, y, pad) => { if (cur.sh < .2 || !intro.done) return false; const R0 = window.__gl.shardRect(0), R2 = window.__gl.shardRect(2), R1 = window.__gl.shardRect(1);
    if (!R0 || !R0.visible) return false;
    const l = Math.min(R0.left, R1.left, R2.left) - pad, r = Math.max(R0.right, R1.right, R2.right) + pad, t = Math.min(R0.top, R1.top, R2.top) - pad, b = Math.max(R0.bottom, R1.bottom, R2.bottom) + pad;
    return x > l && x < r && y > t && y < b; };
  addEventListener('pointerdown', e => {
    if (reduce || e.button > 0 || (e.target.closest && e.target.closest(INTER))) return;
    if (!overM(e.clientX, e.clientY, 24)) return;
    const n = performance.now();
    if (n - spin.tapT < 380 && Math.hypot(e.clientX - spin.tapX, e.clientY - spin.tapY) < 34) { window.__gl.heal(); spin.tapT = 0; return; }   // double click / double tap
    spin.tapT = n; spin.tapX = e.clientX; spin.tapY = e.clientY;
    spin.drag = true; spin.moved = false; spin.id = e.pointerId; spin.x0 = spin.lx = e.clientX; spin.y0 = e.clientY; spin.lt = n; spin.vel = 0;
  }, { passive: true });
  addEventListener('pointermove', e => {
    if (!spin.drag || e.pointerId !== spin.id) return;
    const dx = e.clientX - spin.lx, n = performance.now();
    if (!spin.moved) { if (Math.abs(e.clientX - spin.x0) < 7 && Math.abs(e.clientY - spin.y0) < 7) return;
      if (Math.abs(e.clientY - spin.y0) > Math.abs(e.clientX - spin.x0) * 1.2) { spin.drag = false; return; }   // a vertical swipe is a scroll
      spin.moved = true; spin.tapT = 0; }
    const da = dx * .0085; spin.ang += da; spin.vel = lerp(spin.vel, da / Math.max(8, n - spin.lt) * 16.7, .5); spin.lx = e.clientX; spin.lt = n;
  }, { passive: true });
  const endDrag = e => { if (spin.drag && (!e || e.pointerId === spin.id)) { spin.drag = false; if (performance.now() - spin.lt > 90) spin.vel *= .3; } };
  addEventListener('pointerup', endDrag, { passive: true }); addEventListener('pointercancel', endDrag, { passive: true });
  addEventListener('selectstart', e => { if (spin.drag && spin.moved) e.preventDefault(); });
  addEventListener('pointermove', e => { ptr.vx = e.clientX - ptr.x; ptr.vy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = performance.now(); }, { passive: true });

  /* ---------------- springs ---------------- */
  const sp = [0, 1, 2].map(() => ({ p: new V(), v: new V(), push: new V(), pv: new V() }));
  const tilt = { x: 0, y: 0, vx: 0, vy: 0 };
  // loader: the shards fly in and click into a small M in the middle; intro() then flies the M to its hero place
  const intro = { go: false, t0: 0, fired: false, done: false, born: performance.now() };
  const START = [new V(-16, 7, 5), new V(1, -13, 7), new V(17, 5, -3)];
  sp.forEach((s, i) => s.p.copy(START[i]));
  const exit = { on: false, i: 0, t0: 0 };
  let frEma = 16, reflOk = true;
  const sweep = { v: -1, a: 0, last: 0, hov: false, fired: false };
  const spin = { ang: 0, vel: 0, drag: false, id: -1, x: 0, y: 0, x0: 0, y0: 0, moved: false, lx: 0, lt: 0, tapT: 0, tapX: 0, tapY: 0 };
  const sv = { p: 0, v: 0, raw: 0, y: -1 };      // scroll velocity spring
  const glint = { on: false, v: -1, a: 0, idx: -1 };
  const heal = { t: -1 };
  const orb = { q: 0, vis: 0, ring: 0, docked: false };
  const ret = { r: 0 }; let glowE = 0;
  window.__gl = {
    dbg: () => ({ intro: [intro.go, intro.done, intro.fired], q: window.__glQ, zn: endZone(), cur: [cur.sx, cur.sy, cur.fw, cur.fh, cur.span, cur.spanH], tv: tileMesh.map(t => [t.visible, t.count]), ok: tileMats.map(m => m.userData.ok) }),
    intro() { if (!intro.go) { intro.go = true; intro.t0 = performance.now(); } },
    exit(i) { exit.on = true; exit.i = i; exit.t0 = performance.now(); },
    reset() { exit.on = false; },
    crack: 0,
    get shatter() { return { ms: +shk.ms.toFixed(2), dbg: shk.dbg, top: shk.top, e1: shk.e1, e2: shk.e2, active: !!shk.act, n: frag.n, shown: frag.mesh ? frag.mesh.count : 0, hov: pk.hov, half: pk.half, hs: pk.hs, lite: frag.lite }; },
    assembled: [0, 0, 0],
    get spin() { return spin.ang; }, get vel() { return sv.p; }, get orbit() { return orb.q; }, get ret() { return ret.r; }, get glow() { return glowE; },
    glint() { if (!reduce) { glint.on = true; glint.v = -.5; } },
    heal() { if (!reduce && cur.sh > .2) { heal.t = performance.now(); flash = Math.max(flash, .22); window.__gl.glint(); } },
    shardRect(i) {
      const sh = shards[i]; if (!sh) return null;
      sh.updateWorldMatrix(true, false); camera.updateMatrixWorld();
      const pos = sh.geometry.attributes.position, n = pos.count, stepN = Math.max(1, Math.floor(n / 400));
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const v = new V(), o = { x: 0, y: 0, z: 0 };
      for (let k = 0; k < n; k += stepN) { v.fromBufferAttribute(pos, k).applyMatrix4(sh.matrixWorld).project(camera);
        const px = (v.x * .5 + .5) * vw, py = (-v.y * .5 + .5) * vh; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, left: x0, top: y0, right: x1, bottom: y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, visible: sh.visible && sh.scale.x > S0 * .1 };
    },
  };
  const LOADST = Object.assign({}, D, ST8.load, mobile0 ? ST8.load.m : {});

  /* ---------------- helpers ---------------- */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * t * (t * (t * 6 - 15) + 10);   // smootherstep: zero velocity AND acceleration at both ends, no linear lerps anywhere
  const sm = t => t * t * (3 - 2 * t);
  const scrollY0 = () => window.scrollY || document.documentElement.scrollTop;
  const proj = new V(), tgt = new V(), tA = new V(), tB = new V(), eu = new THREE.Euler(), cv = new V();
  const cur = { az: 0, el: 0, roll: 0, sx: .5, sy: .5, fw: .075, fh: .09, span: 5.6, spanH: 2.6, dim: 1, sh: 0, ir: 1, cards: 0, w: [0, 0, 0] };
  const sm8 = { tx: 0, ty: 0, tz: 0, ok: false };
  let zoneW = 0, slowN = 0, crackGate = 0, fxOn = !mobile0 && !reduce, crackV = 0, flash = 0, shFired = false, endFired = false, lastY = -1, tt = 0, last = performance.now(), fN = 0, ftSum = 0;
  const toScreen = (v3, out) => { proj.copy(v3).project(camera); out.x = (proj.x * .5 + .5) * vw; out.y = (-proj.y * .5 + .5) * vh; out.z = proj.z; return out; };
  const scr = { x: 0, y: 0, z: 0 };

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('context lost'); });
  renderer.compile(scene, camera);
  prog(1);
  html.classList.add('gl-ready');

  const tM = new THREE.Matrix4(), tP = new V(), tQ = new THREE.Quaternion(), tQ2 = new THREE.Quaternion(), tS = new V(), tW = new V(), tC = new V(), tD = new V(), tR = new V(), tFw = new V(), tUp = new V(), tRt = new V();
  const eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  /* the glass tiles of platform i, between the shard (a = 0) and a flat grid on screen rect rx,ry,rw,rh (viewport px, a = 1). b = burst scatter, ap = grow-in */
  function placeTiles(i, rx, ry, rw, rh, a, b, ap) {
    const tm = tileMesh[i], sh = shards[i];
    const cols = Math.max(4, Math.round(Math.sqrt(NT * rw / rh))), rows = Math.max(3, Math.floor(NT / cols)), cnt = cols * rows;
    const iS = tileMats[i].userData.iS, iUV = tileMats[i].userData.iUV;
    tm.count = cnt;
    { const ta = tileMats[i].userData.ta || rw / rh, ra = rw / rh, d = ra / ta; if (Math.abs(d - 1) < .08) tileMats[i].uniforms.uFit.value.set(1, 1); else tileMats[i].uniforms.uFit.value.set(ra > ta ? 1 : d, ra > ta ? 1 / d : 1); }   // the card texture is sampled at the live rect's aspect (cover-fit: never squashed, no bars)
    const fwd = camera.getWorldDirection(tFw), dP = tC.set(sm8.tx, sm8.ty, sm8.tz).sub(camera.position).dot(fwd);
    const wpp = 2 * dP * Math.tan(camera.fov * Math.PI / 360) / vh, cw = rw / cols * wpp, ch = rh / rows * wpp;
    tUp.set(0, 1, 0).applyQuaternion(camera.quaternion); tRt.set(1, 0, 0).applyQuaternion(camera.quaternion);
    const side = (rx + rw / 2) > vw * .5 ? 1 : -1;
    sh.updateWorldMatrix(true, false); const shQ = sh.getWorldQuaternion(tQ2), cW = sh.getWorldPosition(tW);
    const d = tileData[i];
    for (let k = 0; k < cnt; k++) {
      const t = d[k], col = Math.floor(k / rows), row = k % rows;
      const ai = clamp((a - t.dl * .4) / .6), e = eio(ai), pk = ap >= 1 ? 1 : Math.max(1e-4, sm(clamp((ap - t.dl * .6) / .4)));
      const sx = rx + (col + .5) * rw / cols, sy = ry + (row + .5) * rh / rows;
      tR.set(sx / vw * 2 - 1, -(sy / vh) * 2 + 1, .5).unproject(camera).sub(camera.position).normalize();
      const grid = tD.copy(camera.position).addScaledVector(tR, dP / tR.dot(fwd));
      tP.copy(t.lp).applyMatrix4(sh.matrixWorld);
      const out = tS.copy(tP).sub(cW).normalize().multiplyScalar(.6).addScaledVector(t.rv, .8).multiplyScalar(t.R * (1 - Math.pow(1 - b, 3)));
      if (vw > 760) { const be = 1 - Math.pow(1 - b, 3); out.multiplyScalar(.72).addScaledVector(tRt, side * t.R * be * .9); }   // the debris flies toward the card's side, away from the text column
      tP.add(out);
      tP.lerp(grid, e).addScaledVector(tUp, Math.sin(Math.PI * e) * t.arc * cw * 3);
      tQ.setFromAxisAngle(t.axis, t.om * (b * 1.6 + ai * 1.2)).premultiply(shQ).multiply(t.q0).slerp(camera.quaternion, e);
      const csz = cw * t.sz;
      tS.set(lerp(csz, cw * 1.03, e) * pk, lerp(csz * (t.tri ? 1 : .7), ch * 1.03, e) * pk, lerp(cw * .3, cw * .03, Math.min(1, e * 1.4)) * pk);
      tM.compose(tP, tQ, tS); tm.setMatrixAt(k, tM);
      iS.array[k * 4] = 0; iS.array[k * 4 + 1] = ai; iS.array[k * 4 + 2] = t.tri; iS.array[k * 4 + 3] = 0;
      if (tileMats[i].userData.cols !== cols) { iUV.array[k * 4] = col / cols; iUV.array[k * 4 + 1] = 1 - (row + 1) / rows; iUV.array[k * 4 + 2] = 1 / cols; iUV.array[k * 4 + 3] = 1 / rows; }
    }
    if (tileMats[i].userData.cols !== cols) { iUV.needsUpdate = true; tileMats[i].userData.cols = cols; }
    tm.instanceMatrix.needsUpdate = true; iS.needsUpdate = true;
  }
  /* the ending, reverse of the assembly: the demo screen re-forms out of tiles in the middle of the page, then streams into its shard */
  const CARD_AR = [898 / 1400, 1061 / 1400, 1306 / 1400];
  const retOn = [false, false, false];
  const zn = { top: 80, bot: 300, ok: false };   // the clear band above the end headline, in viewport px while #end is pinned
  function endZone() {
    const sec = secs['#end']; if (!sec || !sec.el) return zn;
    const et = $('.et', sec.el), nav = $('.nav'); if (!et) return zn;
    const sr = sec.el.getBoundingClientRect(), er = et.getBoundingClientRect();
    const nb = nav ? nav.getBoundingClientRect().bottom : 70, top = Math.max(nb, 60) + (mobile ? 16 : 30), gap = mobile ? 18 : 34, y = scrollY0(), pinned = y >= sec.T && y <= sec.T + sec.H - vh, bot = (pinned ? er.top : y > sec.T ? er.top - sr.top - (sec.H - vh) : er.top - sr.top) - gap;
    zn.top = top; zn.bot = Math.max(top + 110, Math.min(bot, vh * .38)); zn.ok = true; return zn;   // end 3D lives in the top 38%, always clear of .et
  }
  function retStep(i, y) {
    const sec = secs['#end'], tm = tileMesh[i]; if (!sec) return;
    const fq = secs['#faq'], t0 = fq ? fq.T + fq.H : sec.T;   // starts only once the FAQ has scrolled away
    const r = clamp((y - (t0 - vh * .12)) / (vh * .12 + .74 * (sec.H - vh)));
    if (i === 0) ret.r = r;
    const off = () => { if (retOn[i]) { retOn[i] = false; tm.visible = false; } };
    return off();   // the ending is only the black M coming back; the card tiles no longer fly in over the FAQ
    if (mobile || reduce || !intro.done || !tileMats[i].userData.ok || y > sec.T + sec.H) return off();
    const ri = clamp((r - i * .16) / .58);
    if (ri <= 0 || ri >= 1) return off();
    retOn[i] = true; tileMats[i].uniforms.uTx.value = 1;
    const appear = sm(clamp(ri / .3)), a = 1 - clamp((ri - .28) / .5), b = .1 * (1 - sm(clamp((ri - .72) / .2)));
    const z = endZone(), zh = z.bot - z.top;
    const h = Math.min(zh * .92, (Math.min(vw * .3, 430)) * CARD_AR[i]), w = h / CARD_AR[i];
    const cx = vw * .5 + (i - 1) * Math.max(w * 1.06, vw * .24), cy = (z.top + z.bot) / 2;
    tm.visible = true;
    placeTiles(i, cx - w / 2, cy - h / 2, w, h, a, b, appear);
  }
  /* one platform: ph 0..1 → crack, break, tumble, lock on the flat card rect, then a long clean crossfade to the DOM card.
     __gl.assembled[i] is what film.js reads to flatten the card's 3D tilt: it flattens (flat) BEFORE the tiles lock, so tiles and card share one rect.
     The --assembled CSS var (opacity of the card) only starts once the tiles are locked. */
  function platStep(i, y, now, f60) {
    const pl = PL[i], sec = secs[pl.sec]; const el = cardEls[i] || (cardEls[i] = $(pl.card));
    let ph = 0, rect = null;
    const desk = vw > 760;
    if (sec && el) {
      rect = lyRect(el);
      ph = desk ? clamp((y - sec.T) / vh / 1.15) : clamp((vh - (rect.y - y)) / (vh * .95));
    }
    if (!sec || y < sec.T - vh * 1.5 || y > sec.T + sec.H + vh) ph = 0;   // tiles only ever exist while their own platform is on screen
    const c = sm(clamp(ph / .2)), b = clamp((ph - .2) / .14), a = clamp((ph - .3) / .5);
    const p = desk ? sm(clamp((ph - .8) / .2)) : sm(clamp((ph - .25) / .4)), flat = desk ? sm(clamp((ph - .42) / .3)) : 1;
    const m = mats[i].userData.cu, sh = shards[i];
    const mobWin = !desk && sec && y > sec.T - vh * .3 && y < sec.T + sec.H;   // phones: no shatter over the text, the shard simply steps aside and the card fades in
    if (reduce) { asm[i] = ph > .5 || (sec && y > sec.T + sec.H) ? 1 : 0; const es = secs['#end']; sh.visible = asm[i] < .5 || (es && y > es.T - vh * .6); tileMesh[i].visible = false; }   // static scene: the M is there again for the ending
    else {
      asm[i] = ph <= 0 && y > (sec ? sec.T : 0) ? 1 : p; const broke = desk && b > .001; sh.visible = (!broke || ph <= 0);
      if (mobWin) { const k = 1 - sm(clamp((y - sec.T - vh * .02) / (vh * .22))); sh.visible = sh.visible && k > .03; if (k < 1) sh.scale.multiplyScalar(Math.max(k, .001)); }   // phones: the shard shrinks away before the text scrolls under it
      if (broke && !brk[i]) { flash = Math.max(flash, .35); } brk[i] = broke;
      m.uCrack.value = Math.max(m.uCrack.value, c * (broke ? 1 : 1)); m.uPulse.value = Math.max(m.uPulse.value, Math.max(0, 1 - Math.abs(ph - .2) / .05));
      const tm = tileMesh[i], ok = tileMats[i].userData.ok;
      tm.visible = desk && broke && ph > .2 && y > 1.2 * vh && intro.done && p < .999 && ok && !!rect;
      if (tm.visible) { tileMats[i].uniforms.uTx.value = 1 - sm(clamp(p / .22)); placeTiles(i, rect.x, rect.y - y, rect.w, rect.h, a, b, 1); }
    }
    window.__gl.assembled[i] = reduce ? asm[i] : Math.max(asm[i], flat);
    if (el && Math.abs(asm[i] - asmW[i]) > .002) { el.style.setProperty('--assembled', asm[i].toFixed(3)); asmW[i] = asm[i]; }
  }

  /* ---------------- mass shatter, per frame ---------------- */
  const fqI = new THREE.Quaternion(), fq1 = new THREE.Quaternion(), fq2 = new THREE.Quaternion(), fpos = new V(), fT = new V(), fSc = new V(), fW = new V(), fM = new THREE.Matrix4(), fUp = new V(), fRt = new V(), fFw = new V(), fGc = [new V(), new V(), new V()];
  const softLo = (v, lim, s) => v >= lim + s ? v : lim + s * Math.exp((v - lim - s) / s), softHi = (v, lim, s) => v <= lim - s ? v : lim - s * Math.exp(-(v - lim + s) / s);
  let fNames = null, fCards = null; const topLim0 = () => headBottom(0);
  function fragStep(y, now, f60, t) {
    const im = frag.mesh; if (!im) return;
    if (!shk.act) { if (im.visible) im.visible = false; return; }
    const e1 = shk.e1, e2 = shk.e2; im.visible = true; shk.top = topLim0();
    const swapVis = e1 < .03 || e2 > .96; shards.forEach(sh => { sh.visible = swapVis; });   // the real shards only at the very start / end; in between the fragments are the M
    const fu = frag.mat.userData.fu, m1 = mats[1];
    frag.mat.color.copy(m1.color); frag.mat.metalness = m1.metalness; frag.mat.roughness = m1.roughness; frag.mat.envMapIntensity = m1.envMapIntensity * (.7 + .25 * sm(clamp(e1 * 4)));
    const out2 = 1 - sm(clamp((e2 - .9) / .1));
    fu.uThk.value = .85 - .4 * sm(clamp(e1 * 6)) * (1 - sm(clamp((e2 - .75) / .25)));
    fu.uGl.value = (fxOn ? .5 + 1.1 * Math.exp(-e1 * 3.2) * sm(clamp(e1 * 20)) : .2) * out2 + .1;
    fu.uBody.value = lerp(.5, 1, sm(clamp(e1 * 5))); fu.uColW.value = sm(clamp((e2 - .05) / .55)); fu.uRimI.value = .32; fu.uTime.value = t; fu.uCapF.value = 1.1;
    const N = frag.n, cnt = frag.lite && !mobile0 ? Math.floor(N * .55) : N; im.count = cnt;
    camera.getWorldDirection(fFw); tUp.set(0, 1, 0).applyQuaternion(camera.quaternion); tRt.set(1, 0, 0).applyQuaternion(camera.quaternion);
    fqI.copy(rig.quaternion).invert(); fUp.copy(tUp).applyQuaternion(fqI); fRt.copy(tRt).applyQuaternion(fqI);
    const wppK = 2 * Math.tan(camera.fov * Math.PI / 360) / vh;
    const topLim = headBottom(0) + (mobile ? 10 : 14);
    fNames = fNames || $$('#pick3 a b'); fCards = fCards || $$('#pick3 a');
    let namesTop = 1e9; for (const e of fNames) namesTop = Math.min(namesTop, e.getBoundingClientRect().top);
    const bw = sm(clamp(e2 / .12)), botLim = lerp(vh + 600, namesTop - 10, bw);   // phones: the names are a column the shards sit beside, so only the text rects are avoided
    const rects = mobile ? fCards.flatMap(e => [...e.children].map(c => { const rg = document.createRange(); rg.selectNodeContents(c); return rg.getBoundingClientRect(); })) : null;
    const sRing = rig.matrixWorld; shk.cx = .5; shk.cy = .5; { proj.set(0, 0, 0).applyMatrix4(sRing).project(camera); shk.cx = proj.x * .5 + .5; shk.cy = proj.y * .5 + .5; }
    const pose = shards.map((sh, i) => { if (rowOK) fGc[i].copy(rowP[i]); else fGc[i].copy(sh.position).multiplyScalar(.62); return sh; });
    const sP = [shards[0].position, shards[1].position, shards[2].position];
    for (let k = 0; k < cnt; k++) {
      const F = frag.d[k], i = F.i, sh = pose[i];
      const x1 = clamp((e1 - F.dl * .3) / .7), b = 1 - (1 - x1) * (1 - x1) * (1 - x1);
      const x2 = clamp((e2 - F.dl2 * .3) / .7), gk = x2 * x2 * (3 - 2 * x2), sw = sm(clamp(e2 / .8));
      fpos.set(F.hx + F.dx * b, F.hy + F.dy * b, F.hz + F.dz * b);
      const G = fGc[i], ang = F.sw * sw * (1.5 + F.r1 * .9) * Math.PI, ca = Math.cos(ang), sa = Math.sin(ang), rx = fpos.x - G.x, ry = fpos.y - G.y, shr = 1 - .68 * sw;
      fpos.x = G.x + (rx * ca - ry * sa) * shr; fpos.y = G.y + (rx * sa + ry * ca) * shr; fpos.z = G.z + (fpos.z - G.z) * (1 - .5 * sw);
      const shS = sh.scale.x;
      fT.set(F.cx * shS, F.cy * shS, 0).applyQuaternion(sh.quaternion).add(sP[i]);
      fpos.lerp(fT, gk);
      const scl = lerp(S0, shS, gk) * (1 + (F.sz - 1) * sm(clamp(b * 3)) * (1 - gk));
      fq1.setFromAxisAngle(F.ax, F.th * b * (1 - gk) + ang * .3 * (1 - gk)); fq2.copy(sh.quaternion).multiply(fq1);
      // keep clear of the headline + subline (and the names row / name text on phones): a soft push in screen space
      fW.copy(fpos).applyMatrix4(sRing); const dz = fW.clone().sub(camera.position).dot(fFw), wpp = Math.max(1e-5, wppK * dz);
      proj.copy(fW).project(camera); const sx = (proj.x * .5 + .5) * vw, sy = (-proj.y * .5 + .5) * vh, rpx = F.rad * scl * Math.max(1, F.stx) / wpp * .85 + 4, sft = Math.min(64, Math.max(18, rpx * 2.4));
      const bl = mobile ? lerp(namesTop - 10, vh + 600, sm(clamp((gk - .78) / .17))) : botLim;
      let ny = softHi(softLo(sy, topLim + rpx, sft), bl - rpx, sft);
      if (ny !== sy) fpos.addScaledVector(fUp, -(ny - sy) * wpp);
      if (k === 0) { shk.dbg = [-1e9, 1e9, botLim]; } shk.dbg[0] = Math.max(shk.dbg[0], ny + rpx); shk.dbg[1] = Math.min(shk.dbg[1], ny - rpx);
      if (rects) { const wt = 1 - sm(clamp((gk - .93) / .06));   // phones: step out of any name / description text box by the shortest way
        for (const rc2 of rects) { const l = sx - (rc2.left - rpx - 4), r = rc2.right + rpx + 4 - sx, u = sy - (rc2.top - rpx - 3), d = rc2.bottom + rpx + 3 - sy;
          if (l > 0 && r > 0 && u > 0 && d > 0) { const m = Math.min(l, r, u, d); if (m === r) fpos.addScaledVector(fRt, r * wpp * wt); else if (m === l) fpos.addScaledVector(fRt, -l * wpp * wt); else if (m === u) fpos.addScaledVector(fUp, u * wpp * wt); else fpos.addScaledVector(fUp, -d * wpp * wt); } } }
      const stx = 1 + (F.stx - 1) * sm(clamp(b * 3)) * (1 - gk); fM.compose(fpos, fq2, fSc.set(scl * stx, scl / Math.sqrt(stx), scl)); im.setMatrixAt(k, fM);
    }
    im.instanceMatrix.needsUpdate = true;
  }
  /* pick row extras: coloured glow pool + faint reflection, only where the shards are parked */
  function pickFx(pkW, t) {
    const ok = pk.ok && pkW > .01 && fxOn;
    const poolIn = reduce ? 1 : sm(clamp((shk.e2 - .6) / .4)) * (shk.act || shk.e2 >= .999 ? 1 : 0);
    for (let i = 0; i < 3; i++) {
      const pm = poolM[i], on = ok && poolIn > .01; pm.visible = on;
      if (on) {
        const W = (mobile ? 2.1 : 2.2) * pk.half / pk.ppu, Hh = (mobile ? .5 : .54) * pk.half / pk.ppu;
        pm.position.copy(pk.poolW[i]).addScaledVector(tUp.set(0, 1, 0).applyQuaternion(camera.quaternion), -Hh * .12); pm.quaternion.copy(camera.quaternion); pm.scale.set(W, Hh, 1);
        pm.material.uniforms.uA.value = pkW * poolIn * (.5 + .5 * pk.hv[i]) * (1 - .3 * pk.oth[i]) * (1 + .12 * Math.sin(t * 1.3 + i));
      }
      const rm = reflM[i]; if (rm) { const on2 = ok && fxOn && poolIn > .01 && !mobile; rm.visible = on2;
        if (on2) { shards[i].updateWorldMatrix(true, false); rm.matrix.copy(shards[i].matrixWorld); const u = rm.material.uniforms; u.uFl.value = pk.poolW[i].y; u.uFade.value = Math.max(.01, pk.hs * .42 / pk.ppu); u.uA.value = pkW * poolIn * (.2 + .25 * pk.hv[i]) * (1 - .3 * pk.oth[i]); } }
    }
  }

  /* ===================== the frame ===================== */
  function frame(now) {
    if (document.hidden || html.classList.contains('nogl')) { last = now; return; }
    const dt = Math.min(50, now - last); last = now;
    const y = scrollY0();
    const ft = secs.footer ? secs.footer.T - y : 1e9;
    if (ft <= 0) { if (canvas.style.visibility !== 'hidden') canvas.style.visibility = 'hidden'; return; }
    if (canvas.style.visibility === 'hidden') canvas.style.visibility = '';
    if (reduce && y === lastY && now - ptr.t > 300 && intro.done) return;
    // adaptive quality (fanless Air): drop DPR, then bloom, then MSAA
    if (!reduce && !window.__glLock) { fN++; ftSum += dt; if (fN === 90) { const avg = ftSum / fN; if (avg > 21) {
        if (fxOn) fxOn = false; else if (!frag.lite && avg > 23) frag.lite = true; else if (bloomOn && avg > 26) bloomOn = false; else if (dpr > 1.1) { dpr = Math.max(1.1, dpr - .2); size(); } else if (rt.samples && avg > 34) { rt.samples = 0; rt.dispose(); } }   // extras first, MSAA last: the hero M keeps clean edges
        if (mobile0 && intro.done) { slowN = avg > 40 ? slowN + 1 : 0; if (slowN >= 2) { fail('too slow on this device'); return; } }
        fN = 0; ftSum = 0; window.__glQ = [dpr, bloomOn ? 1 : 0, rt.samples, Math.round(avg), fxOn ? 1 : 0, frag.lite ? 1 : 0]; } }
    const f60 = dt / 16.67;
    if (!reduce) tt += dt / 1000;
    /* scroll velocity spring + section glint + drag spin (all idle under reduced motion) */
    if (!reduce) {
      if (sv.y < 0) sv.y = y; const raw = clamp((y - sv.y) / Math.max(4, dt) / 2.6, -1, 1); sv.y = y;
      sv.raw += (raw - sv.raw) * Math.min(1, .25 * f60);
      sv.v += (sv.raw - sv.p) * .1 * f60; sv.v *= Math.pow(.82, f60); sv.p += sv.v * f60;
      if (!spin.drag) { const tgtA = Math.round(spin.ang / TAU) * TAU; spin.vel += (tgtA - spin.ang) * .0075 * f60; spin.vel *= Math.pow(.955, f60); }
      spin.ang += (spin.drag ? 0 : spin.vel * f60); if (spin.drag) spin.vel *= Math.pow(.9, f60);
      if (!spin.drag && Math.abs(spin.vel) < 4e-4) { const nr = Math.round(spin.ang / TAU); if (Math.abs(spin.ang - nr * TAU) < 8e-3) { spin.ang = 0; spin.vel = 0; } }
      let si = 0, ci = 0; for (const key2 in secs) { if (key2 === 'footer') continue; if (secs[key2].T <= y + vh * .4) si = ci; ci++; }
      if (si !== glint.idx) { if (glint.idx >= 0 && intro.done && Math.abs(si - glint.idx) <= 2) window.__gl.glint(); glint.idx = si; }
      if (glint.on) { glint.v += dt / 1500; glint.a = Math.sin(clamp((glint.v + .5) / 1.5) * Math.PI) * 1.5; if (glint.v >= 1) { glint.on = false; glint.a = 0; } }
      if (heal.t > 0 && now - heal.t > 1800) heal.t = -1;
    }
    const t = tt;
    lastY = y;

    /* which pair of keys are we between; each segment holds at both ends and eases through the middle */
    let k = 0; while (k < keyPos.length - 2 && y >= keyPos[k + 1]) k++;
    let A = keyState[k], B = keyState[k + 1];
    const hold = KEYS[k + 1][3] == null ? .16 : KEYS[k + 1][3];
    const pa = keyPos[k], pb = keyPos[k + 1];
    let u = y < keyPos[0] ? 0 : clamp((clamp((y - pa) / Math.max(1, pb - pa)) - hold) / (1 - 2 * hold));
    if (!intro.done) {   // loader → hero hand-off (time based, no cut)
      const iu = intro.go ? clamp((now - intro.t0) / 2000) : 0;
      if (iu >= 1) intro.done = true;
      else { A = LOADST; B = keyState[0]; u = reduce ? 1 : iu; }
    }
    if (exit.on) { const ek = clamp((now - exit.t0) / 800); const w = [0, 0, 0]; w[exit.i] = 1; B = Object.assign({}, A, { g: ['gold', 'violet', 'cyan'][exit.i], f: exit.i, w, dim: 1, ir: 0 }); u = ek; }
    if (reduce) u = u < .5 ? 0 : 1;
    const ue = ease(u);
    { const iF1 = KEYS.findIndex(k2 => k2[2] === 'film1'), iSH = KEYS.findIndex(k2 => k2[2] === 'shatter'), iSP = KEYS.findIndex(k2 => k2[2] === 'split');
      const pa2 = keyPos[iF1], pb2 = keyPos[iSH], pc2 = keyPos[iSP]; let e1 = 0, e2 = 0;
      if (!reduce && intro.done && !exit.on && pb2 > pa2 && pc2 > pb2) { e1 = clamp((y - (pa2 + .5 * (pb2 - pa2))) / (.5 * (pb2 - pa2))); e2 = clamp((y - pb2) / (pc2 - pb2)); }
      shk.e1 = e1; shk.e2 = e2; shk.act = e1 > .0008 && e2 < .9992 ? 1 : 0;
      shk.gate = shk.act ? Math.min(clamp(e1 * 12), 1 - clamp((e2 - .96) / .04)) : 0; }
    { const now2 = !!(B.burst && u > .12 && !exit.on);
      if (now2 && !shFired) { flash = Math.max(flash, .6); for (let i = 0; i < 3; i++) sp[i].v.addScaledVector(cv.copy(home[i]).normalize().add(new V(0, .3, .8)), 1.1); }
      shFired = now2; }
    const gradeChange = A.g !== B.g;
    setGrade('a', GR[A.g]); setGrade('b', GR[B.g]);
    const tr = gradeChange ? ue : 0;
    bgU.uMix.value = tr; pU.uMix.value = tr;
    scene.fog.color.copy(GR[A.g].cFog).lerp(GR[B.g].cFog, tr);
    renderer.setClearColor(scene.fog.color, 1);
    // scalar state, smoothed so nothing snaps
    const tgtS = {};
    for (const key of ['az', 'el', 'roll', 'sx', 'sy', 'fw', 'fh', 'span', 'spanH', 'dim', 'sh', 'ir', 'cards']) tgtS[key] = lerp(A[key], B[key], ue);
    { /* the M (film1 crack + shatter) lives BELOW the headline block: fit it into [headline bottom, viewport bottom] read live from the DOM */
      const bw = exit.on ? 0 : lerp(A.below ? 1 : 0, B.below ? 1 : 0, ue);
      if (bw > .001) {
        const top = headBottom(f60) + (mobile ? 14 : 22), bot = vh - (mobile ? 36 : 30), hh = Math.max(150, bot - top);
        tgtS.sy = lerp(tgtS.sy, (top + hh / 2) / vh, bw); tgtS.fh = lerp(tgtS.fh, hh / vh, bw);
        tgtS.fw = Math.min(tgtS.fw, lerp(tgtS.fw, .78, bw));
      } else hb.ok = false;
    }
    { const zw = exit.on ? 0 : lerp(A.zone ? 1 : 0, B.zone ? 1 : 0, ue); zoneW = zw;
      if (zw > .001) { const z = endZone(); const zh = z.bot - z.top;
        tgtS.sy = lerp(tgtS.sy, (z.top + zh / 2) / vh, zw); tgtS.fh = lerp(tgtS.fh, Math.min(tgtS.fh, zh * .94 / vh), zw); tgtS.fw = Math.min(tgtS.fw, lerp(tgtS.fw, mobile ? .7 : .4, zw)); } }
    if (exit.on) { tgtS.fw = lerp(tgtS.fw, 4.5, ease(u)); tgtS.fh = lerp(tgtS.fh, 4.5, ease(u)); tgtS.span = 3; tgtS.spanH = 3; }
    const sk = reduce ? 1 : exit.on ? .3 : intro.done ? .08 : .14;
    for (const key in tgtS) cur[key] += (tgtS[key] - cur[key]) * Math.min(1, sk * f60);
    for (let i = 0; i < 3; i++) cur.w[i] += (lerp(A.w[i], B.w[i], ue) - cur.w[i]) * Math.min(1, .06 * f60);

    /* crack moment: thin light lines spread over the glass M, a short pulse at the peak, then the existing burst */
    { let c = 0;
      if (!exit.on && intro.done) {
        if (B.burst) c = sm(clamp(((y - pa) / Math.max(1, pb - pa) - .06) / .34));
        else if (A.burst) c = 1 - clamp(u * 2.2);
      }
      if (heal.t > 0 && cur.sh > .2 && !B.burst && !A.burst) { const e = (now - heal.t) / 1700; c = Math.max(c, e < .18 ? sm(e / .18) * .66 : .66 * (1 - sm((e - .18) / .82))); }
      crackV += (c - crackV) * (1 - Math.exp(-.3 * f60));
      let pulse = Math.max(0, 1 - Math.abs(crackV - .96) / .12) * (B.burst ? 1 : 0) + (A.burst ? Math.max(0, 1 - u * 5) : 0);
      if (heal.t > 0) { const e = (now - heal.t) / 1700; if (e > .12 && e < .32) pulse = Math.max(pulse, (1 - Math.abs(e - .2) / .08) * .55); }
      for (const m of mats) { m.userData.cu.uCrack.value = crackV; m.userData.cu.uPulse.value = Math.min(1, pulse); m.userData.cu.uWave.value = clamp((crackV - .55) / .45) * (B.burst ? 1 : 0); }
      window.__gl.crack = crackV; crackGate = clamp(crackV * 3);   // while cracked: no bloom smear, no velocity stretch, no screen flash
    }

    if (A.lay === 'split' || B.lay === 'split') rowUpdate(f60); else { rowOK = false; rowSeen = false; pk.ok = false; }
    { /* pick row: hover / focus easing, one shared swing phase with a per-shard offset, gentle bob */
      const dS = dt / 1000, hk = 1 - Math.exp(-7 * dS);
      for (let i = 0; i < 3; i++) { pk.hv[i] += ((pk.hov === i ? 1 : 0) - pk.hv[i]) * hk; pk.oth[i] += ((pk.hov >= 0 && pk.hov !== i ? 1 : 0) - pk.oth[i]) * hk; }
      if (!reduce) { pk.ph += dS * .5; for (let i = 0; i < 3; i++) { pk.psi[i] += dS * .5 * 1.9 * pk.hv[i]; if (pk.hov !== i) pk.psi[i] *= Math.exp(-dS * .55); } }
      for (let i = 0; i < 3; i++) { const q = pk.ph + pk.psi[i] + i * 1.05;
        pk.yaw[i] = reduce ? .42 : .3 + 1.02 * Math.sin(q); pk.pitch[i] = reduce ? .18 : .17 + .07 * Math.sin(q * .8 + 1); pk.roll[i] = reduce ? 0 : .035 * Math.sin(q * .6);
        pk.bob[i] = reduce ? 0 : 4 * Math.sin(pk.ph * 1.7 + i * 1.05); pk.lift[i] = reduce ? 0 : 13 * pk.hv[i]; }
    }

    /* layouts → targets, staggered per shard */
    layout(A.lay, t, LA); layout(B.lay, t, LB);
    const pA = A.f >= 0 ? tA.copy(LA.p[A.f]) : tA.set(0, 0, 0), pB = B.f >= 0 ? (exit.on ? tB.copy(sp[B.f].p) : tB.copy(LB.p[B.f])) : tB.set(0, 0, 0);
    tgt.copy(pA).lerp(pB, ue);

    /* pointer */
    const pAct = now - ptr.t < 3000;
    const nx = pAct ? ptr.x / vw - .5 : Math.sin(t * .31) * .2, ny = pAct ? ptr.y / vh - .5 : Math.cos(t * .23) * .12;
    ptr.nx += (nx - ptr.nx) * .05; ptr.ny += (ny - ptr.ny) * .05;
    // tilt spring (soft overshoot) toward the pointer
    if (!reduce) { tilt.vx += ((ny * .3) - tilt.x) * .035 * f60; tilt.vy += ((nx * .55) - tilt.y) * .035 * f60; tilt.vx *= Math.pow(.88, f60); tilt.vy *= Math.pow(.88, f60); tilt.x += tilt.vx * f60; tilt.y += tilt.vy * f60; }
    const mHero = clamp(cur.sh * 2.6);
    rig.rotation.set(tilt.x + Math.sin(t * .5) * .035 - sv.p * .1, tilt.y + Math.sin(t * .3) * .12 + spin.ang * mHero, Math.sin(t * .35) * .015 + sv.p * .035);
    rig.scale.set(1, 1 + Math.abs(sv.p) * .03, 1);
    rig.position.y = Math.sin(t * .7) * .09 * (1 + cur.sh);

    // shard springs
    const k1 = .07, d1 = .8;
    for (let i = 0; i < 3; i++) {
      const s = sp[i], uS = ease(clamp((u - i * .06) / .88));
      const goal = cv.copy(LA.p[i]).lerp(LB.p[i], uS);
      if (!intro.go && now - intro.born < 250 + i * 160) goal.copy(START[i]);
      if (reduce) { s.p.copy(goal); s.v.set(0, 0, 0); }
      else {
        const steps = Math.max(1, Math.round(f60 * 2));
        if (s.v.lengthSq() < 2.5e-7 && cv.distanceToSquared(s.p) < 4e-6) { s.p.copy(cv); s.v.set(0, 0, 0); }
        for (let n = 0; n < steps; n++) { s.v.addScaledVector(cv.clone().sub(s.p), k1 / 2 * (intro.done ? 1 : .7)).multiplyScalar(Math.pow(d1, 1 / 2)); s.p.addScaledVector(s.v, 1); }
      }
      // pointer repel (screen space), springs back
      s.pv.addScaledVector(s.push, -.06 * f60); s.pv.multiplyScalar(Math.pow(.84, f60)); s.push.addScaledVector(s.pv, f60);
      const sh = shards[i];
      sh.position.copy(s.p).add(s.push);
      const r0 = LA.r[i], r1 = LB.r[i];
      eu.set(lerp(r0.x, r1.x, uS) - s.v.y * 1.2 - s.pv.y * 2, lerp(r0.y, r1.y, uS) + s.v.x * 1.0 + s.pv.x * 2, lerp(r0.z, r1.z, uS) - s.v.x * .5);
      if (!intro.fired && !reduce) { const it = clamp((now - intro.born - i * 160) / 1300); const sp2 = 1 - ease(it); eu.x += sp2 * (i - 1) * 3; eu.y += sp2 * (i + 1) * 2.4; }
      eu.x -= sv.p * .09 * (1 + i * .35); eu.z += sv.p * .08 * (i - 1);
      sh.rotation.copy(eu);
      sh.scale.setScalar(S0 * lerp(LA.s[i], LB.s[i], uS));
      morph(i, cur.w[i], cur.ir, Math.max(cur.dim, orb.vis * .9)); mats[i].envMapIntensity *= (1 + .9 * clamp(cur.w[i])) * (1 - .38 * Math.abs(Math.sin(spin.ang * mHero))) * (1 - .42 * orb.vis);
      { let wi2 = 0; const cu = mats[i].userData.cu, wi = clamp(cur.w[i]), mM = clamp(cur.sh * 2.6), pl2 = sh.getWorldPosition(mWorld);
        wi2 = Math.max(wi, clamp(orb.vis * 3), A.zone || B.zone ? clamp(cur.w[i]) : 0); cu.uRimC.value.copy(WHITE).lerp(RIM[i], wi2); cu.uRimI.value = (.16 + .14 * mM + .95 * Math.max(wi, wi2 * .8)) * (mobile0 ? 1.4 : 1) * (.45 + .55 * Math.min(1, cur.dim * 1.5));
        cu.uSC.value.copy(pl2).lerp(rigC.set(0, 0, 0), mM); cu.uSE.value = lerp(shards[i].geometry.boundingSphere.radius * S0 * lerp(LA.s[i], LB.s[i], uS), 2.8, mM);
        if (mM > .5) { cu.uSwP.value = (sweep.v) * 2.4 - 1.2; cu.uSwA.value = sweep.a; }
        else { const ph = ((t * .3 + i * .31) % 1.7); cu.uSwP.value = ph * 2 - 1.4; cu.uSwA.value = 1.1 * clamp(wi + .3); }
        if (glint.on) { cu.uSwP.value = glint.v * 2.4 - 1.2; cu.uSwA.value = Math.max(mM > .5 ? sweep.a : 0, glint.a); }
        cu.uSwA.value = Math.min(cu.uSwA.value, intro.done ? .6 : .15);
        cu.uRimI.value *= 1 + glowE * 2.2 + zoneW * 1.1;
        cu.uCC.value.copy(rigC.set(0, 0, 0).applyMatrix4(rig.matrixWorld));
        if (zoneW > .01) { mats[i].emissive.setRGB(RIM[i].r * .028 * zoneW, RIM[i].g * .028 * zoneW, RIM[i].b * .028 * zoneW); mats[i].emissiveIntensity = 1; mats[i].envMapIntensity *= 1 - .72 * zoneW; }   // the closing M carries its three accent colours
        { const pkW = lerp(A.lay === 'split' ? 1 : 0, B.lay === 'split' ? 1 : 0, ue); cu.uDk.value = 1 - .72 * Math.max(crackGate, lerp(A.burst ? 1 : 0, B.burst ? 1 : 0, ue) * .8); cu.uCap.value = lerp(.62, .34, Math.max(crackGate * .85, lerp(A.burst ? 1 : 0, B.burst ? 1 : 0, ue) * .8)); mats[i].envMapIntensity *= (1 - .3 * pkW) * (1 - .35 * crackGate); cu.uCap.value = Math.min(cu.uCap.value, lerp(.62, .3, zoneW)); cu.uCap.value = lerp(cu.uCap.value, Math.min(cu.uCap.value, .5), pkW);
          cu.uTint.value = (.042 + .05 * pk.hv[i] - .012 * pk.oth[i]) * pkW; cu.uRimI.value *= 1 + (1.1 * pk.hv[i] - .3 * pk.oth[i]) * pkW; mats[i].envMapIntensity *= 1 - .16 * pk.oth[i] * pkW; }   // one material for all three shards
        { const dsh = camera.position.distanceTo(sh.getWorldPosition(tW)), dfo = camera.position.distanceTo(tC.set(sm8.tx, sm8.ty, sm8.tz)); cu.uCoc.value = fxOn ? clamp(Math.abs(dsh - dfo) / (dfo * .22)) * .9 * (1 - Math.max(crackGate, shk.gate)) : 0; }
        const rf2 = refl[i]; rf2.position.set(sh.position.x, 2 * floorY - sh.position.y, sh.position.z); rf2.rotation.set(-sh.rotation.x, sh.rotation.y, -sh.rotation.z); rf2.scale.set(sh.scale.x, -sh.scale.y, sh.scale.z); }
    }
    reflMat.uniforms.uFl.value = rig.localToWorld(mWorld.set(0, floorY, 0)).y;
    /* the mirrored floor copy only runs while frames are healthy: on a starved GPU/CPU it broke into black square blocks */
    frEma += (dt - frEma) * .05; if (frEma > 26) reflOk = false; else if (frEma < 20) reflOk = true;
    reflG.visible = reflOk && !reduce && cur.sh > .01;
    reflMat.uniforms.uA.value = clamp(cur.sh * 2.4) * clamp(1 - exit.on * 1);
    { /* the M's light sweep: once when it assembles, again on hover, now and then on its own */
      const nowS = performance.now();
      if (sweep.v >= 1) sweep.v = -1;
      if (sweep.v >= -.5 && sweep.v < 1) { sweep.v += dt / 1700; sweep.a = Math.sin(clamp((sweep.v + 0.5) / 1.5) * Math.PI) * 1.3; } else sweep.a = 0;
      if (cur.sh > .2 && intro.done) {
        let hov = false; if (pAct) { const R0 = window.__gl.shardRect(0), R2 = window.__gl.shardRect(2); hov = R0 && R2 && ptr.x > R0.left && ptr.x < R2.right && ptr.y > Math.min(R0.top, R2.top) && ptr.y < Math.max(R0.bottom, R2.bottom); }
        if ((hov && !sweep.hov) || nowS - sweep.last > 9000) { if (sweep.v < -.5 && nowS - sweep.last > 1800) { sweep.v = -.5; sweep.last = nowS; } }
        sweep.hov = hov; }
      if (intro.fired && !sweep.fired) { sweep.fired = true; sweep.v = -.5; sweep.last = performance.now(); }
    }
    // lights follow the dim level so the M can recede into the dark without touching the world
    const dk = Math.max(cur.dim, orb.vis * .9);
    { const w0 = cur.w[0], w1 = cur.w[1], w2 = cur.w[2], ws = w0 + w1 + w2; const n = Math.max(1, ws); ACCc.setRGB((w0 * 1 + w1 * .64) / n, (w0 * .76 + w1 * .55 + w2 * .72) / n, (w0 * .3 + w1 + w2) / n); rimA.color.setRGB(1, 1, 1).lerp(ACCc, clamp(ws, 0, 1) * .08); rimB.color.setRGB(1, 1, 1).lerp(ACCc, clamp(ws, 0, 1) * .05); } key.intensity = LI.key * dk; rimA.intensity = LI.rimA * dk; rimB.intensity = LI.rimB * dk; hemi.intensity = LI.hemi * dk;
    if (!intro.fired) {
      const dmax = Math.max(...sp.map((s, i) => s.p.distanceTo(cv.copy(LA.p[i]).lerp(LB.p[i], ue))));
      if (dmax < .3 && now - intro.born > 600) { intro.fired = true; flash = .35; }
    }
    if (reduce && intro.go) intro.done = true;
    window.__glAssembled = intro.fired;

    /* camera: orbit the target, dolly to frame the span; composed on screen with a view offset */
    const wT = rig.localToWorld(cv.copy(tgt));
    if (!sm8.ok) { sm8.tx = wT.x; sm8.ty = wT.y; sm8.tz = wT.z; sm8.ok = true; }
    const kc = reduce ? 1 : Math.min(1, .08 * f60);
    sm8.tx += (wT.x - sm8.tx) * kc; sm8.ty += (wT.y - sm8.ty) * kc; sm8.tz += (wT.z - sm8.tz) * kc;
    const vfov = camera.fov * Math.PI / 180, hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    const dist = Math.max(cur.span / (2 * Math.tan(hfov / 2) * cur.fw), cur.spanH / (2 * Math.tan(vfov / 2) * cur.fh));
    const az = cur.az + (reduce ? 0 : ptr.nx * .1), el = cur.el + (reduce ? 0 : -ptr.ny * .06);
    scene.fog.near = Math.max(14, dist + 2); scene.fog.far = scene.fog.near + 20;   // fog is relative to the camera distance (portrait dollies far back)
    camera.position.set(sm8.tx + Math.sin(az) * Math.cos(el) * dist, sm8.ty + Math.sin(el) * dist, sm8.tz + Math.cos(az) * Math.cos(el) * dist);
    camera.up.set(0, 1, 0); camera.lookAt(sm8.tx, sm8.ty, sm8.tz); camera.rotateZ(cur.roll);
    const tailPx = keyPos.length ? Math.max(0, y - keyPos[keyPos.length - 1]) : 0, tail = tailPx / vh;   // the end M stays in its slot and dissolves into the footer (no drift into the nav)
    { const co = (1 - sm(clamp(tailPx / (vh * .2)))).toFixed(3); if (co !== canvas._o) { canvas._o = co; canvas.style.opacity = co; } }
    camera.setViewOffset(vw, vh, (.5 - cur.sx) * vw, (.5 - cur.sy + tail) * vh, vw, vh);
    camera.updateMatrixWorld();
    bgU.uCam.value.set(az * .3, el);

    /* shard → screen tiles (after the camera is final) */
    rig.updateMatrixWorld(true);
    for (let i = 0; i < 3; i++) { platStep(i, y, now, f60); retStep(i, y); }
    { const tm0 = performance.now(); fragStep(y, now, f60, t); shk.ms += (performance.now() - tm0 - shk.ms) * .1; } pickFx(lerp(A.lay === 'split' ? 1 : 0, B.lay === 'split' ? 1 : 0, ue), t);
    orbitStep(y, t);

    /* pointer → key light, soft shard repel */
    const pz = toScreen(cv.set(sm8.tx, sm8.ty, sm8.tz), scr).z;
    proj.set((ptr.x / vw) * 2 - 1, -(ptr.y / vh) * 2 + 1, pz).unproject(camera);
    const pp = pAct ? proj : proj.set(sm8.tx + Math.cos(t * .7) * 2.5, sm8.ty + Math.sin(t * 1.1) * 1.2, sm8.tz);
    cv.copy(camera.position).sub(pp).normalize();
    pl.position.copy(pp).addScaledVector(cv, 3.2);
    pl.intensity = (LI.pl + Math.sin(t * 1.7) * 2) * dk;
    key.position.set(camera.position.x + 4 + sv.p * 2.5, camera.position.y + 6 - sv.p * 4, camera.position.z);
    rimA.position.set(-7, 2 + sv.p * 6, -5); rimB.position.set(7, -2 - sv.p * 6, -4 + sv.p * 3);
    if (!reduce && pAct) {
      const R = Math.min(vw, vh) * .2;
      for (let i = 0; i < 3; i++) { toScreen(shards[i].getWorldPosition(cv), scr); const dx = scr.x - ptr.x, dy = scr.y - ptr.y, dd = Math.hypot(dx, dy);
        if (dd < R) { const f = (1 - dd / R) * .007 * f60; sp[i].pv.x += dx / (dd || 1) * f + ptr.vx * .0003; sp[i].pv.y -= dy / (dd || 1) * f + ptr.vy * .0003; } }
    }
    ptr.vx *= .85; ptr.vy *= .85;

    /* the ending: the M clicks back together with one soft flash */
    if (secs['#end']) {
      const e1 = keyPos[KEYS.findIndex(k2 => k2[2] === 'end1')];
      if (!endFired && y > e1 - vh * .12 && y < e1 + vh) { endFired = true; flash = Math.max(flash, .3); if (!reduce) { glowE = 1; window.__gl.glint(); sweep.v = -.5; sweep.last = performance.now(); } }
      if (endFired && y < e1 - vh * .6) endFired = false;
    }

    /* the ring of product screens: slots glide to the active product, cards scale in place */
    const ws = secs['#work'];
    if (ws) {
      const wp = clamp((y - ws.T) / Math.max(1, ws.H - vh));
      ringRot += (Math.min(4, Math.floor(wp * 5)) - ringRot) * Math.min(1, .045 * f60);
      window.__workIdx = Math.min(4, Math.floor(wp * 5));
    }
    cardsG.visible = cur.cards > .01;
    if (cardsG.visible) {
      const ins = [0, 0, 0, 0, 0];
      for (let g = 0; g < NC; g++) {
        const c = CD[g]; cardTarget(g, t, CT);
        c.p.copy(CT.p); c.q.copy(CT.q); c.s = CT.s * clamp(cur.cards);
        dummyM(c, ins[c.wi]++, c.wi);
      }
      cardSets.forEach(m => m.instanceMatrix.needsUpdate = true);
    }
    function dummyM(c, idx, wi) { cpv.set(1, 1, 1).multiplyScalar(Math.max(.0001, c.s)); const mat = DM.compose(c.p, c.q, cpv); cardSets[wi].setMatrixAt(idx, mat); }

    /* background details: contact shadow */
    toScreen(cv.set(sm8.tx, sm8.ty - 1.45, sm8.tz), scr);
    bgU.uSh.value.set(scr.x / vw, 1 - scr.y / vh, clamp(cur.fw * .55, .05, .6)); bgU.uShA.value = cur.sh * .6;
    { const w0 = cur.w[0], w1 = cur.w[1], w2 = cur.w[2], ws2 = Math.max(1, w0 + w1 + w2); bgU.uShC.value.setRGB(.5 + (w0 * .5 - w2 * .3) / ws2 * clamp(w0 + w1 + w2), .5 + (w0 * .22 + w1 * .0 + w2 * .3) / ws2 * clamp(w0 + w1 + w2), .55 + (w1 * .45 + w2 * .45 - w0 * .3) / ws2 * clamp(w0 + w1 + w2)); }
    bgU.uTime.value = t; bgTime.value = t;
    cardFog.value.set(scene.fog.color.r, scene.fog.color.g, scene.fog.color.b, Math.max(14, dist));

    /* post uniforms */
    flash *= Math.pow(.92, f60); glowE *= Math.pow(.975, f60); if (glowE < .003) glowE = 0;
    { const g2 = Math.max(crackGate, shk.gate), fl = Math.exp(-(((shk.e1 - .03) / .022) ** 2)) * (shk.act ? 1 : 0);
      pU.uFlash.value = reduce ? 0 : flash * .14 * (1 - g2) + fl * .08; pU.uBloom.value = bloomOn ? (.8 + glowE * .9) * (1 - g2) : 0;
      pU.uVel.value = sv.p * (1 - g2);
      pU.uDof.value = fxOn ? lerp(A.burst ? 1 : 0, B.burst ? 1 : 0, sm(clamp((ue - .45) / .55))) * (1 - g2) : 0; pU.uCA.value = fxOn ? .0032 * (1 - g2) * (1 - lerp(A.lay === 'split' ? 1 : 0, B.lay === 'split' ? 1 : 0, ue)) : 0;
      const sA = fxOn && shk.act ? sm(clamp(shk.e1 * 25)) * (1 - sm(clamp((shk.e1 - .02) / .3))) * .7 : 0;
      pU.uShock.value.set(shk.cx, shk.cy, .03 + .5 * Math.sqrt(Math.min(1, shk.e1 * 1.6)), sA); }
    ENVA.value = mobile0 || reduce ? 0 : t * .03;   // scroll no longer spins the studio env (that flipped the shards black/chrome) pU.uGl.value.set(glint.v, glint.on ? Math.sin(clamp((glint.v + .5) / 1.5) * Math.PI) : 0);

    /* render */
    renderer.setRenderTarget(rt); renderer.render(scene, camera);
    if (bloomOn) { brightMat.uniforms.tS.value = rt.texture; quad.material = brightMat; renderer.setRenderTarget(rtB); renderer.render(qScene, qCam); }
    pU.tS.value = rt.texture; pU.tB.value = rtB.texture; quad.material = postMat;
    renderer.setRenderTarget(null); renderer.render(qScene, qCam);
  }
  const DM = new THREE.Matrix4();
  if (window.gsap) window.gsap.ticker.add(() => frame(performance.now()));
  else { const loop = now => { requestAnimationFrame(loop); frame(now); }; requestAnimationFrame(loop); }
  if (window.__glIntroReq) window.__gl.intro();
}
boot().catch(fail);
