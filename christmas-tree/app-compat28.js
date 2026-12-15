import { createScene } from './dream.js?v=51';

const byId = (id) => document.getElementById(id);
const experience = byId('experience');
const canvas = byId('scene');
const scene = createScene(canvas);
experience.dataset.renderer = 'stardust';
const sceneAction = byId('scene-action');
const stateLabel = byId('state-label');
const albumButton = byId('add-photos');
const photos = byId('photos');
const dialog = byId('photo-dialog');
const spotlight = byId('spotlight-image');
const caption = byId('photo-caption');
const photoCount = byId('photo-count');
const notice = byId('notice');
const camera = byId('camera');
const cameraFeed = byId('camera-feed');
const cameraStatus = byId('camera-status');
const fullscreen = byId('fullscreen');
const sound = byId('sound');
let scattered = false;
let userPhotos = [];
let currentPhoto = 0;
let noticeTimeout = 0;

const sharedAlbum=new URLSearchParams(location.hash.slice(1));
const albumId=sharedAlbum.get('album'),albumKey=sharedAlbum.get('key');
let albumMode=!!albumId,albumReady=!albumMode;
const wishes=['愿每一次想念，都刚好有回音。','愿你在平凡的日子里，常常遇见惊喜。','愿我们明年，也能一起看雪。','愿你一直有做梦的勇气。'];
let wishIndex=0;
function decode64(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));}
async function loadSharedAlbum(){
 if(!albumMode)return;
 byId('add-photos').hidden=true;byId('add-photos').style.display='none';
 try{
  if(!/^[a-f0-9]{32}$/.test(albumId)||!albumKey||!/^[A-Za-z0-9_-]{43}$/.test(albumKey))throw Error('无效专属链接');
  const response=await fetch('./albums/'+albumId+'.json',{cache:'no-store'});
  if(!response.ok)throw Error('专属相册尚未发布');
  const data=await response.json();
  if(data.v!==1||typeof data.iv!=='string'||typeof data.cipher!=='string'||data.cipher.length>6000000)throw Error('相册格式不正确');
  const key=await crypto.subtle.importKey('raw',decode64(albumKey),'AES-GCM',false,['decrypt']);
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode64(data.iv)},key,decode64(data.cipher));
  const album=JSON.parse(new TextDecoder().decode(raw));
  if(!Array.isArray(album.photos)||album.photos.length<1||album.photos.length>12)throw Error('相册内容不正确');
  const loaded=await Promise.all(album.photos.map(async (p,i)=>{
    if(typeof p.data!=='string'||!/^data:image\/(jpeg|webp|png);base64,/.test(p.data))throw Error('照片格式不正确');
    const img=new Image();img.src=p.data;await img.decode();return {url:p.data,name:'回忆 '+(i+1)};
  }));
  userPhotos=loaded;albumReady=true;currentPhoto=0;syncAlbum();
  experience.dataset.album='ready';announce('专属回忆已就绪');
 }catch(e){experience.dataset.album='error';announce('专属相册无法打开，请检查完整链接或联系赠送者。');stateLabel.textContent='专属相册无法打开';console.warn('Album:',e.message);}
}


function announce(message) {
  clearTimeout(noticeTimeout);
  notice.textContent = message;
  notice.hidden = false;
  noticeTimeout = setTimeout(() => { notice.hidden = true; }, 3600);
}

const spells=byId('spells');
byId('magic').onclick=()=>spells.showModal();
byId('dismiss').onclick=()=>spells.close();
spells.addEventListener('click',e=>{
  const action=e.target.closest('[data-spell]')?.dataset.spell;
  if(!action)return;
  spells.close();
  playSpell(action);
});
function playSpell(action){
  if(action==='pinch'){
    const next=dialog.open?currentPhoto+1:currentPhoto;
    setScene(true);
    if(userPhotos.length||albumMode)showPhoto(next);
    else {
      byId('wish-line').textContent=wishes[wishIndex++%wishes.length];
      byId('wish-line').hidden=false;
      scene.wish();
    }
    return;
  }
  if(dialog.open)dialog.close();
  setScene(action==='open');
  if(action==='heart'||action==='ink'){
    scene.effect(action);
    experience.dataset.effect=action;
    sceneAction.textContent=action==='ink'?'退出写字':'变回树';
    stateLabel.textContent=action==='heart'?'星光心跳':'星空写字';
    if(action==='ink')announce('移动食指，或按住屏幕写下心愿');
  }
  if(action==='fire')scene.fireworks();
}
const fly=byId('fly'),returnOrbit=byId('return-orbit');
fly.onclick=()=>scene.fly(true);
returnOrbit.onclick=()=>scene.fly(false);
canvas.addEventListener('flightstart',()=>{
  experience.dataset.flying='yes';
  returnOrbit.hidden=false;
  returnOrbit.focus({preventScroll:true});
});
canvas.addEventListener('flightend',()=>{
  delete experience.dataset.flying;
  const focusBack=document.activeElement===returnOrbit;
  returnOrbit.hidden=true;
  if(focusBack)(scattered?fly:byId('toggle-scene')).focus({preventScroll:true});
});
function setScene(value) {
  if(experience.dataset.effect){
    delete experience.dataset.effect;
    scene.effect('');
    sceneAction.textContent='绽放星云';
    stateLabel.textContent='圣诞树已点亮';
  }
  if (value === scattered) return;
  if (!value && dialog.open) dialog.close();
  scattered = value;
  scene.setScattered(value);
  document.querySelectorAll('.move-tip,.touch-hint').forEach(el=>{
    el.textContent=value?'左右旋转 · 上下翻转':'拖动旋转';
  });
  experience.dataset.scene = value ? 'scatter' : 'tree';
  sceneAction.textContent = value ? '聚合成树' : '绽放星云';
  stateLabel.textContent = value ? '星云已展开' : '圣诞树已点亮';

}

function syncAlbum(){
  if(!userPhotos.length)return;
  albumButton.hidden=false;
  albumButton.style.removeProperty('display');
  albumButton.lastElementChild.textContent='看照片';
  byId('more-photos').hidden=albumMode||userPhotos.length>=12;
  document.querySelector('[data-spell="pinch"] b').textContent='翻照片';
}

function showPhoto(index) {
  const items = userPhotos;
  if(!albumReady||!items.length){announce('专属相册尚未就绪');return;}
  currentPhoto = (index + items.length) % items.length;
  experience.dataset.photoIndex=String(currentPhoto);
  const photo = items[currentPhoto];
  spotlight.src = photo.url;
  spotlight.alt = photo.name;
  caption.textContent = photo.name;
  photoCount.textContent = `${currentPhoto + 1} / ${items.length}`;
  byId('previous-photo').disabled = items.length <= 1;
  byId('next-photo').disabled = items.length <= 1;
  if (!dialog.open) dialog.showModal();
}

async function loadPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { url, name: file.name.replace(/\.[^.]+$/, '') || '我的照片' };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}


scene.onToggle?.(()=>setScene(!experience.dataset.effect && !scattered));
syncAlbum();
if(albumMode)loadSharedAlbum();


byId('toggle-scene').addEventListener('click', () => setScene(!experience.dataset.effect && !scattered));
albumButton.addEventListener('click',()=>userPhotos.length?showPhoto(currentPhoto):photos.click());
byId('more-photos').onclick=()=>{dialog.close();photos.click();};
photos.addEventListener('change', async () => {
  const files = [...photos.files];
  photos.value = '';
  if (!files.length) return;
  const remaining = 12 - userPhotos.length;
  if (!remaining) {
    announce('本次已添加 12 张照片');
    return;
  }
  byId('add-photos').disabled = true;
  try {
    const loaded = (await Promise.all(files.slice(0, remaining).map(loadPhoto))).filter(Boolean);
    if (!loaded.length) {
      announce('照片无法打开，请试试 JPG、PNG 或 WebP');
      return;
    }
    userPhotos = userPhotos.concat(loaded);
    currentPhoto = userPhotos.length-loaded.length;
    syncAlbum();
    showPhoto(currentPhoto);
    const skipped = files.length - loaded.length;
    const count = `已添加 ${loaded.length} 张照片`;
    announce(skipped ? `${count}，其余照片超出上限或无法打开` : count);
  } finally {
    byId('add-photos').disabled = false;
  }
});

byId('close-photo').addEventListener('click', () => dialog.close());
byId('previous-photo').addEventListener('click', () => showPhoto(currentPhoto - 1));
byId('next-photo').addEventListener('click', () => showPhoto(currentPhoto + 1));
dialog.addEventListener('click', (event) => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});
document.addEventListener('keydown', (event) => {
  if(event.key==='Escape'&&!dialog.open&&!spells.open&&!returnOrbit.hidden)scene.fly(false);
  if (dialog.open) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showPhoto(currentPhoto + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  } else if (event.code === 'Space' && !event.repeat && !event.target.closest?.('button, input, textarea, a, [contenteditable]')) {
    event.preventDefault();
    setScene(!experience.dataset.effect && !scattered);
  }
});

function toggleLabel(button, isOn, onLabel, offLabel) {
  button.setAttribute('aria-pressed', String(isOn));
  const label = isOn ? onLabel : offLabel;
  button.setAttribute('aria-label', label);
  button.title = label;
}

fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    else announce('此浏览器暂不支持网页全屏');
  } catch {
    announce('此浏览器暂不支持网页全屏');
  }
});
document.addEventListener('fullscreenchange', () => {
  toggleLabel(fullscreen, Boolean(document.fullscreenElement), '退出全屏', '全屏');
});

let audio, master, melodyTimer;
let soundOn = false;
let melodyStep = 0;
const melody = [71, 71, 71, null, 71, 71, 71, null, 71, 74, 67, 69, 71, null, null, null, 72, 72, 72, 72, 72, 71, 71, 71, 71, 69, 69, 71, 69, null, 74, null];
function playBell() {
  const pitch = melody[melodyStep++ % melody.length];
  if (pitch === null) return;
  const start = audio.currentTime;
  const frequency = 440 * 2 ** ((pitch - 69) / 12);
  for (const [multiple, volume, decay] of [[1, .22, 1.48], [2.01, .027, .5], [3.95, .012, .31]]) {
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.frequency.value = frequency * multiple;
    oscillator.connect(envelope);
    envelope.connect(master);
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume, start + .016);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + decay);
    oscillator.start(start);
    oscillator.stop(start + decay + .02);
  }
}

sound.addEventListener('click', async () => {
  sound.disabled = true;
  try {
    if (soundOn) {
      clearInterval(melodyTimer);
      master.gain.setTargetAtTime(0, audio.currentTime, .07);
      soundOn = false;
    } else {
      audio ??= new AudioContext();
      if (!master) {
        master = audio.createGain();
        master.gain.value = 0;
        master.connect(audio.destination);
      }
      await audio.resume();
      master.gain.setTargetAtTime(.26, audio.currentTime, .07);
      soundOn = true;
      playBell();
      melodyTimer = setInterval(playBell, 365);
    }
    toggleLabel(sound, soundOn, '静音', '播放音乐');
  } catch {
    announce('此浏览器暂时无法播放音乐');
  } finally {
    sound.disabled = false;
  }
});

// Port of the original 7338378 camera flow: small stream, direct video input,
 // CPU HandLandmarker 0.10.21, one inference roughly every 210 ms.
let stream=null,landmarker=null,pending=false,running=false,stopped=false,blocked=false,token=0,raf=0,stage='idle';
let seenHandAt=0,handFrames=0,lastVideo=-1,lastScan=0,lastFrameAt=0,lastGesture=null,stable=0,applied=null,handX=null,handY=null,handAt=0,videoFrame=0,lastPresented=0,videoCallback=0,paused=false;
// Independent pinch latch: a held pinch is one action; visible release rearms.
function pinchState(){let latched=false,down=0,up=0;return {step(ratio,eligible){if(!latched){down=eligible&&ratio<.36?down+1:0;if(down>=2){latched=true;down=up=0;return {active:true,fire:true};}}else{up=ratio>.49?up+1:0;if(up>=2){latched=false;down=up=0;}}return {active:latched||down>0,fire:false};},missing(){down=up=0;},reset(){latched=false;down=up=0;}};}
const pinchGate=pinchState();
const panel=document.querySelector('.gesture-panel');
const v=cameraFeed;
// A conventional RGB canvas input decouples the camera decoder from the MediaPipe WebGL upload.
const handInput=document.createElement('canvas');handInput.width=480;handInput.height=360;const handCtx=handInput.getContext('2d',{alpha:false,willReadFrequently:true});
v.muted=true;v.defaultMuted=true;v.playsInline=true;v.autoplay=true;v.removeAttribute('hidden');
const preview=document.createElement('button');preview.type='button';preview.id='camera-debug';preview.textContent='检查画面';preview.hidden=true;preview.setAttribute('aria-pressed','false');panel.append(preview);
function togglePreview(show){panel.classList.toggle('show-camera',show);preview.textContent=show?'隐藏画面':'检查画面';preview.setAttribute('aria-pressed',String(show));}
preview.addEventListener('click',e=>{e.stopPropagation();togglePreview(!panel.classList.contains('show-camera'));});
function say(message){if(cameraStatus.textContent!==message)cameraStatus.textContent=message;}
function state(value){panel.dataset.cameraState=value;scene.setCameraBusy?.(value==='loading'||value==='ready');preview.hidden=value!=='ready';if(value==='idle'||value==='error')togglePreview(false);}
function deadline(p,ms,label){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label)),ms);})]).finally(()=>clearTimeout(timer));}
// Cache only the public model and the engine selected for this device.
const visionRoot=new URL('./vendor/vision-0.10.21/',import.meta.url).href;
const modelURL=new URL('./vendor/hand_landmarker.task',import.meta.url).href;
const modelSize=7819105;
let preparing;
async function binary(url,expected,mime,progress){
 let cache;
 try{
  cache=await caches.open('christmas-hands-0.10.21-v1');
  const hit=await cache.match(url);
  if(hit){
   const bytes=await hit.blob();
   if(bytes.size===expected){progress(expected);return bytes;}
   await cache.delete(url);
  }
 }catch{} // Private browsing may disable persistent storage.
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),120000);
 try{
  const response=await fetch(url,{signal:abort.signal,cache:'force-cache'});
  if(!response.ok)throw Error('识别文件 HTTP '+response.status);
  const parts=[];
  if(response.body?.getReader){
   const reader=response.body.getReader();
   let size=0;
   for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    parts.push(value);size+=value.length;progress(size);
   }
  }else parts.push(await response.arrayBuffer());
  const blob=new Blob(parts,{type:mime});
  if(blob.size!==expected)throw Error('识别文件不完整');
  progress(expected);
  if(cache)cache.put(url,new Response(blob)).catch(()=>{});
  return blob;
 }finally{clearTimeout(timer);}
}
async function prepareHands(){
 const progress=[0,0];
 let total=modelSize+9574032,last=-1;
 function update(index,size){
  progress[index]=size;
  const percent=Math.min(100,Math.floor(100*(progress[0]+progress[1])/total));
  if(percent!==last&&pending&&stage==='model')say('加载手势识别 · '+percent+'%');
  last=percent;
 }
 const model=binary(modelURL,modelSize,'application/octet-stream',n=>update(0,n))
  .catch(()=>binary(modelURL+'?retry=43',modelSize,'application/octet-stream',n=>update(0,n)));
 const engine=async()=>{
  const {FilesetResolver,HandLandmarker}=await deadline(import(visionRoot+'vision_bundle.mjs'),120000,'识别组件下载超时');
  const primary=await deadline(FilesetResolver.forVisionTasks(visionRoot+'wasm'),15000,'浏览器兼容检测超时');
  const size=primary.wasmBinaryPath.includes('nosimd')?9448638:9574032;
  total=modelSize+size;
  const wasm=await binary(primary.wasmBinaryPath,size,'application/wasm',n=>update(1,n)).catch(()=>null);
  return {primary,HandLandmarker,wasm};
 };
 const [bytes,files]=await Promise.all([model,engine()]);
 return {...files,bytes};
}
function warmHands(){
 if(!preparing){
  preparing=prepareHands().finally(()=>{preparing=null;});
  preparing.catch(()=>{}); // Permission can be denied before the download settles.
 }
 return preparing;
}
async function initModel({bytes,HandLandmarker,primary,wasm}){
 const model=new Uint8Array(await bytes.arrayBuffer());
 const compat={wasmLoaderPath:visionRoot+'wasm/vision_wasm_nosimd_internal.js',wasmBinaryPath:visionRoot+'wasm/vision_wasm_nosimd_internal.wasm'};
 const attempts=[primary];
 if(primary.wasmBinaryPath!==compat.wasmBinaryPath)attempts.push(compat);
 let local,error;
 try{
  if(wasm&&URL.createObjectURL){
   local=URL.createObjectURL(wasm);
   attempts.unshift({...primary,wasmBinaryPath:local});
  }
  for(const files of attempts){
   const variant=files.wasmLoaderPath.includes('nosimd')?'compat':'simd';
   if(pending)say(variant==='compat'?'正在启动兼容手势引擎…':'正在启动手势引擎…');
   try{
    const result=await deadline(HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetBuffer:model.slice(),delegate:'CPU'},runningMode:'IMAGE',numHands:1,minHandDetectionConfidence:.30,minHandPresenceConfidence:.30,minTrackingConfidence:.40}),150000,'手势引擎启动超时');
    panel.dataset.modelVariant=variant;
    return result;
   }catch(e){error=e;console.warn('Hand model attempt',variant,e);}
  }
  throw error||Error('无法启动手势引擎');
 }finally{if(local)URL.revokeObjectURL(local);}
}
function stopCam(message='手势已关闭 · 点击开启'){
 token++;pending=false;running=false;cancelAnimationFrame(raf);
 if(videoCallback&&v.cancelVideoFrameCallback)v.cancelVideoFrameCallback(videoCallback);videoCallback=0;
 const previousStream=stream;stream=null;previousStream?.getTracks().forEach(t=>t.stop());v.srcObject=null;
 try{landmarker?.close();}catch{}landmarker=null;
 pinchGate.reset();lastGesture=applied=null;stable=0;handX=handY=null;handAt=0;scene.setHandActive?.(false);state('idle');toggleLabel(camera,false,'关闭摄像头','开启摄像头');say(message);
}
function interpret(p,now){
 if(!p){if(now-seenHandAt>700)pinchGate.reset();else pinchGate.missing();lastGesture=applied=null;stable=0;handX=handY=null;scene.setHandActive?.(false);panel.dataset.handVisible='0';say(now-seenHandAt>4500?'未识别到手 · 请将手掌放在画面中央':'请伸手');return;}
 seenHandAt=now;panel.dataset.handVisible='1';panel.dataset.handFrames=String(++handFrames);
 if(spells.open)return;
 const w=v.videoWidth||256,h=v.videoHeight||192;
 const dist=(i,j)=>Math.hypot((p[i].x-p[j].x)*w,(p[i].y-p[j].y)*h);
 const palm=Math.max(15,dist(0,9));
 const fingers=[8,12,16,20].map(i=>dist(i,0)>dist(i-2,0)*1.1);
 const n=fingers.filter(Boolean).length;
 const [index,middle,ring,pinky]=fingers;
 if(!n)pinchGate.reset();
 const pinch=pinchGate.step(dist(4,8)/palm,n>=1);
 let g=null;
 if(pinch.active)g='pinch';
 else if(n>=3)g='open';
 else if(index&&!ring){
   if(middle&&!pinky&&dist(8,12)>.29*palm)g='heart';
   if(!middle&&pinky)g='fire';
   if(!middle&&!pinky)g='ink';
 }else if(!n)g='fist';
 if(pinch.fire)playSpell('pinch');
 if(g===lastGesture)stable++;else{lastGesture=g;stable=1;}
 if(stable>=2&&g!==applied){
   applied=g;
   if(g&&g!=='pinch'&&!(dialog.open&&g==='open'))playSpell(g);
 }
 if(g==='ink'&&applied===g&&experience.dataset.effect==='ink'){
   scene.write(1-p[8].x,p[8].y);
 }
 const steer=(g==='open'||g==='fist')&&!dialog.open;
 scene.setHandActive?.(steer);
 if(steer){const x=1-p[9].x,y=p[9].y;
  if(handX!==null&&now-handAt<850){const dx=x-handX,dy=y-handY;const clamp=(a,b)=>Math.max(-b,Math.min(b,a));if(Math.hypot(dx,dy)>.006)scene.rotateBy?.(clamp(dx*9,.65),clamp(dy*4.8,.34));}
  handX=x;handY=y;handAt=now;
 }else{handX=handY=null;}
 say(({heart:'比耶 · 星光心跳',fire:'烟花 · 换个手势再放一次',ink:'食指 · 移动指尖写字',open:'左右旋转 · 上下翻转星云',fist:'握拳 · 聚合 / 移手旋转',pinch:userPhotos.length?'捏合 · 松开再捏切换下一张':'捏合 · 许个心愿'})[g]||'已检测到手部 · 移手旋转');
}
async function startCam(){
 if(stream||pending||running||stopped)return;
 if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){state('error');say('浏览器不支持摄像头 · 请用 Chrome');return;}
 pending=true;const id=++token;stage='permission';state('loading');say('请允许摄像头权限…');
 try{
  if(typeof WebAssembly==='undefined')throw Error('WebAssembly unavailable');
  const resources=warmHands();
  let st;try{st=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:480},height:{ideal:360}},audio:false});}
  catch(e){if(e.name!=='OverconstrainedError')throw e;st=await navigator.mediaDevices.getUserMedia({video:true,audio:false});}
  if(id!==token){st.getTracks().forEach(t=>t.stop());return;}
  stream=st;stage='play';v.srcObject=st;
  st.getVideoTracks()[0]?.addEventListener('ended',()=>{if(stream===st){stopCam('摄像头已断开 · 点击重试');state('error');}});
  await deadline(v.play(),15000,'视频无法播放');
  if(id!==token)return;
  stage='model';say('摄像头已开启 · 加载本地手势模型');
  const files=await resources;
  if(id!==token)return;
  const loaded=await initModel(files);if(id!==token){loaded.close();return;}landmarker=loaded;
  stage='frames';running=true;pending=false;lastVideo=-1;lastScan=0;videoFrame=0;lastPresented=-1;lastFrameAt=performance.now();seenHandAt=lastFrameAt;handFrames=0;panel.dataset.handFrames='0';toggleLabel(camera,true,'关闭摄像头','开启摄像头');say('手势模型就绪 · 正在读取视频');
  // Direct video inference, like the older working version. Presented-frame
  // events are optional support for browsers with a frozen media clock.
  if(v.requestVideoFrameCallback){const tick=()=>{if(!running||id!==token)return;videoFrame++;videoCallback=v.requestVideoFrameCallback(tick);};videoCallback=v.requestVideoFrameCallback(tick);}
  function scan(now){
   if(!running||id!==token)return;
   if(document.hidden){lastFrameAt=now;raf=requestAnimationFrame(scan);return;}
   try{
    if(now-lastScan>=145&&v.readyState>=2&&v.videoWidth&&(v.currentTime!==lastVideo||videoFrame!==lastPresented)){
     lastScan=now;lastVideo=v.currentTime;lastPresented=videoFrame;
     const w=v.videoWidth,h=v.videoHeight,scale=Math.min(1,640/Math.max(w,h)),cw=Math.round(w*scale),ch=Math.round(h*scale);if(handInput.width!==cw||handInput.height!==ch){handInput.width=cw;handInput.height=ch;}
     handCtx.drawImage(v,0,0,cw,ch);
     const result=landmarker.detect(handInput);lastFrameAt=now;
     panel.dataset.inferenceCount=String(Number(panel.dataset.inferenceCount||0)+1);
     if(stage!=='ready'){stage='ready';state('ready');}
     interpret(result.landmarks?.[0],now);
    }else if(now-lastFrameAt>12000){const detail='视频状态 '+v.readyState+' / '+v.videoWidth+'px';stopCam('视频未输出 · 点击重试');state('error');panel.dataset.cameraError=detail;return;}
   }catch(e){console.warn(e);stopCam('识别失败 · 点击重试');state('error');panel.dataset.cameraError=String(e?.message||e);return;}
   raf=requestAnimationFrame(scan);
  }raf=requestAnimationFrame(scan);
 }catch(e){if(id!==token)return;console.warn('Legacy camera:',e);blocked=e.name==='NotAllowedError'||e.name==='SecurityError';const message=blocked?'摄像头权限未允许 · 点击重试':e.name==='NotFoundError'?'没有找到摄像头':stage==='model'?(/MicroMessenger|QQ\//i.test(navigator.userAgent)?'模型加载失败 · 请在系统浏览器打开':'模型加载失败 · 点击重试'):stage==='play'?'摄像头视频无法播放 · 点击重试':'摄像头开启失败 · 点击重试';stopCam(message);state('error');panel.dataset.cameraError=String(e?.message||e);}
 finally{if(id===token)pending=false;}
}
function activate(){if(running||pending||stream){stopped=true;stopCam();return;}stopped=false;blocked=false;startCam();}
camera.addEventListener('click',e=>{e.stopPropagation();activate();});
panel.addEventListener('click',()=>{if(!running&&!pending){stopped=false;blocked=false;startCam();}});
window.addEventListener('pagehide',()=>{paused=!!stream&&!stopped;stopCam();});
window.addEventListener('pageshow',e=>{if(e.persisted&&paused&&!stopped){paused=false;startCam();}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&stream){lastFrameAt=performance.now();v.play().catch(()=>{});}});
state('idle');say('点击开启手势 · 仅本机识别');
