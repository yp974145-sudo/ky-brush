import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export function createScene(canvas){
 const T=THREE, mobile=matchMedia('(max-width:650px)').matches;
 const scene=new T.Scene(), renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:!mobile,powerPreference:'high-performance'});
 renderer.setClearColor(0x000000,0);renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.5:1.8));
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.23;
 const camera=new T.PerspectiveCamera(42,1,.1,180);camera.position.set(0,0,39);camera.lookAt(0,0,0);
 const root=new T.Group();scene.add(root);root.rotation.order='YXZ';
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
 scene.environment=pmrem.fromScene(room,.04).texture;room.dispose();pmrem.dispose();
 scene.add(new T.AmbientLight(0xffedd6,.8));
 for(const [c,p,x,y,z] of [[0xffdda0,135,5,12,9],[0xc9dcff,55,-11,3,4],[0xffb45b,120,0,-10,8]]){
  const l=new T.PointLight(c,p,40,2);l.position.set(x,y,z);scene.add(l);
 }
 // Render directly: the scene-wide bloom was also blurring the backdrop, gifts and photographs.
 const rand=(a,b)=>a+Math.random()*(b-a), TAU=Math.PI*2;
 const colors=[0xffd27b,0xffb747,0xffedc6,0x77b66a,0x236b3d,0xc52a3d,0xd0a854].map(c=>new T.Color(c));
 let spread=0,target=0,turn=0,targetTurn=0,tilt=0,targetTilt=0,handActive=false,cameraBusy=false,last=0,t=0,photoFocus=-1,photos=[],photoVersion=0;
 let viewW=20,viewH=14,cloudRadius=10;
 // Isotropic directions and a center-weighted radial distribution: no box edges.
 function nebula(min=.03,max=1,power=.56){const y=rand(-1,1),a=rand(0,TAU),r=min+(max-min)*Math.pow(Math.random(),power),h=Math.sqrt(1-y*y);return [r*h*Math.cos(a),r*y*.88,r*h*Math.sin(a)*.84];}
 function cloudPoint(min,max,power){const [x,y,z]=nebula(min,max,power);return {x,y,z};}
 function driftPoint(out,d,phase=0){const a=t*.095,cos=Math.cos(a),sin=Math.sin(a);return out.set((d.x*cos-d.z*sin)*cloudRadius,(d.y+.012*Math.sin(t*.55+phase))*cloudRadius,(d.x*sin+d.z*cos)*cloudRadius);}
 const uniforms={uSpread:{value:0},uTime:{value:0},uPixels:{value:1},uAspect:{value:1},uView:{value:new T.Vector2(20,14)},uCloudRadius:{value:10}};
 // Each tier has a long, drooping outer skirt and a tapering upper shoulder.
 function crownRadius(h){const tier=h*12,skirt=tier-Math.floor(tier);return (.24+7.25*h)*(.73+.27*Math.pow(skirt,.58));}
 const branches=[];for(let tier=0;tier<12;tier++){const count=7+tier;for(let j=0;j<count;j++){branches.push({h:(tier+.81)/12,a:j/count*TAU+tier*2.39996+rand(-.08,.08)});}}
 const points=mobile?24000:42000, tree=new Float32Array(points*3),cloud=new Float32Array(points*3),tints=new Float32Array(points*3),sizes=new Float32Array(points),phases=new Float32Array(points);
 for(let i=0;i<points;i++){
  const branch=branches[i%branches.length],u=Math.pow(Math.random(),.56),a=branch.a+rand(-.32,.32)*(1-.5*u),h=Math.max(.008,Math.min(.995,branch.h-(1-u)*.065+rand(-.012,.012)));
  const r=crownRadius(branch.h)*u*rand(.90,1.08);
  let x=Math.cos(a)*r,y=10.9-h*21.2,z=Math.sin(a)*r;
  let q=Math.random();let color=colors[q<.39?4:q<.58?3:q<.75?0:q<.89?1:q<.98?2:5];
  if(i%13===0){const b=h*TAU*8.5+rand(-.09,.09),rr=crownRadius(h)+.2;x=Math.cos(b)*rr;z=Math.sin(b)*rr;color=colors[i%26===0?0:2];}
  tree.set([x,y,z],i*3);cloud.set(nebula(.025,1,.55),i*3);tints.set([color.r,color.g,color.b],i*3);sizes[i]=rand(.42,1.04)+Math.pow(Math.random(),9)*1.7;phases[i]=rand(0,TAU);
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(tree,3));geo.setAttribute('aCloud',new T.BufferAttribute(cloud,3));geo.setAttribute('aTint',new T.BufferAttribute(tints,3));geo.setAttribute('aSize',new T.BufferAttribute(sizes,1));geo.setAttribute('aPhase',new T.BufferAttribute(phases,1));
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.NormalBlending,toneMapped:false,vertexShader:`
 attribute vec3 aCloud,aTint;attribute float aSize,aPhase;uniform float uSpread,uTime,uPixels,uAspect;uniform vec2 uView;uniform float uCloudRadius;varying vec3 vTint;varying float vTwinkle;
 void main(){float a=uTime*.095;vec3 c=vec3(aCloud.x*cos(a)-aCloud.z*sin(a),aCloud.y,aCloud.x*sin(a)+aCloud.z*cos(a))*uCloudRadius;
 c.xy+=vec2(sin(uTime*.38+aPhase),cos(uTime*.31+aPhase))*.19;
 vec3 p=mix(position,c,uSpread);vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uPixels*103./max(10.,-mv.z),1.8,14.);
 vTint=mix(aTint,mix(vec3(.91,.48,.12),vec3(1.,.88,.56),.5+.5*sin(aPhase)),uSpread*.64);vTwinkle=.67+.33*pow(.5+.5*sin(uTime*3.+aPhase),2.);
 }`,fragmentShader:`
 varying vec3 vTint;varying float vTwinkle;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
 float core=1.-smoothstep(.22,.62,r);float lamp=smoothstep(.30,.85,vTint.r);float halo=(1.-smoothstep(.32,1.,r))*(.10+.24*lamp);float a=(core*.91+halo)*vTwinkle;if(a<.028)discard;
 gl_FragColor=vec4(vTint*(.97+core*.37),a);
 #include <colorspace_fragment>
 }
 `});
 const sparkle=new T.Points(geo,mat);sparkle.frustumCulled=false;root.add(sparkle);
 // Separate warm-white fairy lights, with individually bounded halos instead of scene-wide bloom.
 const nLamps=mobile?1750:2900, lampTree=new Float32Array(nLamps*3),lampCloud=new Float32Array(nLamps*3),lampPhase=new Float32Array(nLamps),lampSize=new Float32Array(nLamps);
 for(let i=0;i<nLamps;i++){
  const h=.025+.965*(i/(nLamps-1)),angle=i%3===0?rand(0,TAU):h*TAU*8.5+rand(-.085,.085);
  const r=crownRadius(h)+rand(.05,.28);
  lampTree.set([Math.cos(angle)*r,10.9-h*21.2,Math.sin(angle)*r],i*3);
  lampCloud.set(nebula(.22,1.04,.38),i*3);
  lampPhase[i]=rand(0,TAU);lampSize[i]=rand(.75,1.32)+(i%17===0?.8:0);
 }
 const lampGeo=new T.BufferGeometry();
 lampGeo.setAttribute('position',new T.BufferAttribute(lampTree,3));
 lampGeo.setAttribute('aCloud',new T.BufferAttribute(lampCloud,3));
 lampGeo.setAttribute('aPhase',new T.BufferAttribute(lampPhase,1));
 lampGeo.setAttribute('aSize',new T.BufferAttribute(lampSize,1));
 const lampMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.NormalBlending,toneMapped:false,vertexShader:`
 attribute vec3 aCloud;attribute float aPhase,aSize;
 uniform float uSpread,uTime,uPixels,uAspect;uniform vec2 uView;uniform float uCloudRadius;varying float vPulse;
 void main(){float a=uTime*.095;vec3 c=vec3(aCloud.x*cos(a)-aCloud.z*sin(a),aCloud.y,aCloud.x*sin(a)+aCloud.z*cos(a))*uCloudRadius;
 c.xy+=vec2(sin(uTime*.38+aPhase),cos(uTime*.31+aPhase))*.16;
 vec4 mv=modelViewMatrix*vec4(mix(position,c,uSpread),1.);
 gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uPixels*275./max(12.,-mv.z),4.,22.);
 vPulse=.66+.34*pow(.5+.5*sin(uTime*2.8+aPhase),2.);
 }`,fragmentShader:`
 varying float vPulse;
 void main(){vec2 p=abs(gl_PointCoord-.5)*2.;float r=length(p);if(r>1.)discard;
 float core=1.-smoothstep(.12,.32,r);
 float glow=exp(-r*r*6.)*(1.-smoothstep(.70,1.,r));
 float rays=(exp(-p.x*35.)+exp(-p.y*35.))*(1.-smoothstep(.20,.85,r));
 float opacity=min(.99,core*.98+glow*.40+rays*.16)*vPulse;
 if(opacity<.018)discard;
 gl_FragColor=vec4(mix(vec3(1.,.30,.025),vec3(1.,.85,.52),smoothstep(.0,.85,core)),opacity);
 #include <colorspace_fragment>
 }`});
 const lamps=new T.Points(lampGeo,lampMat);lamps.frustumCulled=false;lamps.renderOrder=3;root.add(lamps);
 // Sparse bright starbursts, separated from the dense light field to preserve contrast.
 const burstGeo=new T.BufferGeometry(),burstN=mobile?215:350;
 const bp=new Float32Array(burstN*3),bc=new Float32Array(burstN*3),bs=new Float32Array(burstN),bf=new Float32Array(burstN);
 for(let i=0;i<burstN;i++){const j=Math.floor(i*(nLamps-1)/(burstN-1));bp.set(lampTree.subarray(j*3,j*3+3),i*3);bc.set(lampCloud.subarray(j*3,j*3+3),i*3);bs[i]=rand(1.6,2.9);bf[i]=rand(0,TAU);}
 burstGeo.setAttribute('position',new T.BufferAttribute(bp,3));burstGeo.setAttribute('aCloud',new T.BufferAttribute(bc,3));burstGeo.setAttribute('aSize',new T.BufferAttribute(bs,1));burstGeo.setAttribute('aPhase',new T.BufferAttribute(bf,1));
 const burstMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,toneMapped:false,blending:T.NormalBlending,vertexShader:lampMat.vertexShader.replace('4.,22.','9.,43.'),fragmentShader:`
 varying float vPulse;
 void main(){vec2 p=abs(gl_PointCoord-.5)*2.;float r=length(p);if(r>1.)discard;
 float halo=exp(-r*r*8.)*.20;
 float ray=(exp(-p.x*34.)+exp(-p.y*34.))*(1.-smoothstep(.05,.97,r));
 float core=1.-smoothstep(.055,.19,r);float opacity=(halo+ray*.70+core*.96)*pow(vPulse,1.55);
 if(opacity<.012)discard;gl_FragColor=vec4(mix(vec3(1.,.39,.045),vec3(1.,.94,.70),max(core,ray*.85)),min(.97,opacity));
 #include <colorspace_fragment>
 }`});
 const bursts=new T.Points(burstGeo,burstMat);bursts.frustumCulled=false;bursts.renderOrder=4;root.add(bursts);
 // A few genuinely luminous highlights: wide, low-opacity halos, never a whole-screen bloom.
 const glowN=mobile?105:165,glowP=new Float32Array(glowN*3),glowC=new Float32Array(glowN*3),glowS=new Float32Array(glowN),glowF=new Float32Array(glowN);
 for(let i=0;i<glowN;i++){const j=Math.floor(i*(nLamps-1)/(glowN-1));glowP.set(lampTree.subarray(j*3,j*3+3),i*3);glowC.set(lampCloud.subarray(j*3,j*3+3),i*3);glowS[i]=rand(3.2,5.4);glowF[i]=rand(0,TAU);}
 const glGeo=new T.BufferGeometry();glGeo.setAttribute('position',new T.BufferAttribute(glowP,3));glGeo.setAttribute('aCloud',new T.BufferAttribute(glowC,3));glGeo.setAttribute('aSize',new T.BufferAttribute(glowS,1));glGeo.setAttribute('aPhase',new T.BufferAttribute(glowF,1));
 const glMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,vertexShader:lampMat.vertexShader.replace('4.,22.','18.,68.'),fragmentShader:`
 varying float vPulse;void main(){vec2 p=abs(gl_PointCoord-.5)*2.;float r=length(p);if(r>1.)discard;
 float h=exp(-r*r*7.)*(1.-smoothstep(.67,1.,r));float cross=(exp(-p.x*35.)+exp(-p.y*35.))*(1.-smoothstep(.02,.88,r));float a=(h*.23+cross*.14)*vPulse;
 gl_FragColor=vec4(1.,.49,.08,a);
 #include <colorspace_fragment>
 }`});
 const glowLights=new T.Points(glGeo,glMat);glowLights.frustumCulled=false;glowLights.renderOrder=5;root.add(glowLights);
 lamps.layers.enable(1);bursts.layers.enable(1);
 // Actual shaded pine needles beneath the light points, so the tree has volume.
 const needleN=mobile?4200:6500;
 const needles=new T.InstancedMesh(new T.ConeGeometry(1,1,5),new T.MeshStandardMaterial({color:0xffffff,roughness:.88,metalness:.02,emissive:0x133b18,emissiveIntensity:.15}),needleN);
 needles.frustumCulled=false;root.add(needles);
 const needleData=[],nd=new T.Object3D(),up=new T.Vector3(0,1,0),direction=new T.Vector3();
 for(let i=0;i<needleN;i++){
   const b=branches[i%branches.length],u=rand(.25,1),a=b.a+rand(-.30,.30),h=Math.max(.015,b.h-(1-u)*.07+rand(-.015,.015)),r=crownRadius(b.h)*u;
   direction.set(Math.cos(a),rand(-.45,.25),Math.sin(a)).normalize();
   const q=new T.Quaternion().setFromUnitVectors(up,direction),len=rand(.25,.82)*(.45+.55*h),w=rand(.045,.105);
   needleData.push({p:new T.Vector3(Math.cos(a)*r,10.9-h*21.2,Math.sin(a)*r),q,len,w,...cloudPoint(.06,.95,.6)});
   needles.setColorAt(i,new T.Color([0x12452c,0x25673c,0x367c44,0x1c5733,0x4f8746][i%5]));
 }
 let needleSpread=-1,needleTime=-1;
 function updateNeedles(){
  if(Math.abs(needleSpread-spread)<.009&&(spread<.02||t-needleTime<.12))return;needleSpread=spread;needleTime=t;
  const scale=1-.95*spread;
  for(let i=0;i<needleN;i++){const n=needleData[i];nd.position.copy(n.p).lerp(driftPoint(direction,n),spread);nd.quaternion.copy(n.q);nd.scale.set(n.w*scale,n.len*scale,n.w*scale);nd.updateMatrix();needles.setMatrixAt(i,nd.matrix);}
  needles.instanceMatrix.needsUpdate=true;
 }
 const ornamentN=mobile?380:750;
 const ornament=new T.InstancedMesh(new T.SphereGeometry(1,12,10),new T.MeshStandardMaterial({metalness:.78,roughness:.22,emissive:0xffb84f,emissiveIntensity:.08}),ornamentN);
 root.add(ornament);ornament.frustumCulled=false;ornament.instanceMatrix.setUsage(T.DynamicDrawUsage);
 const ornamentData=[],dummy=new T.Object3D(),scratch=new T.Vector3(),scratchScale=new T.Vector3();
 for(let i=0;i<ornamentN;i++){const h=rand(.13,1),a=rand(0,TAU),r=(crownRadius(h)+.16)*rand(.94,1.07);
  ornamentData.push({p:new T.Vector3(Math.cos(a)*r,10.9-h*21.2,Math.sin(a)*r),s:rand(.075,.24),...cloudPoint(.30,1.02,.40),a:rand(0,TAU)});
  ornament.setColorAt(i,new T.Color([0xf0bd58,0xe7ae48,0xcb2638,0x239058,0xe2c279][i%5]));}
 // Luxury gift wrap: bevels, satin materials, printed patterns and actual ribbon loops.
 const gold=new T.MeshPhysicalMaterial({color:0xdca53e,metalness:.88,roughness:.27,clearcoat:.65,clearcoatRoughness:.2});
 const goldEdge=new T.MeshStandardMaterial({color:0xffcf65,metalness:.78,roughness:.3});
 const ivory=new T.MeshPhysicalMaterial({color:0xffe3b3,metalness:.36,roughness:.29,clearcoat:.6});
 function wrapTexture(bg,ink,kind){
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  x.fillStyle=bg;x.fillRect(0,0,256,256);
  // fine paper grain and repeating embossed decoration
  for(let i=0;i<6000;i++){const v=Math.random();x.fillStyle=v<.5?'rgba(0,0,0,.035)':'rgba(255,245,212,.045)';x.fillRect(rand(0,256),rand(0,256),rand(.4,1.8),rand(.4,1.8));}
  x.strokeStyle=ink;x.fillStyle=ink;x.lineWidth=1.35;
  for(let y=16;y<256;y+=32)for(let z=16;z<256;z+=32){
   const cx=z+(Math.floor(y/32)%2)*8;
   if(kind===0){x.beginPath();for(let k=0;k<8;k++){let a=k*Math.PI/4,r=k%2?1.8:6.5;k?x.lineTo(cx+Math.cos(a)*r,y+Math.sin(a)*r):x.moveTo(cx+Math.cos(a)*r,y+Math.sin(a)*r);}x.closePath();x.fill();}
   else if(kind===1){x.beginPath();x.moveTo(cx,y-6);x.lineTo(cx+5,y);x.lineTo(cx,y+6);x.lineTo(cx-5,y);x.closePath();x.stroke();}
   else{x.beginPath();for(let k=0;k<6;k++){const a=k*Math.PI/3;x.moveTo(cx,y);x.lineTo(cx+Math.cos(a)*6,y+Math.sin(a)*6);}x.stroke();}
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex;
 }
 const wraps=[['#a61d31','#d7a95e',0],['#166044','#cdb564',1],['#b38835','#f1cf83',0],['#82192c','#f1d3a0',2],['#ded1a4','#b49458',1]].map(([bg,ink,kind])=>new T.MeshPhysicalMaterial({map:wrapTexture(bg,ink,kind),color:0xffffff,metalness:.16,roughness:.45,clearcoat:.4,clearcoatRoughness:.31}));
 const boxGeo=new RoundedBoxGeometry(1,1,1,3,.055),lidGeo=new RoundedBoxGeometry(1.065,.18,1.065,3,.035),stripGeo=new RoundedBoxGeometry(1,1,1,2,.035);
 const knotGeo=new T.SphereGeometry(.115,12,10);
 // Bow ribbon is a broad, folded band (not a wire torus).
 function makeBow(side){const verts=[],idx=[];for(let i=0;i<=24;i++){let u=i/24,a=u*TAU;const px=side*.23*(1-Math.cos(a)),py=.08+.15*Math.sin(a)+.09*(1-Math.cos(a)),pz=.055*Math.sin(a*2);const w=.085*(.75+.25*Math.sin(u*Math.PI));verts.push(px,py,pz-w,px,py,pz+w);if(i<24){let j=i*2;idx.push(j,j+1,j+2,j+1,j+3,j+2);}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals();return geo;}
 const bowGeos=[makeBow(-1),makeBow(1)],bowMaterial=gold.clone();bowMaterial.side=T.DoubleSide;
 const gifts=[];
 for(let i=0;i<(mobile?38:62);i++){
  const g=new T.Group(),a=i*2.39996,r=rand(4.5,8.1),s=rand(.50,1.13),wrap=wraps[i%wraps.length],ribbon=i%5===0||i%5===3?ivory:gold;
  const w=rand(.84,1.22),h=rand(.66,1.12),d=rand(.82,1.15),rw=.145;
  function part(geo,material,x,y,z,sx,sy,sz){const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);g.add(m);return m;}
  part(boxGeo,wrap,0,0,0,w,h,d);part(lidGeo,wrap,0,h*.48,0,w,1,d);
  // ribbon lies on the surfaces rather than intersecting the entire box
  const top=h*.48+.097,halfD=d*.535+.009,halfW=w*.535+.009;
  part(stripGeo,ribbon,0,top,0,rw,.023,d*1.075);
  part(stripGeo,ribbon,0,top+.012,0,w*1.075,.023,rw);
  for(const sign of [-1,1]){
   part(stripGeo,ribbon,0,.025,sign*halfD,rw,h+.11,.023);
   part(stripGeo,ribbon,sign*halfW,.025,0,.023,h+.11,rw);
   const loop=new T.Mesh(bowGeos[sign===-1?0:1],bowMaterial);loop.position.y=top+.035;g.add(loop);
   const tail=part(stripGeo,goldEdge,sign*.17,top+.03,.16,rw,.018,.31);tail.rotation.y=sign*.64;
  }
  part(knotGeo,gold,0,top+.11,0,1,.72,.9);
  root.add(g);g.scale.setScalar(s);gifts.push({g,p:new T.Vector3(Math.cos(a)*r,-10.1+h*s*.48,Math.sin(a)*r),s,...cloudPoint(.60,.97,.4),a});
 }
 const starShape=new T.Shape();for(let i=0;i<10;i++){let a=Math.PI/2+i*Math.PI/5,r=i%2?.48:1.1;let x=Math.cos(a)*r,y=Math.sin(a)*r;i?starShape.lineTo(x,y):starShape.moveTo(x,y);}starShape.closePath();
 const star=new T.Mesh(new T.ExtrudeGeometry(starShape,{depth:.16,bevelEnabled:true,bevelSize:.04,bevelThickness:.04,bevelSegments:2,steps:1}),new T.MeshStandardMaterial({color:0xe7ac39,emissive:0xff991c,emissiveIntensity:1.08,metalness:.7,roughness:.24}));star.position.set(0,11.5,0);root.add(star);
 const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128;const gc=glowCanvas.getContext('2d');const grad=gc.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'rgba(255,225,150,.40)');grad.addColorStop(.22,'rgba(255,199,85,.21)');grad.addColorStop(.58,'rgba(255,174,55,.055)');grad.addColorStop(1,'rgba(255,174,55,0)');gc.fillStyle=grad;gc.fillRect(0,0,128,128);const glowTexture=new T.CanvasTexture(glowCanvas);glowTexture.colorSpace=T.SRGBColorSpace;const starGlow=new T.Sprite(new T.SpriteMaterial({map:glowTexture,transparent:true,depthWrite:false,opacity:.8,toneMapped:false}));starGlow.position.copy(star.position);starGlow.scale.set(7.0,7.0,1);root.add(starGlow);starGlow.layers.enable(1);
 const base=new T.Group();scene.add(base);base.position.y=-10.7;
 const groundDust=new Float32Array(1100*3);for(let i=0;i<1100;i++){let a=rand(0,TAU),r=rand(4.1,9.4);groundDust.set([Math.cos(a)*r,rand(.04,.15),Math.sin(a)*r],i*3);}const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.BufferAttribute(groundDust,3));const dustMat=new T.PointsMaterial({color:0xffc36b,size:.065,transparent:true,opacity:.7,depthWrite:false,toneMapped:false});base.add(new T.Points(dustGeo,dustMat));
 const groundGlow=new T.Mesh(new T.PlaneGeometry(19,19),new T.MeshBasicMaterial({map:glowTexture,transparent:true,depthWrite:false,toneMapped:false,opacity:.72}));groundGlow.rotation.x=-Math.PI/2;groundGlow.position.y=.03;base.add(groundGlow);
 const warmFill=new T.PointLight(0xffbc58,100,16,2);warmFill.position.set(0,-9.7,4.5);scene.add(warmFill);
 for(let i=0;i<5;i++){const ring=new T.Mesh(new T.TorusGeometry(5.7+i*.7,.018,5,120),new T.MeshBasicMaterial({color:0xffc980,transparent:true,opacity:.25-i*.035}));ring.rotation.x=Math.PI/2;base.add(ring);}
 const snowGeo=new T.BufferGeometry(),snowArray=new Float32Array(1400*3);
 for(let i=0;i<1400;i++)snowArray.set([rand(-35,35),rand(-22,22),rand(-20,13)],i*3);
 snowGeo.setAttribute('position',new T.BufferAttribute(snowArray,3));
 const snow=new T.Points(snowGeo,new T.PointsMaterial({size:.055,color:0xd8f7ff,transparent:true,opacity:.65,depthWrite:false}));scene.add(snow);
 const loader=new T.TextureLoader();
 let backgroundTexture;
 function fitBackground(){
  if(!backgroundTexture?.image)return;
  const ratio=backgroundTexture.image.width/backgroundTexture.image.height,a=camera.aspect;
  backgroundTexture.repeat.set(Math.min(1,a/ratio),Math.min(1,ratio/a));
  backgroundTexture.offset.set((1-backgroundTexture.repeat.x)/2,(1-backgroundTexture.repeat.y)/2);
 }
 loader.load('assets/aurora.webp',tex=>{tex.colorSpace=T.SRGBColorSpace;backgroundTexture=tex;scene.background=tex;scene.backgroundIntensity=.56;fitBackground();},undefined,()=>{scene.background=new T.Color(0x071924);});
 const cardGeo=new T.PlaneGeometry(1,1), ray=new T.Raycaster(),pointer=new T.Vector2();
 function setPhotos(items){
  const version=++photoVersion;photoFocus=-1;for(const p of photos){scene.remove(p.g);p.texture?.dispose();p.m.dispose();p.frameMat.dispose();p.halo?.material.dispose();}photos=[];
  items.forEach((item,i)=>{const g=new T.Group(),frameMat=new T.MeshBasicMaterial({color:0xffe8bc}),m=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide});const frame=new T.Mesh(cardGeo,frameMat);frame.scale.set(1.12,1.2,1);g.add(frame);
   const image=new T.Mesh(cardGeo,m);image.position.z=.014;image.position.y=.05;g.add(image);scene.add(g);
   const halo=new T.Sprite(new T.SpriteMaterial({map:glowTexture,transparent:true,depthWrite:false,toneMapped:false,opacity:.45}));halo.scale.set(2.2,2.2,1);halo.position.z=-.03;g.add(halo);
   const p={g,m,frameMat,image,frame,halo,texture:null,ratio:1,a:i*2.39996,x:Math.cos(i*2.39996)*(.45+.4*(i%3)/2),y:Math.sin(i*2.39996)*.72};photos.push(p);
   loader.load(item.url,tex=>{if(version!==photoVersion){tex.dispose();return;}tex.colorSpace=T.SRGBColorSpace;p.texture=tex;m.map=tex;m.needsUpdate=true;p.ratio=Math.max(.6,Math.min(1.65,tex.image.width/tex.image.height));image.scale.x=p.ratio;frame.scale.x=p.ratio*1.1;},undefined,()=>{g.visible=false;});
  });
 }
 function focusPhoto(index){if(!photos.length)return false;photoFocus=(index+photos.length)%photos.length;canvas.dataset.focusedPhoto=String(photoFocus);target=1;return true;}
 function clearFocus(){photoFocus=-1;canvas.dataset.focusedPhoto='-1';}
 function resize(){let w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.position.z=Math.max(36,39/Math.min(1,camera.aspect/.78));camera.updateProjectionMatrix();viewH=Math.tan(T.MathUtils.degToRad(camera.fov/2))*camera.position.z;viewW=viewH*camera.aspect;uniforms.uAspect.value=camera.aspect;uniforms.uPixels.value=renderer.getPixelRatio();uniforms.uView.value.set(viewW,viewH);cloudRadius=Math.min(viewW,viewH)*1.22;uniforms.uCloudRadius.value=cloudRadius;fitBackground();}
 // Selective optical bloom: render only the lights to a small target, blur twice,
 // and add a restrained glow to the full-resolution image. Photos/background/gifts are excluded.
 const lightTarget=new T.WebGLRenderTarget(1,1,{depthBuffer:true}),blurA=new T.WebGLRenderTarget(1,1,{depthBuffer:false}),blurB=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
 const postScene=new T.Scene(),postCamera=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;postScene.add(quad);
 const vs='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const blurMat=new T.ShaderMaterial({uniforms:{tex:{value:null},stepUV:{value:new T.Vector2()}},vertexShader:vs,fragmentShader:`
 varying vec2 vUv;uniform sampler2D tex;uniform vec2 stepUV;
 void main(){vec3 c=texture2D(tex,vUv).rgb*.227027;
 c+=(texture2D(tex,vUv+stepUV*1.384615).rgb+texture2D(tex,vUv-stepUV*1.384615).rgb)*.316216;
 c+=(texture2D(tex,vUv+stepUV*3.230769).rgb+texture2D(tex,vUv-stepUV*3.230769).rgb)*.070270;
 gl_FragColor=vec4(c,1.);}
 `,depthTest:false,depthWrite:false,toneMapped:false});
 const composite=new T.ShaderMaterial({uniforms:{tex:{value:blurB.texture}},vertexShader:vs,fragmentShader:`
 varying vec2 vUv;uniform sampler2D tex;void main(){vec3 c=texture2D(tex,vUv).rgb;gl_FragColor=vec4(min(c*.72,vec3(.29,.23,.13)),1.);}
 `,transparent:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false,toneMapped:false});
 function resizeGlow(){const w=Math.max(1,Math.ceil(canvas.clientWidth*renderer.getPixelRatio()*.42)),h=Math.max(1,Math.ceil(canvas.clientHeight*renderer.getPixelRatio()*.42));lightTarget.setSize(w,h);blurA.setSize(w,h);blurB.setSize(w,h);}
 function renderOptics(){
  const bg=scene.background,mask=camera.layers.mask,oldClear=renderer.autoClear;
  renderer.autoClear=true;scene.background=null;camera.layers.set(1);
  renderer.setRenderTarget(lightTarget);renderer.render(scene,camera);camera.layers.mask=mask;scene.background=bg;
  quad.material=blurMat;blurMat.uniforms.tex.value=lightTarget.texture;blurMat.uniforms.stepUV.value.set(1.5/lightTarget.width,0);
  renderer.setRenderTarget(blurA);renderer.render(postScene,postCamera);
  blurMat.uniforms.tex.value=blurA.texture;blurMat.uniforms.stepUV.value.set(0,1.5/lightTarget.height);
  renderer.setRenderTarget(blurB);renderer.render(postScene,postCamera);
  renderer.setRenderTarget(null);renderer.render(scene,camera);renderer.autoClear=false;quad.material=composite;renderer.render(postScene,postCamera);renderer.autoClear=oldClear;
 }
 new ResizeObserver(()=>{resize();resizeGlow();needleSpread=-1;}).observe(canvas);resize();resizeGlow();
 let dragging=false,px=0,py=0,downX=0,downY=0,pickHandler=null,toggleHandler=null;
 canvas.addEventListener('pointerdown',e=>{dragging=true;px=downX=e.clientX;py=downY=e.clientY;canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(dragging){targetTurn+=(e.clientX-px)*.009;targetTilt=T.MathUtils.clamp(targetTilt+(e.clientY-py)*.006,-.65,.65);px=e.clientX;py=e.clientY;}});
 canvas.addEventListener('lostpointercapture',()=>dragging=false);
 canvas.addEventListener('pointerup',e=>{
  dragging=false;if(Math.hypot(e.clientX-downX,e.clientY-downY)>8)return;
  const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
  ray.setFromCamera(pointer,camera);
  const hits=ray.intersectObjects(photos.filter(p=>p.g.visible&&p.texture).map(p=>p.image));
  if(hits.length){const i=photos.findIndex(p=>p.image===hits[0].object);if(i>=0)pickHandler?.(i);}
 });
 canvas.addEventListener('dblclick',()=>{toggleHandler?.();});
 function frame(now){requestAnimationFrame(frame);if(document.hidden)return;if(cameraBusy&&mobile&&last&&now-last<32)return;const dt=Math.min(.06,(now-(last||now))/1000);last=now;t+=dt;spread+=(target-spread)*(1-Math.exp(-dt*3.8));if(!dragging&&!handActive)targetTurn+=dt*.065;const ease=1-Math.exp(-dt*9);turn+=(targetTurn-turn)*ease;tilt+=(targetTilt-tilt)*ease;root.rotation.set(tilt,turn,0,'YXZ');if(canvas.dataset.testRotation==='1'){canvas.dataset.yaw=String(turn);canvas.dataset.pitch=String(tilt);}updateNeedles();uniforms.uTime.value=t;uniforms.uSpread.value=spread;
  for(let i=0;i<ornamentData.length;i++){const d=ornamentData[i];dummy.position.copy(d.p).lerp(driftPoint(scratch,d,d.a),spread);dummy.scale.setScalar(d.s*(1+spread*.38));dummy.rotation.set(t*.15+d.a,0,0);dummy.updateMatrix();ornament.setMatrixAt(i,dummy.matrix);}ornament.instanceMatrix.needsUpdate=true;
  for(const d of gifts){d.g.position.copy(d.p).lerp(driftPoint(scratch,d,d.a),spread);d.g.rotation.set(spread*Math.sin(t*.5+d.a),d.a+t*.45*spread,spread*.35*Math.cos(t*.4+d.a));d.g.scale.setScalar(d.s);}
  star.scale.setScalar(Math.max(.001,1-spread*.95));star.quaternion.copy(root.quaternion).invert();starGlow.material.opacity=(1-spread)*(.82+.12*Math.sin(t*2.1));base.visible=spread<.65;groundGlow.material.opacity=.72*(1-spread);warmFill.intensity=100*(1-spread);dustMat.opacity=.7*(1-spread);snow.rotation.y=t*.025;
  for(let i=0;i<photos.length;i++){const p=photos[i];const focused=i===photoFocus;
   const tx=focused?0:Math.cos(p.a)*6*(1-spread)+p.x*cloudRadius*1.02*spread,ty=focused?0:((i%4)-1.5)*3*(1-spread)+p.y*cloudRadius*1.02*spread,tz=focused?camera.position.z-12:Math.sin(p.a)*5*(1-spread)+Math.cos(p.a)*cloudRadius*.38*spread;
   scratch.set(tx,ty,tz);if(!focused)scratch.applyQuaternion(root.quaternion);
   p.g.position.lerp(scratch,1-Math.exp(-dt*5));p.g.quaternion.copy(camera.quaternion);p.halo.material.opacity=focused?.65:.28;const sz=focused?Math.min(5.5,5.5*camera.aspect/p.ratio):1.3+spread*.7;p.g.scale.lerp(scratchScale.set(sz,sz,sz),1-Math.exp(-dt*5));}
  renderOptics();
 }
 requestAnimationFrame(frame);
 return {is3D:true,onPick(fn){pickHandler=fn;},onToggle(fn){toggleHandler=fn;},setScattered(v){target=Number(v);if(!v)clearFocus();},rotateBy(dx,dy=0){targetTurn+=dx;targetTilt=T.MathUtils.clamp(targetTilt+dy,-.65,.65);},setHandActive(v){handActive=Boolean(v);},setCameraBusy(v){cameraBusy=Boolean(v);},getOrientation(){return {yaw:turn,pitch:tilt,targetYaw:targetTurn,targetPitch:targetTilt};},setPhotos,focusPhoto,clearFocus};
}
