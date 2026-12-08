
import * as THREE from 'three';
import {scene,mainGroup,clock,camera} from './scene.js';
import {CONFIG,STATE} from './config.js';
import {Particle,particleSystem} from './particle.js';
let sky,leaves,phase=0;
const TAU=Math.PI*2,rand=(a,b)=>a+Math.random()*(b-a);
export function initAurora(){
 const geo=new THREE.SphereGeometry(180,32,20);
 const mat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{time:{value:0}},vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:
 'precision highp float;varying vec3 vP;uniform float time;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){vec3 d=normalize(vP);float x=atan(d.x,d.z),y=d.y;vec3 c=mix(vec3(.003,.009,.026),vec3(.016,.075,.119),smoothstep(-.5,.04,y)*(1.-smoothstep(.0,.7,y)));for(int i=0;i<3;i++){float k=float(i);float w=.14+k*.11+.105*sin(x*3.1+k*1.9+time*.065)+.043*sin(x*7.8-k+time*.04);float h=y-w;float curtain=exp(-abs(h)*30.)*.44+exp(-max(h,0.)*9.)*smoothstep(-.022,.025,h)*.17;float rib=.55+.45*sin(x*94.+sin(x*17.)*3.+k);vec3 co=mix(vec3(.015,.59,.40),vec3(.23,.16,.62),k/2.);c+=co*curtain*(.45+.55*rib)*smoothstep(-.1,.06,y);}vec2 uv=vec2(x,y)*vec2(290.,150.);float rnd=hash(floor(uv));float st=1.-smoothstep(.02,.21,length(fract(uv)-.5));c+=vec3(.7,.85,1.)*st*step(.994,rnd)*smoothstep(-.04,.15,y);gl_FragColor=vec4(c,1.);}'});sky=new THREE.Mesh(geo,mat);sky.frustumCulled=false;scene.add(sky);
 const floor=new THREE.Mesh(new THREE.CircleGeometry(95,96),new THREE.MeshStandardMaterial({color:0x25435a,metalness:.27,roughness:.5}));floor.rotation.x=-Math.PI/2;floor.position.y=-12.35;scene.add(floor);
 // Mountains arranged around the stage, with faceted blue slopes and bright snow caps.
 for(let i=0;i<34;i++){let a=i*TAU/34,r=rand(55,76),h=rand(8,24),w=rand(5,13);let m=new THREE.Mesh(new THREE.ConeGeometry(w,h,5),new THREE.MeshStandardMaterial({color:0x294a68,roughness:1,flatShading:true}));m.position.set(Math.sin(a)*r,-12+h*.42,Math.cos(a)*r);m.rotation.y=rand(0,TAU);scene.add(m);
 let cap=new THREE.Mesh(new THREE.ConeGeometry(w*.36,h*.36,5),new THREE.MeshStandardMaterial({color:0x94bdcf,roughness:.9,flatShading:true}));cap.position.copy(m.position);cap.position.y+=h*.32;cap.rotation.y=m.rotation.y;scene.add(cap);}
 const n=CONFIG.activeQuality==='high'?46000:CONFIG.activeQuality==='medium'?30000:22000;
 const pos=new Float32Array(n*3),scatter=new Float32Array(n*3),colors=new Float32Array(n*3),sizes=new Float32Array(n),seeds=new Float32Array(n);
 const palette=[0x156039,0x258a53,0x449c55,0x78bd70,0xffc568,0xffe6b0,0xfff8db].map(c=>new THREE.Color(c));
 for(let i=0;i<n;i++){let u=Math.random(),a=rand(0,TAU),kind=Math.random(),rmax=CONFIG.particles.treeRadius*(1-u),tier=.80+.20*Math.cos(u*TAU*10),r=rmax*tier*Math.pow(Math.random(),.25);if(kind>.76){r=rmax*rand(.78,1.08);a=u*TAU*8.5+rand(-.13,.13);}
 pos.set([Math.cos(a)*r,u*24-12,Math.sin(a)*r],i*3);let rr=rand(10,34),az=rand(0,TAU),z=rand(-1,1),rho=Math.sqrt(1-z*z);scatter.set([rr*rho*Math.cos(az),rr*z,rr*rho*Math.sin(az)],i*3);
 let c=palette[kind<.25?0:kind<.48?1:kind<.62?2:kind<.72?3:kind<.85?4:kind<.96?5:6];colors.set([c.r,c.g,c.b],i*3);sizes[i]=kind>.85?rand(.9,2.1):rand(.55,1.35);seeds[i]=rand(0,TAU)}
 const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pos,3));pg.setAttribute('scatter',new THREE.BufferAttribute(scatter,3));pg.setAttribute('tint',new THREE.BufferAttribute(colors,3));pg.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));pg.setAttribute('seed',new THREE.BufferAttribute(seeds,1));
 const pm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{time:{value:0},spread:{value:0},pixel:{value:Math.min(devicePixelRatio,CONFIG.render.pixelRatio)}},vertexShader:'attribute vec3 scatter,tint;attribute float aSize,seed;uniform float time,spread,pixel;varying vec3 vC;varying float tw;void main(){vec3 p=mix(position,scatter,spread);p.x+=sin(time*.7+seed)*.06;p.z+=cos(time*.7+seed)*.06;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*pixel*50./max(10.,-mv.z),1.,8.);vC=tint;tw=.45+.55*pow(.5+.5*sin(time*2.+seed),3.);}',fragmentShader:'precision mediump float;varying vec3 vC;varying float tw;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;if(r>1.)discard;float a=(exp(-r*r*6.)*.78+exp(-r*r*18.)*.34)*tw;gl_FragColor=vec4(vC*1.55,a);}'});
 leaves=new THREE.Points(pg,pm);leaves.frustumCulled=false;mainGroup.add(leaves);
 // Gift box with actual ribbon geometry and bow loops, animated by the upstream Particle class.
 const boxGeo=new THREE.BoxGeometry(1,1,1),ribGeo=new THREE.BoxGeometry(1.012,1.012,.14),lidGeo=new THREE.BoxGeometry(1.055,.13,1.055),bowGeo=new THREE.TorusGeometry(.23,.055,8,18);
 const wrap=[0xb82039,0x208d69,0xce9a38,0x225eb0,0xeee0cd].map(c=>new THREE.MeshStandardMaterial({color:c,metalness:.45,roughness:.26}));
 const gold=new THREE.MeshStandardMaterial({color:0xffd78a,metalness:.77,roughness:.18,emissive:0x392000,emissiveIntensity:.15});
 for(let i=0;i<32;i++){let group=new THREE.Group(),s=rand(.65,1.4),a=i*TAU/32,r=rand(5.3,8.8),body=new THREE.Mesh(boxGeo,wrap[i%wrap.length]);group.add(body);let lid=new THREE.Mesh(lidGeo,wrap[i%wrap.length]);lid.position.y=.48;group.add(lid);let rb=new THREE.Mesh(ribGeo,gold);group.add(rb);let rb2=new THREE.Mesh(ribGeo,gold);rb2.rotation.y=Math.PI/2;group.add(rb2);for(let j of [-1,1]){let bow=new THREE.Mesh(bowGeo,gold);bow.position.set(j*.20,.63,0);bow.rotation.z=j*.44;bow.scale.set(1,.65,1);group.add(bow)}group.scale.setScalar(s);mainGroup.add(group);const part=new Particle(group,'GIFT');part.posTree.set(Math.cos(a)*r,-11.85+s*.5,Math.sin(a)*r);particleSystem.push(part)}
 // Ground halo follows the tree, creates an illuminated stage.
 const ring=new THREE.Mesh(new THREE.RingGeometry(8.9,8.98,150),new THREE.MeshBasicMaterial({color:0xffce7f,transparent:true,opacity:.75,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=-12.22;scene.add(ring);
}
export function updateAurora(dt){
 if(sky)sky.material.uniforms.time.value=clock.elapsedTime;
 if(leaves){phase+=( (STATE.mode==='TREE'?0:1)-phase)*(1-Math.exp(-dt*2.6));leaves.material.uniforms.spread.value=phase;leaves.material.uniforms.time.value=clock.elapsedTime;}
}
