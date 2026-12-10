/* MIKODES platform pages: the live 3D shard (three r160).
   Same model (mikodes-m.glb), studio HDR, physical materials and lights as the mikodes.com home.
   One shard per page: Chain = gold metal, Connect = violet glass, Agent = cyan light.
   The canvas is the page background: it paints the colour grade and the violet beam, and the shard
   follows the anchors in the page: #shard-hero, #shard-mid (v5, optional) and #shard-end. Needs m-assets.js (embedded model + HDR)
   and the three importmap in the page head. If anything fails, html gets .nogl and the CSS fallback shows. */
(function () {
  'use strict';
  var html = document.documentElement, P = html.getAttribute('data-p') || 'connect';
  var cv = document.getElementById('gl'); if (!cv) return;
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function nogl(e) { if (e) console.warn('MIKODES 3D off:', e && e.message ? e.message : e); html.classList.add('nogl'); }
  function hasGL() { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
  if (!hasGL() || !window.MK_GLB) { nogl('no WebGL'); return; }
  function to(ms) { return new Promise(function (_, r) { setTimeout(function () { r(new Error('timeout')); }, ms); }); }
  function buf(s) { var b = atob(s), n = b.length, u = new Uint8Array(n); for (var i = 0; i < n; i++) u[i] = b.charCodeAt(i); return u.buffer; }
  function blob(s) { return URL.createObjectURL(new Blob([buf(s)])); }

  Promise.race([Promise.all([import('three'), import('three/addons/loaders/GLTFLoader.js'), import('three/addons/loaders/RGBELoader.js')]), to(15000)])
    .then(function (m) { return start(m[0], m[1].GLTFLoader, m[2].RGBELoader); })
    .catch(nogl);

  // v7 (owner 2026-12-08: "aby sedeli s main page"): the same look as the home now has (assets/home/gl.js).
  // Obsidian: a near-black glass body in a black studio; the platform colour lives only in a thin rim and in the cracks.
  var OBS = { col: 0x050506, met: .3, rough: .05, cc: 1, ccr: .015, tr: 0, emi: 0x000000, ei: 0, env: 2, att: 0xffffff, iri: .001 };
  var LOOK = { chain: OBS, connect: OBS, agent: OBS };
  var RIM = { chain: [1, .72, .22], connect: [.62, .5, 1], agent: [.2, .8, 1] };
  // neutral graphite worlds with a whisper of the platform colour in the glow only (the home's GR table)
  var GRADE = {
    chain:   { top: 0x141413, bot: 0x0b0b0c, glow: 0x8a7d62, gp: [.62, .6] },
    connect: { top: 0x151515, bot: 0x0b0b0c, glow: 0x7e7a88, gp: [.62, .6] },
    agent:   { top: 0x141414, bot: 0x0b0b0c, glow: 0x74787c, gp: [.62, .6] }
  };
  var POSE = { chain: [-.12, .62, .1], connect: [-.2, .9, .1], agent: [-.18, .5, .04] }; // v7: Connect shows its engraved side, like the home's monolith

  /* ---- v5 (owner 2026-12-08): the shard shatters and its pieces build the product screen ----
     The page marks its live console with data-shatter and loads screen.js (window.MK_SCREEN, a picture of that
     console, embedded so it also works from file://). As the console scrolls up, the shard trembles, breaks with
     a flash, and its pieces fly into the console's exact place; then the real HTML console takes over (class .on).
     Scrolling back up reverses it. No WebGL, reduced motion or ?noshatter: the console just shows. */
  var ACC = { chain: 0xFFC24D, connect: 0xA48CFF, agent: 0x00B8FF };
  var SVS = [
    'attribute vec2 aCen;attribute vec4 aRnd;attribute float aDel;attribute vec3 aBar;varying vec3 vB;',
    'uniform float uQ,uR;uniform vec3 uScreen,uShard;uniform vec2 uSize;',
    'varying vec2 vUv;varying float vF;varying vec3 vN;',
    'mat3 rotm(vec3 a,float g){a=normalize(a);float s=sin(g),c=cos(g),o=1.-c;',
    ' return mat3(o*a.x*a.x+c,o*a.x*a.y-a.z*s,o*a.z*a.x+a.y*s, o*a.x*a.y+a.z*s,o*a.y*a.y+c,o*a.y*a.z-a.x*s, o*a.z*a.x-a.y*s,o*a.y*a.z+a.x*s,o*a.z*a.z+c);}',
    'float io(float t){return t<.5?4.*t*t*t:1.-pow(-2.*t+2.,3.)/2.;}',
    'void main(){vUv=uv;vB=aBar;',
    ' float f=clamp((uQ-aDel*.42)/.58,0.,1.);float e=io(f);vF=f;',
    ' float th=-(1.-smoothstep(0.,1.,uQ))*.55;mat3 tl=mat3(1.,0.,0.,0.,cos(th),sin(th),0.,-sin(th),cos(th));',
    ' vec3 loc=vec3((position.xy-aCen)*uSize,0.)*mix(.42,1.,smoothstep(0.,.8,f));',
    ' mat3 rm=rotm(aRnd.xyz+vec3(.001),(1.-e)*(3.+aRnd.w*7.));',
    ' vec3 from=uShard+aRnd.xyz*uR*.55;vec3 to=uScreen+tl*vec3(aCen*uSize,0.);',
    ' vec3 burst=(normalize(aRnd.xyz+vec3(.001))*uR*1.6+vec3(0.,0.,2.5+aRnd.w*3.))*sin(3.14159*f);',
    ' vec3 c=mix(from,to,e)+burst*(1.-e*.5);vN=rm*(tl*vec3(0.,0.,1.));',
    ' gl_Position=projectionMatrix*modelViewMatrix*vec4(c+rm*(tl*loc),1.);}'
  ].join('\n');
  var SFS = [
    'uniform sampler2D uTex;uniform vec3 uCol,uAcc;varying vec2 vUv;varying float vF;varying vec3 vN;varying vec3 vB;',
    'void main(){vec3 n=normalize(vN);vec3 L=normalize(vec3(.35,.55,1.));',
    ' float dif=.45+.55*abs(dot(n,L));float sp=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),28.);',
    ' vec3 sh=uCol*dif+vec3(sp)*.9+uAcc*.12;vec3 tx=texture2D(uTex,vUv).rgb;float k=smoothstep(.5,.92,vF);',
    ' vec3 col=gl_FrontFacing?mix(sh,tx,k):sh*.7;col+=uAcc*(1.-k)*(.18+sp*.4);',
    ' col+=uAcc*pow(1.-abs(n.z),2.)*.3*(1.-k);', // v7: obsidian pieces catch the platform colour on their edges, like the home's rim
    ' float ed=min(min(vB.x,vB.y),vB.z);float hot=sin(3.14159*clamp(vF,0.,1.));float rim=(1.-smoothstep(0.,.075,ed))*hot;',
    ' col+=(uAcc*1.3+vec3(.3))*rim+uAcc*hot*.08;',
    ' gl_FragColor=vec4(col,1.);',
    '#include <colorspace_fragment>',
    '}'
  ].join('\n');
  /* v6: sparks and a shockwave ring at the moment the shard breaks (scroll-scrubbed like the rest) */
  var SPV = 'attribute vec3 aDir;attribute vec2 aS;uniform float uQ,uR,uPx;uniform vec3 uC;varying float vA;' +
    'void main(){float t=clamp(uQ,0.,1.);float e=1.-pow(1.-t,2.4);vec3 p=uC+aDir*uR*(.2+e*aS.y*3.);' +
    'gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);vA=(1.-t)*(1.-t);gl_PointSize=uPx*aS.x*(6.-3.5*t);}';
  var SPF = 'uniform vec3 uCol;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=1.-smoothstep(0.,1.,d);a*=a;' +
    'gl_FragColor=vec4((uCol*1.25+vec3(.55)*a)*a*vA,1.);}';
  var RGF = 'varying vec2 vUv;uniform float uT;uniform vec3 uCol;void main(){float d=length(vUv-.5)*2.;float w=.03+.06*uT;' +
    'float a=exp(-pow((d-uT)/w,2.))*(1.-uT)*(1.-uT);gl_FragColor=vec4((uCol+vec3(.3))*a*1.15,1.);}';
  async function shatter(THREE, S, L) {
    var mob = innerWidth <= 820, src = (mob && S.m) ? S.m : (S.d || S.m); if (!src || !src.src) return null;
    var tex = await new THREE.TextureLoader().loadAsync(src.src);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    var asp = (src.w || 16) / (src.h || 10), N = mob ? 230 : 540;
    var cols = Math.max(5, Math.round(Math.sqrt(N / 2 * asp))), rows = Math.max(5, Math.round(N / 2 / cols));
    var seed = 11; function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    var G = [], i, j;
    for (j = 0; j <= rows; j++) for (i = 0; i <= cols; i++) {
      var x = i / cols - .5, y = .5 - j / rows;
      if (i > 0 && i < cols) x += (rnd() - .5) * .7 / cols;
      if (j > 0 && j < rows) y += (rnd() - .5) * .7 / rows;
      G.push([x, y]);
    }
    var pos = [], cen = [], r4 = [], del = [], uv = [], bar = [];
    function tri(a, b, c) {
      var cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, r = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1, rnd()];
      var d = Math.min(1, Math.max(0, (.5 - cy) * .62 + rnd() * .38));
      [a, b, c].forEach(function (v, q) { pos.push(v[0], v[1], 0); cen.push(cx, cy); r4.push(r[0], r[1], r[2], r[3]); del.push(d); uv.push(v[0] + .5, v[1] + .5); bar.push(q === 0 ? 1 : 0, q === 1 ? 1 : 0, q === 2 ? 1 : 0); });
    }
    for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) {
      var k = j * (cols + 1) + i, a = G[k], b = G[k + 1], c = G[k + cols + 1], d2 = G[k + cols + 2];
      if (rnd() < .5) { tri(a, c, b); tri(b, c, d2); } else { tri(a, c, d2); tri(a, d2, b); }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aCen', new THREE.Float32BufferAttribute(cen, 2));
    g.setAttribute('aRnd', new THREE.Float32BufferAttribute(r4, 4));
    g.setAttribute('aDel', new THREE.Float32BufferAttribute(del, 1));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aBar', new THREE.Float32BufferAttribute(bar, 3));
    var acc = new THREE.Color(ACC[P] || 0xA48CFF);
    var u = { uQ: { value: 0 }, uR: { value: 1 }, uScreen: { value: new THREE.Vector3() }, uShard: { value: new THREE.Vector3() },
      uSize: { value: new THREE.Vector2(1, 1) }, uTex: { value: tex }, uCol: { value: new THREE.Color(L.col) }, uAcc: { value: acc } };
    var mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: SVS, fragmentShader: SFS }));
    mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 2;
    var fu = { uA: { value: 0 }, uCol: { value: acc.clone() } };
    var flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: fu, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vUv;uniform float uA;uniform vec3 uCol;void main(){float d=length(vUv-.5)*2.;float g=exp(-d*d*5.)*uA;gl_FragColor=vec4((uCol*.3+vec3(.8,.84,.88))*g,1.);}' }));
    flash.frustumCulled = false; flash.visible = false; flash.renderOrder = 3;
    var NS = mob ? 90 : 220, sd = [], ss = [], sp0 = [];
    for (i = 0; i < NS; i++) {
      var a1 = rnd() * Math.PI * 2, c1 = rnd() * 2 - 1, s1 = Math.sqrt(1 - c1 * c1);
      sd.push(s1 * Math.cos(a1), s1 * Math.sin(a1), Math.abs(c1) * 1.4); ss.push(.45 + rnd() * .9, .8 + rnd() * 2.4); sp0.push(0, 0, 0);
    }
    var sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp0, 3));
    sg.setAttribute('aDir', new THREE.Float32BufferAttribute(sd, 3));
    sg.setAttribute('aS', new THREE.Float32BufferAttribute(ss, 2));
    var su = { uQ: { value: 0 }, uR: { value: 1 }, uC: { value: new THREE.Vector3() }, uPx: { value: Math.min(devicePixelRatio || 1, mob ? 1.25 : 1.5) }, uCol: { value: acc.clone() } };
    var sp = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: su, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: SPV, fragmentShader: SPF }));
    sp.frustumCulled = false; sp.visible = false; sp.renderOrder = 4;
    var ru = { uT: { value: 0 }, uCol: { value: acc.clone() } };
    var ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: ru, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: RGF }));
    ring.frustumCulled = false; ring.visible = false; ring.renderOrder = 3;
    return { mesh: mesh, flash: flash, u: u, fu: fu, sp: sp, su: su, ring: ring, ru: ru, on: false, since: 0, p0: .16 };
  }

  async function start(THREE, GLTFLoader, RGBELoader) {
    var gltf = await new GLTFLoader().loadAsync(blob(window.MK_GLB));
    var hdr = null; try { if (window.MK_HDR) hdr = await new RGBELoader().loadAsync(blob(window.MK_HDR)); } catch (e) { hdr = null; }
    var V = THREE.Vector3, mobile = innerWidth <= 760;

    var renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;

    var scene = new THREE.Scene();
    var pm = new THREE.PMREMGenerator(renderer);
    { /* v7: the home's neutral black studio (one big softbox, tall strips, a top strip, a back rim strip; no colour anywhere).
         Its long thin panels give the obsidian its long white edge highlights. */
      var st = new THREE.Scene(); st.background = new THREE.Color(0x020203);
      var panel = function (w, h, I, x, y, z, soft) {
        var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false,
          uniforms: { I: { value: I }, S: { value: soft } },
          vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: 'varying vec2 vUv;uniform float I,S;void main(){vec2 d=abs(vUv-.5)*2.;float e=1.-smoothstep(1.-S,1.,max(d.x,d.y));gl_FragColor=vec4(vec3(I*e),1.);}' }));
        m.position.set(x, y, z); m.lookAt(0, 0, 0); st.add(m);
      };
      panel(9, 6, 3.2, -6, 7, 9, .5); panel(1.6, 12, 6, -11, 1, 1, .35); panel(1.6, 12, 4.5, 11, 0, -2, .35);
      panel(14, 1.3, 3.2, 0, 10, -2, .4); panel(12, 1, 4, 0, 2, -11, .4); panel(10, 2.5, .5, 0, -4, 10, .8);
      scene.environment = pm.fromScene(st, .02).texture;
    }
    pm.dispose(); if (hdr) hdr.dispose();

    var cam = new THREE.PerspectiveCamera(32, 1, .1, 120); cam.position.set(0, 0, 14);
    var key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(4, 6, 7); scene.add(key);
    var rimA = new THREE.DirectionalLight(0xf4f4f6, 1.1); rimA.position.set(-7, 2, -5); scene.add(rimA);
    var rimB = new THREE.DirectionalLight(0xffffff, 1.6); rimB.position.set(7, -2, -4); scene.add(rimB);
    var pl = new THREE.PointLight(0xffffff, 14, 16, 1.6); pl.position.set(0, 0, 5); scene.add(pl);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x151515, .25));

    // v7 background: the home's graphite world, one soft diagonal haze (grey, a whisper of the platform colour), no beam colour
    var G = GRADE[P] || GRADE.connect, C = function (h) { return new THREE.Color(h); };
    var bgU = { uTop: { value: C(G.top) }, uBot: { value: C(G.bot) }, uGlow: { value: C(G.glow) }, uBeam: { value: new THREE.Color().setRGB(.34, .34, .36) }, // raw, as the home's shader has it
      uGP: { value: new THREE.Vector2(G.gp[0], G.gp[1]) }, uRes: { value: new THREE.Vector2(1, 1) }, uAmt: { value: 1 }, uScroll: { value: 0 } };
    var bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: bgU, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: [
        'varying vec2 vUv;uniform vec3 uTop,uBot,uGlow,uBeam;uniform vec2 uGP,uRes;uniform float uAmt,uScroll;',
        'void main(){vec2 uv=vUv;float asp=uRes.x/max(uRes.y,1.);',
        'vec3 col=mix(uBot,uTop,smoothstep(-.1,1.1,uv.y));',
        // the haze band, as on the home: along (1,-.9), widening as it goes, drifting a little with the scroll
        'vec2 p=(uv-vec2(.5,.55+uScroll*.1))*vec2(asp,1.);vec2 dir=normalize(vec2(1.,-.9)),nrm=vec2(-dir.y,dir.x);',
        'float al=dot(p,dir),ac=dot(p,nrm)+.03*sin(al*2.3+uScroll*6.);',
        'float w=.2+.09*al,bm=exp(-ac*ac/(w*w))*smoothstep(-1.7,-.3,al)*(1.-smoothstep(.5,1.9,al));',
        'vec3 hz=mix(uGlow*.3,uBeam,smoothstep(-.7,1.,al));col+=hz*bm*.2+uGlow*exp(-ac*ac/(w*w*10.))*.02;',
        // a soft light where the shard (later the console) is
        'vec2 d=(uv-uGP)*vec2(asp,1.);col+=uGlow*exp(-dot(d,d)*3.6)*.1*uAmt;',
        'vec2 q=(uv-.5)*vec2(1.,1.1);col*=1.-dot(q,q)*.6;',
        'col+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;',
        'gl_FragColor=vec4(max(col,0.),1.);',
        '}'].join('\n')
    }));
    bg.frustumCulled = false; bg.renderOrder = -10; scene.add(bg);

    // the shard: baked to its own centre
    var name = { chain: 'Shard_Chain', connect: 'Shard_Connect', agent: 'Shard_Agent' }[P] || 'Shard_Connect';
    gltf.scene.updateMatrixWorld(true);
    var src = gltf.scene.getObjectByName(name); if (!src || !src.geometry) throw new Error('GLB is missing ' + name);
    var geo = src.geometry.clone(); geo.applyMatrix4(src.matrixWorld); geo.computeBoundingBox();
    var cen = geo.boundingBox.getCenter(new V()); geo.translate(-cen.x, -cen.y, -cen.z); geo.computeBoundingBox(); geo.computeBoundingSphere();
    var R = geo.boundingSphere.radius;
    var L = LOOK[P] || LOOK.connect;
    var mat = new THREE.MeshPhysicalMaterial({ color: L.col, metalness: L.met, roughness: L.rough, clearcoat: L.cc, clearcoatRoughness: L.ccr,
      transmission: L.tr, thickness: 2, ior: 1.5, attenuationDistance: 1.3, attenuationColor: L.att,
      emissive: L.emi, emissiveIntensity: L.ei, envMapIntensity: L.env, specularIntensity: 1, iridescence: L.iri, iridescenceIOR: 2.2, iridescenceThicknessRange: [260, 920] });
    // v7: the home's obsidian shader: a thin rim in the platform colour, a soft shoulder (a flat face never blows out to white)
    // and hairline cracks that spread over the glass before it breaks (uCrack 0..1, driven by the scroll below)
    var rc = RIM[P] || RIM.connect;
    // the rim is the platform colour softened toward white, as on the home where a platform is in view
    var cu = { uRimC: { value: new THREE.Color().setRGB(rc[0], rc[1], rc[2]).lerp(new THREE.Color(1, 1, 1), .4) }, uRimI: { value: .45 }, uCrack: { value: 0 }, uPulse: { value: 0 },
      uSeed: { value: 3.7 }, uR: { value: R } };
    mat.customProgramCacheKey = function () { return 'obs7c'; };
    mat.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, cu);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;varying vec3 vObjN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;vObjN = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', [
        '#include <common>',
        'varying vec3 vObj;varying vec3 vObjN;uniform float uCrack,uPulse,uSeed,uR,uRimI;uniform vec3 uRimC;',
        'vec2 ch2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}',
        'float crackEdge(vec2 p){vec2 ip=floor(p),fp=fract(p);float d1=9.,d2=9.;',
        ' for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));vec2 o=ch2(ip+g+uSeed);float d=length(g+o-fp);',
        '  if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}',
        ' return d2-d1;}'].join('\n'))
        .replace('#include <opaque_fragment>', [
          '{float lm=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));if(lm>.62)outgoingLight*=(.62+(1.-exp(-(lm-.62)*2.2))*.34)/lm;}',
          '{vec3 nv=normalize(normal),vv=normalize(vViewPosition);float fr=pow(1.-clamp(dot(nv,vv),0.,1.),5.6);outgoingLight+=uRimC*fr*uRimI;}',
          'if(uCrack>.001){',
          // cracks on the plane each face mostly lies in (a box has big side faces: xy alone smeared them into dashes)
          ' vec3 an=abs(normalize(vObjN));vec2 pl=an.z>=max(an.x,an.y)?vObj.xy:(an.x>=an.y?vObj.zy:vObj.xz);',
          ' vec2 q=pl/uR*1.8+vec2(uSeed);q+=.16*vec2(sin(q.y*3.1),cos(q.x*2.7));',
          ' float e=crackEdge(q),aa=clamp(fwidth(e),.0015,.06);',
          ' float ln=1.-smoothstep(aa*.3,aa*(1.15+.35*uCrack),e);',
          ' float e2=crackEdge(q*2.3+4.1)+.09,aa2=clamp(fwidth(e2),.0015,.06);ln=max(ln,(1.-smoothstep(aa2*.3,aa2*1.05,e2))*.5);',
          ' float reach=uCrack*1.55,dist0=length(vObj/uR-vec3(.15,.1,0.)*sin(uSeed));',
          ' float front=smoothstep(reach,reach-.3,dist0);',
          ' float wave=exp(-pow((dist0-reach+.16)/.2,2.));', // light runs along the cracks as they spread
          ' vec3 hot=mix(vec3(1.,.9,.74),mix(vec3(.8,.9,1.),uRimC,.5),smoothstep(.2,.9,dist0))*(1.3+wave*1.5+uPulse*1.1);',
          ' outgoingLight=mix(outgoingLight,hot,ln*front*min(1.,uCrack*4.));',
          '}',
          '#include <opaque_fragment>'].join('\n'));
    };
    var shard = new THREE.Mesh(geo, mat);
    var rig = new THREE.Group(); rig.add(shard); scene.add(rig);
    var pose = window.MK_POSE || POSE[P] || POSE.connect; // MK_POSE: a test hook to try poses
    var SC = document.querySelector('[data-shatter]'), SH8 = null;
    if (SC && window.MK_SCREEN && !RM && !/noshatter/.test(location.search)) {
      try { SH8 = await shatter(THREE, window.MK_SCREEN, L); } catch (e) { console.warn('MIKODES shatter off:', e && e.message ? e.message : e); SH8 = null; }
      if (SH8) { scene.add(SH8.mesh); scene.add(SH8.flash); scene.add(SH8.ring); scene.add(SH8.sp); html.classList.add('shatter'); }
    }
    // with no end anchor, the glow moves behind the closing headline
    var END = !document.getElementById('shard-end') && document.querySelector('section.end');

    // anchors
    var A = ['shard-hero', 'shard-mid', 'shard-end'].map(function (id) { return document.getElementById(id); }).filter(Boolean);
    var SCL = { 'shard-hero': 1.05, 'shard-mid': .9, 'shard-end': .82 };
    // v5: light paper sheets (.x-sheet) slide over the canvas; skip drawing while one covers the whole screen
    var SH = Array.prototype.slice.call(document.querySelectorAll('.x-sheet'));
    function covered() { for (var i = 0; i < SH.length; i++) { var r = SH[i].getBoundingClientRect(); if (r.top <= 0 && r.bottom >= vh) return true; } return false; }
    var W = 1, H = 1, vw = innerWidth, vh = innerHeight;
    function resize() {
      vw = innerWidth; vh = innerHeight; renderer.setSize(vw, vh, false); cam.aspect = vw / vh; cam.updateProjectionMatrix();
      H = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.position.z; W = H * cam.aspect; bgU.uRes.value.set(vw, vh); dirty = 2;
    }
    var tgt = new V(), pos = new V(0, 0, 0), sc = 0, tsc = 1, intro = RM ? 1 : 0, dirty = 2, lastY = -1, onScreen = true, curA = null;
    function target() {
      var best = null, bel = null, bd = 1e9, mid = vh / 2;
      A.forEach(function (a) { var r = a.getBoundingClientRect(); if (!r.height) return; var dd = Math.abs(r.top + r.height / 2 - mid); if (dd < bd) { bd = dd; best = r; bel = a; } });
      if (!best) return false;
      var cx = best.left + best.width / 2, cy = best.top + best.height / 2;
      tgt.set((cx / vw * 2 - 1) * W, -(cy / vh * 2 - 1) * H, 0);
      var wh = Math.min(best.height / vh * 2 * H, best.width / vw * 2 * W);
      tsc = wh / (2 * R) * (SCL[bel.id] || 1);
      var switched = curA !== bel; curA = bel; return switched;
    }
    // the point light follows the pointer (as on the home); before the first move it waits up and to the left, like the softbox
    var px = window.MK_PX != null ? window.MK_PX : -.35, py = window.MK_PY != null ? window.MK_PY : .4, spx = px, spy = py, vel = 0, svel = 0;
    addEventListener('pointermove', function (e) { px = e.clientX / vw * 2 - 1; py = -(e.clientY / vh * 2 - 1); dirty = 2; }, { passive: true });
    addEventListener('resize', resize); resize();
    addEventListener('scroll', function () { dirty = 2; }, { passive: true });

    var clock = new THREE.Clock(), t = 0, first = true;
    function frame() {
      requestAnimationFrame(frame);
      var dt = Math.min(clock.getDelta(), .05); t += dt;
      var y = window.scrollY || 0;
      if (y !== lastY) { dirty = 2; vel = (y - lastY) / Math.max(dt, .008); lastY = y; } else vel *= .9;
      var switched = target();
      var off = Math.abs(pos.y) > H + R * sc * 1.6 || Math.abs(pos.x) > W + R * sc * 1.6;
      if (switched && off) { pos.copy(tgt); pos.y += tgt.y > 0 ? 2 : -2; }
      var k = RM ? 1 : 1 - Math.exp(-dt * 5.5);
      pos.lerp(tgt, k);
      if (intro < 1) { intro = Math.min(1, intro + dt / 1.8); dirty = 2; }
      var ei = intro < 1 ? 1 + 2.70158 * Math.pow(intro - 1, 3) + 1.70158 * Math.pow(intro - 1, 2) : 1; // easeOutBack
      sc += (tsc - sc) * (RM ? 1 : 1 - Math.exp(-dt * 4));
      onScreen = !(Math.abs(pos.y) > H + R * sc * 1.4 || Math.abs(pos.x) > W + R * sc * 1.4);
      if (onScreen) dirty = Math.max(dirty, 1);
      if (!dirty && !first) return;
      if (!first && SH.length && covered()) return;
      dirty = Math.max(0, dirty - 1);

      spx += (px - spx) * (1 - Math.exp(-dt * 3)); spy += (py - spy) * (1 - Math.exp(-dt * 3));
      svel += (Math.max(-3000, Math.min(3000, vel)) - svel) * (1 - Math.exp(-dt * 4));
      var idle = RM ? 0 : 1;
      rig.position.set(pos.x, pos.y + Math.sin(t * .8) * .07 * idle, 0);
      rig.scale.setScalar(Math.max(.0001, sc * ei));
      shard.rotation.set(pose[0] + Math.sin(t * .37) * .1 * idle - spy * .22 + svel * .00006,
        pose[1] + Math.sin(t * .5) * .32 * idle + spx * .35 + y * .0011 + (1 - ei) * 2.2,
        pose[2] + Math.sin(t * .29) * .05 * idle - svel * .00004);
      pl.position.set(spx * W * .9, spy * H * .9, 5);
      // v5: the shard breaks into the product screen as the console comes up
      var shq = -1, U = null;
      if (SH8) {
        var rr = SC.getBoundingClientRect(), pp = Math.min(1, Math.max(0, (vh - rr.top) / (vh * .8))), pre = Math.min(1, pp / SH8.p0);
        shq = Math.min(1, Math.max(0, (pp - SH8.p0) / (1 - SH8.p0)));
        if (pre > 0 && shq <= 0) {
          var tr = pre * pre * pre * .05 * R;
          rig.position.x += (Math.sin(t * 61) + Math.sin(t * 37)) * tr; rig.position.y += Math.sin(t * 53) * tr; dirty = 2;
        }
        // v7: hairline cracks spread over the obsidian while the console is still below the fold, the rim heats up, then it breaks
        // (from the first scroll, so the hero opens on clean glass)
        var ck = Math.min(1, Math.max(0, (window.scrollY || 0) / (vh * .42)));
        cu.uCrack.value = ck * ck * (3 - 2 * ck); cu.uPulse.value = pre * pre; cu.uRimI.value = .45 + pre * pre * 1.5;
        if (ck > 0 && ck < 1) dirty = 2;
        // after the screen has scrolled away the M is whole again and flies to the next anchor (#shard-mid, #shard-end)
        var back = rr.bottom < vh * .1 && curA && curA.id !== 'shard-hero';
        if (back) { cu.uCrack.value = 0; cu.uPulse.value = 0; cu.uRimI.value = .6; }
        shard.visible = shq <= 0 || back;
        U = SH8.u; U.uQ.value = shq; U.uShard.value.copy(rig.position); U.uR.value = R * sc;
        U.uScreen.value.set(((rr.left + rr.width / 2) / vw * 2 - 1) * W, -((rr.top + rr.height / 2) / vh * 2 - 1) * H, 0);
        U.uSize.value.set(rr.width / vw * 2 * W, rr.height / vh * 2 * H);
        var want = shq >= .93;
        if (want !== SH8.on) { SH8.on = want; SC.classList.toggle('on', want); SH8.since = t; }
        SH8.mesh.visible = shq > 0 && !(SH8.on && t - SH8.since > .35);
        if (SH8.on && t - SH8.since <= .7) dirty = 2;
        var fa = shq > 0 && shq < .14 ? Math.sin(Math.PI * shq / .14) : 0;
        SH8.fu.uA.value = fa * .8; SH8.flash.visible = fa > .002;
        SH8.flash.position.copy(rig.position); SH8.flash.scale.setScalar(R * sc * 3.6);
        var rT = shq > 0 && shq < .26 ? shq / .26 : -1; SH8.ring.visible = rT >= 0;
        if (rT >= 0) { SH8.ru.uT.value = rT; SH8.ring.position.copy(rig.position); SH8.ring.scale.setScalar(R * sc * 9); }
        var sT = shq > 0 && shq < .38 ? shq / .38 : -1; SH8.sp.visible = sT >= 0;
        if (sT >= 0) { SH8.su.uQ.value = sT; SH8.su.uC.value.copy(rig.position); SH8.su.uR.value = R * sc; }
      }
      // glow follows the shard, the beam drifts with the page
      var gx = (pos.x / W + 1) / 2, gy = (pos.y / H + 1) / 2;
      var gfix = false;
      if (U && shq > 0) { gx += ((U.uScreen.value.x / W + 1) / 2 - gx) * shq; gy += ((U.uScreen.value.y / H + 1) / 2 - gy) * shq; gfix = true; }
      if (END) { var er = END.getBoundingClientRect(); if (er.top < vh && er.bottom > 0) { var k2 = Math.min(1, (vh - er.top) / (vh * .6)); gx += ((er.left + er.width / 2) / vw - gx) * k2; gy += (1 - (er.top + er.height * .42) / vh - gy) * k2; gfix = gfix || k2 > .2; } }
      bgU.uGP.value.set(Math.min(1.15, Math.max(-.15, gx)), Math.min(1.25, Math.max(-.25, gy)));
      bgU.uAmt.value = onScreen || gfix ? 1 : .25;
      var maxS = Math.max(1, document.documentElement.scrollHeight - vh); bgU.uScroll.value = y / maxS;
      renderer.render(scene, cam);
      if (first) { first = false; html.classList.add('gl-on'); }
    }
    frame();
  }
})();
