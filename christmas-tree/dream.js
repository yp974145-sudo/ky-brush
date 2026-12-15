// Tree coordinates use the tree height as one unit.
const {sin,cos,pow,PI,random,sqrt}=Math, tau=2*PI;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
function surface(w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  return c.getContext('2d');
}
function bloom(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function gem(color,rays){
  const c=surface(96,96);
  c.translate(48,48);
  const g=c.createRadialGradient(0,0,0,0,0,48);
  for(const [k,v] of [[0,'white'],[.1,'#fff6ef'],[.16,color],[.23,color+'77'],[.48,color+'26'],[1,color+'00']])g.addColorStop(k,v);
  c.fillStyle=g;c.fillRect(-48,-48,96,96);
  if(rays){
    for(let i=0;i<4;i++){
      c.rotate(PI/2);c.beginPath();c.moveTo(-6,0);
      c.quadraticCurveTo(-1,5,0,47);c.quadraticCurveTo(1,5,6,0);
      c.fillStyle='#fff9eced';c.fill();
    }
  }
  return c.canvas;
}
const colors=['#ff4689','#ffac39','#956eff','#51caff','#ff8190','#ffe5aa'];
const lights=colors.map(x=>gem(x,false)),spark=gem('#ffb580',true);
// Both shapes use the same grains. No background picture or particle textures.
const palette=[[255,159,77],[255,207,152],[255,241,223],[255,113,159],
  [186,134,255],[105,156,255],[121,221,255],[255,172,198]];

function heartProfile(){
  const [start,top,bottom]=[[0, -0.225], [0.159, -0.369, 0.377, -0.322, 0.381, -0.123], [0.394, 0.096, 0.172, 0.208, 0, 0.34]];
  const profile=new Float32Array(2048);
  let previous=-1;
  for(const [p,curve] of [[start,top],[top.slice(4),bottom]]){
    for(let i=0;i<=4096;i++){
      const t=i/4096,s=1-t;
      const sample=k=>s**3*p[k]+3*s*s*t*curve[k]+3*s*t*t*curve[k+2]+t**3*curve[k+4];
      const x=sample(0),y=sample(1),r=Math.hypot(x,y);
      const end=Math.floor((Math.atan2(y,x)+PI/2)/tau*profile.length);
      while(previous<end){
        const j=++previous;
        profile[(1536+j)%2048]=profile[1536-j]=r;
      }
    }
  }
  return profile;
}
function grains(n,heartDepth,weight,arc){
  const profile=heartProfile();
  let state=701;
  const random=()=>((state=state*16807%2147483647)/2147483647);
  const noise=()=>random()+random()+random()-1.5;
  const data=new Float32Array(n*16);
  const boughs=[];
  for(let level=0;level<17;level++){
    const h=(level+1)/17;
    for(let k=0;k<9+level;k++){
      boughs.push([h,tau*k/(9+level)+level*2.4,.84+random()*.22]);
    }
  }
  // Overlapping volumes: center, scale on three axes and base colour.
  const clouds=[
    [0,0,0,.78,.54,.88,4],
    [-.32,.16,.69,.43,.35,.47,5],
    [.32,-.14,-.24,.73,.43,.53,4],
    [-.14,-.11,.12,.34,.27,.33,3],
    [.11,.09,-.18,.35,.24,.42,6],
    [-.06,.4,-.09,.45,.53,.64,5],
    [.045,-.39,.07,.38,.58,.44,4],
    [0,0,0,.16,.14,.19,7],
    [0,0,0,.53,.24,.37,3],
  ];
  for(let i=0;i<n;i++){
    const j=i*16;
    const [h,a,span]=boughs[Math.floor(random()*boughs.length)];
    const u=random()**.64;
    const twig=Math.floor(u*14)/14;
    const v=noise()*(1.1-.66*twig);
    const az=a+v*.39+sin(37*twig)*.08;
    const r=(.018+.37*h**1.19)*u*span;
    const y=.024+.755*h+(.067+.1*h)*(2*u-u*u)-.041*Math.abs(v)+.014*noise();
    data[j]=r*cos(az);data[j+1]=y-.5;data[j+2]=r*sin(az);
    const tint=random();
    data[j+3]=tint<.29?0:tint<.54?7:tint<.79?3:tint<.9?4:2;
    // A five-point outline made entirely of small, independently lit grains.
    if(i%57===0){
      const p=random()*10,k=Math.floor(p),b=k*PI/5-PI/2;
      const m=k%2?.44:1,s=k%2?1:.44,dt=p-k;
      data[j]=.05*(m*cos(b)*(1-dt)+s*cos(b+PI/5)*dt)+noise()*.003;
      data[j+1]=-.49+.05*(m*sin(b)*(1-dt)+s*sin(b+PI/5)*dt)+noise()*.003;
      data[j+2]=noise()*.004;data[j+3]=1;
    }else if(i%18===0){
      const ang=random()*tau,rad=.43*sqrt(random());
      data[j]=cos(ang)*rad;data[j+1]=.482+noise()*.008;data[j+2]=sin(ang)*rad;
    }else if(i%28===0){
      data[j]*=1.44;data[j+2]*=1.44;data[j+1]+=noise()*.093;
    }
    const [cx,cy,cz,sx,sy,sz,hue]=clouds[i%clouds.length];
    const core=i%83===0;
    let dx=cx+sx*noise(),dy=cy+sy*noise(),dz=cz+sz*noise();
    dy-=.52*dx;
    dx*=1.24;dy*=1.18;
    // Fold the whole volume at several scales so neighbouring grains
    // gather along the same billowing edges even as the viewpoint moves.
    for(let scale=.135;scale>.005;scale*=.43){
      const a=dx/scale,b=dy/scale,c=dz/scale;
      dx+=scale*(.7*sin(b+.45*c+.75)+.36*sin(1.5*a+b));
      dy+=scale*(.67*sin(a-.6*c-.44)+.43*sin(1.7*b-a));
      dz+=scale*.52*sin(a+b+.4*c+1.4);
    }
    if(core){
      const radius=.005+.07*random()**2;
      dx=noise()*radius;dy=noise()*radius;dz=noise()*radius;
    }
    const distance=sqrt(dx*dx+dy*dy+dz*dz);
    data[j+4]=dx;data[j+5]=dy;data[j+6]=dz;
    data[j+7]=distance<.12+noise()*.067?(random()<.65?1:7):random()<.08?2:hue;
    data[j+8]=random()*tau; data[j+9]=random();
    data[j+10]=.06+random()**3*.68+random()**45*3.6;
    data[j+11]=random();
    // Each depth slice follows the same mirrored Bezier silhouette.
    {
      const f=random()*tau,latitude=2*random()-1;
      const fuzz=noise(),grain=noise();
      const shell=.99-.61*data[j+11]**3.6+.021*fuzz;
      const rim=shell*sqrt(1-latitude*latitude);
      const edge=profile[Math.floor(f/tau*profile.length)];
      const length=edge*rim;
      // A pair of soft light waves follows the existing outline, from cleft to tip.
      arc[i]=Math.abs(f<PI/2?f+PI/2:f-1.5*PI)/PI+.04*grain;
      // Compensate for the smaller area near the cleft and soften the outline.
      weight[i]=clamp((edge/.36)**2)*(.94+.06*grain);
      const x=cos(f)*length,y=sin(f)*length;
      data[j+12]=x+.005*grain;
      data[j+13]=y+.005*fuzz;
      heartDepth[i]=.25*latitude*shell*(1-.68*y);
    }
    data[j+14]=distance;data[j+15]=0;
    // A fine spiral with diffuse edges shares the tree's rotation and burst.
    if(i%9===1){
      const along=random()**.64,b=along*tau*3.8+.3;
      const fuzz=.002+random()**4*.028;
      const rad=.02+.399*along+noise()*fuzz;
      data[j]=rad*cos(b);data[j+1]=-.462+.88*along+noise()*fuzz;
      data[j+2]=rad*sin(b);data[j+3]=random()<.72?1:2;
      data[j+15]=1;
    }
  }
  return data;
}
// Deposit a point across four pixels to keep moving subpixel dust from popping.
function splat(buf,k,col,power){
  buf[k]+=col[0]*power;buf[k+1]+=col[1]*power;buf[k+2]+=col[2]*power;
}

const dots=palette.map(rgb=>gem('#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join(''),false));
const gleams=[dots[1],dots[3],dots[6]];
export function createScene(canvas){
  const c=canvas.getContext('2d',{alpha:false});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w,h,d,cx,top,H,sky,base,turn=0,pitch=0,drag=null,hand=false,target=0,mix=0,t=0,last=0,busy=false,toggle;

  let wished=-100,orbitTime=0,orbitAngle=0,inclination=0;
  let desiredPitch=0,desiredYaw=0,manual=false;
  let flightStart=null,flightEnd=null,travel=0,closingFrom=0;
  function fly(active){
    if(active&&target&&flightStart===null){
      flightStart=t;flightEnd=null;
      canvas.dispatchEvent(new Event('flightstart'));
    }else if(!active&&flightStart!==null&&flightEnd===null){
      closingFrom=travel;flightEnd=t;
    }
  }
  const inkLayer=surface(36,36);
  bloom(inkLayer,18,18,18,'#180b28');
  const inkShadow=inkLayer.canvas;
  let mode='',heart=0,bursts=[],trail=[],pen=null;
  let swayX=0,swayY=0,lastTouch=-10;
  function effect(next){
    mode=next;
    trail=[];pen=null;bursts=[];
  }
  function fireworks(){
    bursts=Array.from({length:7},(_,i)=>({
      at:t+i*.44,x:cx+H*([-.29,.28,.02,-.34,.32,-.13,.1][i]),
      y:top+H*(.06+random()*.32),color:[4,3,1,2,0,5,4][i]
    }));
  }
  function write(u,v){
    const x=clamp(u)*w,y=clamp(v)*h;
    if(!pen||t-pen.at>.46)pen={x,y};
    const dx=x-pen.x,dy=y-pen.y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/3));
    for(let i=1;i<=n;i++)trail.push({x:pen.x+dx*i/n,y:pen.y+dy*i/n,at:t,a:random()*tau});
    pen={x,y,at:t};
    if(trail.length>1450)trail.splice(0,trail.length-1450);
  }
  function drawMagic(){
    for(const b of bursts){
      const age=t-b.at;
      if(age<0||age>2.1)continue;
      if(age<.42){
        for(let j=0;j<20;j++)stamp(lights[1],b.x,b.y+(base-b.y)*(1-age/.42)**2+j*3,8,1-j/20);
        continue;
      }
      const u=age-.42;
      stamp(gleams[0],b.x,b.y,H*.24,1-3*u);
      stamp(lights[b.color],b.x,b.y,H*.43,.46*clamp(1-u));
      // Falling golden threads curve down as the coloured tips lose speed.
      for(let ray=0;ray<35;ray++){
        const a=ray*tau/35,speed=H*(.15+.06*sin(ray*26));
        c.beginPath();
        for(let j=0;j<=8;j++){
          const q=Math.max(0,u-j*.034),r=speed*(1-Math.exp(-2.55*q));
          c.lineTo(b.x+r*cos(a),b.y+r*sin(a)+H*.103*q*q);
        }
        c.globalAlpha=.68*clamp(1.3-u);
        c.strokeStyle=ray%2?'#ffda93':colors[b.color];c.lineWidth=.85;c.stroke();
      }
      for(let i=0;i<104;i++){
        const a=i*2.39996,velocity=H*(.11+.14*(.5+.5*sin(i*89)));
        for(let j=0;j<6;j++){
          const q=Math.max(0,u-j*.025),r=velocity*(1-Math.exp(-2.7*q));
          stamp(i%14===0&&j===0?spark:lights[i%4?b.color:1],b.x+r*cos(a),b.y+r*sin(a)+H*.091*q*q,
            (j===0?10:5)*Math.max(.7,H/550),(1-j/6)*clamp(1.6-u)*(.75+.25*sin(i+q*19)));
        }
      }
    }
    if(mode==='ink'){
      // Separate the glowing strokes from bright tree lights only beneath the pen.
      c.globalCompositeOperation='source-over';
      for(const v of trail){
        const fade=clamp(4-t+v.at);
        if(fade>0)stamp(inkShadow,v.x,v.y,9,.46*fade);
      }
      c.globalCompositeOperation='lighter';
      for(const v of trail){
        const age=t-v.at;
        if(age>4)continue;
        const fade=clamp(4-age);
        stamp(lights[4],v.x,v.y,10,fade*.94);
        if(v.a<.32)stamp(gleams[1],v.x,v.y,17,fade*(.5+.5*sin(7*age+v.a*46)));
        stamp(lights[1],v.x+sin(v.a)*age*12,v.y+cos(v.a)*age*12+age*age*4,6,fade*.57);
      }
      if(pen)stamp(gleams[0],pen.x,pen.y,48,1-(t-pen.at));
    }
  }
  let layer,buffer,blurA,blurB,W,D,ratio,mist;
  const heartDepth=new Float32Array(innerWidth<680?81000:138000);
  const weight=new Float32Array(heartDepth.length);
  const arc=new Float32Array(heartDepth.length);
  const points=grains(heartDepth.length,heartDepth,weight,arc);
  const snow=Array.from({length:820},()=>[random(),random(),random(),random()]);
  // Cache the diffuse night sky at low resolution. Stars stay sharp on the main canvas.
  function nightSky(){
    const sw=Math.ceil(W/5),sh=Math.ceil(D/5);
    const ctx=surface(sw,sh),img=ctx.createImageData(sw,sh);
    for(let j=0;j<sh;j++)for(let i=0;i<sw;i++){
      const u=i/sw,v=j/sh,x=(w*u-cx)/H,y=(v-.5)*h/H;
      const folds=.09*sin(6*x+4*y)+.04*sin(13*y-9*x)+.016*sin(27*x+31*y);
      const veil=Math.exp(-5*(y+.62*x+.08+folds)**2-.59*x*x);
      const dusk=Math.exp(-2.8*((u-.2)**2+v*v));
      const rose=Math.exp(-3*(x*x+(y-.14)**2));
      const k=4*(j*sw+i);
      img.data[k]=4+3*dusk+5*veil+9*rose;
      img.data[k+1]=7+10*dusk+4*veil+3*rose;
      img.data[k+2]=21+18*dusk+16*veil+6*rose;
      img.data[k+3]=255;
    }
    ctx.putImageData(img,0,0);
    return ctx.canvas;
  }
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    d=Math.min(2,Math.max(devicePixelRatio,1.25),1750/Math.max(w,h));
    W=canvas.width=Math.round(w*d);D=canvas.height=Math.round(h*d);
    c.setTransform(d,0,0,d,0,0);
    layer=surface(W,D);buffer=layer.createImageData(W,D);
    blurA=surface(Math.ceil(W/5),Math.ceil(D/5));
    blurB=surface(blurA.canvas.width,blurA.canvas.height);
    const mobile=(w<=650&&h>580)||w/h<=1.06;
    H=mobile?Math.min(h*.54,w*1.05):Math.min(h*.74,w*.67);
    cx=w*(mobile?.5:.65);
    top=(mobile?.507:.49)*h-H/2;base=top+H*.97;
    sky=nightSky();
    mist=blurA.createImageData(blurA.canvas.width,blurA.canvas.height);
    ratio=Math.min(1.65,W*D/points.length*1.2);
  }
  new ResizeObserver(resize).observe(canvas);resize();
  function stamp(img,x,y,r,alpha){
    c.globalAlpha=clamp(alpha);c.drawImage(img,x-r,y-r,2*r,2*r);
  }
  function renderParticles(idle){
    const buf=buffer.data;
    new Uint32Array(buf.buffer).fill(0xff000000);
    const fog=mist.data;
    new Uint32Array(fog.buffer).fill(0xff000000);
    const fold=ease(mix/.24),release=clamp((mix-.135)/.865);
    const burst=1-(1-release)**3;
    const gather=1-.89*fold;
    const cy=top+.5*H;
    const ox=(cx+(.5*w-cx)*fold)*d,oy=(cy+(.5*h-cy)*fold)*d;
    const angle=turn*(1-burst)+orbitAngle*burst;
    const tilt=pitch*(1-ease(heart))+ease(heart)*(swayY+.08*sin(idle*1.24))+inclination*burst;
    const ca=cos(angle),sa=sin(angle),cp=cos(tilt),sp=sin(tilt);
    const size=H*d*gather,extent=.715*Math.max(W,D);
    const intro=reduced?1:ease(t/1.27);
    const cycle=(idle/1.22)%1;
    const pulse=reduced?0:Math.exp(-((cycle-.22)**2)/.004)+.57*Math.exp(-((cycle-.42)**2)/.006);
    const throb=1+.048*pulse;
    const yaw=swayX-angle, hc=cos(yaw),hs=sin(yaw);
    const floatY=.016*sin(idle*1.6);
    const wave=(idle*.31)%1.5-.24;
    const draw=points;
    const sparks=[],glints=[];
    const sweep=(idle/3.66)%1*1.52-.26;
    const echo=(cycle-.2)*1.64;
    const heartMix=ease(heart);
    for(let j=0;j<draw.length;j+=16){
      const seed=draw[j+9],phase=draw[j+8],distance=draw[j+14];
      const q=clamp((release-.14*seed)/.86);
      const expansion=1-(1-q)**3;
      const p=expansion*(1+.009*sin(phase+idle*.54));
      const fadeTree=(1-expansion)*size;
      let x=draw[j],y=draw[j+1],z=draw[j+2];
      // Keep the star legible even when the tree turns edge-on.
      if(j%(57*16)===0){
        x=ca*draw[j]+sa*draw[j+2];
        z=ca*draw[j+2]-sa*draw[j];
      }
      if(heart>0){
        const a=ease((heart-.22*seed)/.78);
        const hx=draw[j+12],hz=heartDepth[j/16];
        x+=((hc*hx-hs*hz)*throb-x)*a+.17*sin(a*PI)*cos(phase+3*a);
        y+=(draw[j+13]*throb+floatY-y)*a+.12*sin(a*PI)*sin(phase+3*a);
        z+=((hs*hx+hc*hz)*throb-z)*a;
      }
      // Differential rotation and a slow outward shimmer along the dust.
      const drift=expansion*(.17*sin(idle*.43-distance*5)+.16*(1-release));
      const ax=draw[j+4],ay=draw[j+5];
      const arm=p*extent*(1+.027*expansion*sin(distance*12-idle*.66));
      const X=x*fadeTree+(ax-ay*drift)*arm,Y=y*fadeTree+(ay+ax*drift)*arm,Z=z*fadeTree+draw[j+6]*arm;
      const dx=ca*X-sa*Z,dz=sa*X+ca*Z;
      const dy=Y*cp-sp*dz,depth=Y*sp+cp*dz;
      const plane=1-depth*(.37*(1-burst)/(H*d)+.85*burst/extent)-travel*.65;
      if(plane<.16)continue;
      const zoom=1/plane;
      const px=ox+dx*zoom,py=oy+dy*zoom;
      if(px<1||py<1||px>=W-2||py>=D-2)continue;
      const beat=.5+.5*sin(phase+idle*(1.2+seed*3.7));
      const flash=beat**12;
      let hue=expansion>draw[j+11]?draw[j+7]:heart>seed?(seed>.84?1:seed>.67?0:seed>.42?7:seed>.09?3:2):draw[j+3];

      const lit=intro===1?1:.04+.96*ease((intro-(y+.5)*.72)*3.6);
      const light=.42+.36*beat+1.27*flash;
      const branch=clamp(.62+depth/(H*d)*1.85)*(.6+.48*clamp(1-9*Math.abs(y+.5-wave)));
      let energy=branch*(y<-.44?3.35:.65+2.9*clamp(y+.5));
      if(draw[j+15] && heart<1 && expansion<1){
        const facing=ease(.46+.75*(sa*x+ca*z)/(.036+.45*(y+.462)));
        const chase=(.5+.5*cos(18*y+idle*2.7))**14;
        energy+=((.16+facing*(2.4+6*chase))*(.5+clamp(y+.5))-energy)*(1-heart);
      }
      if(heart>0){
        const front=clamp(.5+depth/(H*d)*1.92);
        const key=clamp(.42-(dx*.85+dy*1.44)/(H*d));
        const path=arc[j/16];
        const crest=clamp(1-Math.abs(sweep-path)*5.8);
        const band=ease(crest)*clamp(1-2.2*draw[j+11])*front;
        const shimmer=clamp(1-6*Math.abs(echo-path));
        const glow=(.30+front*(.54+.94*key)+.32*flash+band*1.52+shimmer*.31)
          *weight[j/16]*(1+.18*pulse);
        energy+=(glow-energy)*heartMix;
        if(heart>seed&&expansion<=draw[j+11]){
          if(band>.12&&seed<band*.9)hue=1;
          else if(seed<.58)hue=seed<.08?2:3;
          if(seed<.016&&flash>.72&&draw[j+10]>1.22&&front>.45)
            glints.push(px/d,py/d,heartMix*ease((flash-.72)/.28)*front);
        }
      }
      const col=palette[hue];
      const treeEnergy=(.08+.92*gather*gather)*clamp(H*d/730)*energy;
      const cloudEnergy=(.24+3.64*clamp(distance*2.35))*(.45+.55*expansion)*ratio*(1+.34*clamp(zoom-.75)+.25*clamp(1-5*distance));
      const k=draw[j+10]*light*lit*Math.min(2.6,zoom)*((1-expansion)*treeEnergy+expansion*cloudEnergy);
      const ix=px|0,iy=py|0,index=(iy*W+ix)*4,fx=px-ix,fy=py-iy;
      splat(buf,index,col,k*(1-fx)*(1-fy));
      splat(buf,index+4,col,k*fx*(1-fy));
      splat(buf,index+W*4,col,k*(1-fx)*fy);
      splat(buf,index+W*4+4,col,k*fx*fy);
      const cell=4*((py/5|0)*mist.width+(px/5|0));
      const heat=k*(.065+expansion*.042);
      fog[cell]+=col[0]*heat*col[0]/255;
      fog[cell+1]+=col[1]*heat*col[1]/255;
      fog[cell+2]+=col[2]*heat*col[2]/255;
      if(k>1.1&&draw[j+10]>1.2&&flash>.31){
        sparks.push(px/d,py/d,Math.min(4.5,k),hue);
      }
    }
    layer.putImageData(buffer,0,0);
    c.globalCompositeOperation='lighter';c.globalAlpha=1;
    c.drawImage(layer.canvas,0,0,w,h);
    // Bloom comes only from the accumulated particle light.
    blurA.putImageData(mist,0,0);
    for(const [radius,alpha] of [[1.1,.75],[4.7,.9],[13,.92]]){
      blurB.clearRect(0,0,blurB.canvas.width,blurB.canvas.height);
      blurB.filter='blur('+radius+'px)';
      blurB.drawImage(blurA.canvas,0,0);
      c.globalAlpha=alpha;c.drawImage(blurB.canvas,0,0,w,h);
    }
    for(let i=0;i<glints.length;i+=3){
      const strength=glints[i+2];
      stamp(spark,glints[i],glints[i+1],H*(.009+.019*strength),.82*strength);
    }
    for(let i=0;i<sparks.length;i+=4){
      const energy=sparks[i+2];
      stamp(dots[sparks[i+3]],sparks[i],sparks[i+1],(1.2+energy*1.12),Math.min(1,energy*.38));
    }
  }
  function frame(now){
    requestAnimationFrame(frame);
    if(document.hidden||!buffer||now-last<(busy?32:15))return;
    const dt=Math.min(.15,(now-last)/1000);last=now;
    t+=dt;
    if(!drag&&!hand&&!reduced)turn+=dt*.105*(1-mix)*(1-heart);
    if(!drag&&t-lastTouch>.32){
      const rest=reduced?0:.68*sin(t*.97);
      const response=1-Math.exp(-dt*2.5);
      swayX+=(rest+tau*Math.round((swayX-rest)/tau)-swayX)*response;
      swayY*=1-response;
    }
    mix+=Math.sign(target-mix)*Math.min(Math.abs(target-mix),dt*(reduced?5:.48));
    if(mix>0){
      if(!drag&&(!hand||flightStart!==null)&&!reduced){
        orbitTime+=dt;
        desiredYaw+=dt*.053;
        if(!manual)desiredPitch=.15*sin(orbitTime*.38);
      }
      const response=1-Math.exp(-dt*10);
      orbitAngle+=(desiredYaw-orbitAngle)*response;
      inclination+=(desiredPitch-inclination)*response;
    }
    if(flightStart!==null){
      const elapsed=(t-flightStart)*(reduced?2:1);
      if(flightEnd!==null)travel=closingFrom*(1-ease((t-flightEnd)/.82));
      else travel=ease(elapsed/3.9)*(1-ease((elapsed-5.3)/3.9));
      if(elapsed>=9.2||flightEnd!==null&&travel===0){
        flightStart=flightEnd=null;travel=0;
        canvas.dispatchEvent(new Event('flightend'));
      }
    }
    const idle=reduced?1:t;
    const goal=mode==='heart'?1:0;
    heart+=Math.sign(goal-heart)*Math.min(Math.abs(goal-heart),dt*(reduced?6:.65));
    c.globalCompositeOperation='source-over';c.globalAlpha=1;
    c.drawImage(sky,0,0,w,h);
    if(mix>0){
      c.globalAlpha=.64*ease(mix);
      c.fillStyle='#030310';c.fillRect(0,0,w,h);
    }
    c.globalCompositeOperation='lighter';
    if(mix<1 && mode!=='heart'){
      c.save();
      c.globalAlpha=.48*(1-ease(mix*3))*ease(idle/1.2);
      c.translate(cx,base+.023*H);c.scale(1,.15);
      bloom(c,0,0,.48*H,'#ff749760');
      c.restore();
    }
    for(const [x,y,s,v] of snow){
      stamp(dots[v<.5?2:5],x*w+sin(idle*.22+v*6)*9,((y+idle*(.002+s*.013))%1)*h,1.45+4.4*s**5,(.29+.76*v)*(.82+.18*sin(idle*(.8+s)+x*83)));
    }
    renderParticles(idle);
    const age=t-wished;
    if(age<2.4){
      for(let i=0;i<92;i++){
        const q=age-i*.007;
        stamp(dots[1],w*(.5+.48*q*cos(q*3)),h*(.5+.36*q*sin(q*3)),i===0?13:5,clamp(2.4-age)*(1-i/92));
      }
    }
    drawMagic();
  }
  requestAnimationFrame(frame);
  function rotateBy(dx,dy=0){
    if(target){
      if(drag&&flightStart!==null)fly(false);
      desiredYaw+=dx;
      if(Math.abs(dy)>.001){
        manual=true;
        desiredPitch=Math.max(-1.33,Math.min(1.33,desiredPitch-dy*1.6));
      }
      return;
    }
    if(mode==='heart'){
      lastTouch=t;
      swayX+=dx*(drag?tau/(w*.009):1);
      swayY=Math.max(-.92,Math.min(.92,swayY+dy));
      return;
    }
    turn+=dx;pitch=Math.max(-.47,Math.min(.47,pitch+dy));}
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e;if(mode==="ink"){pen=null;write(e.clientX/w,e.clientY/h);}};
  canvas.onpointermove=e=>{if(drag){if(mode==="ink"){write(e.clientX/w,e.clientY/h);return;}rotateBy((e.clientX-drag.clientX)*.009,(e.clientY-drag.clientY)*.004);drag=e;}};
  canvas.onlostpointercapture=()=>drag=null;
  canvas.ondblclick=()=>{if(mode!=="ink")toggle?.();};
  return {fly,wish(){wished=t;},effect,write,fireworks,rotateBy,setScattered(v){
    if(v&&mix===0){
      manual=false;orbitTime=0;desiredPitch=inclination=0;
      orbitAngle=desiredYaw=Math.round(turn/tau)*tau;
    }
    if(!v){
      turn+=Math.round((orbitAngle-turn)/tau)*tau;
      fly(false);
    }
    target=Number(v);
  },setHandActive(v){hand=v;},setCameraBusy(v){busy=v;},onToggle(fn){toggle=fn;}};
}
