import { createScene as createFallbackScene } from './scene.js?v=15';

const byId = (id) => document.getElementById(id);
const experience = byId('experience');
let scene;
let canvas=byId('scene');
const sceneOptions={letter:document.querySelector('.letter'),gesturePanel:document.querySelector('.gesture-panel')};
try {
  const {createScene}=await import('./scene-nebula26.js?v=26');
  scene=createScene(canvas);
  experience.dataset.renderer='webgl';
  experience.dataset.edition='starlight';
} catch(error) {
  console.error('3D renderer unavailable:',error);
  const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;
  scene=createFallbackScene(canvas,sceneOptions);
  experience.dataset.renderer='fallback';
  experience.dataset.renderError=String(error?.message||error);
  const warning=document.createElement('button');warning.type='button';warning.className='render-warning';warning.textContent='3D 未启动 · 点击重试';warning.title=experience.dataset.renderError;warning.addEventListener('click',()=>location.reload());experience.append(warning);
}
const sceneAction = byId('scene-action');
const stateLabel = byId('state-label');
const photoField = byId('photo-field');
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
const samplePhotos = [
  { url: 'assets/memory-cabin.webp', name: '雪夜里的小屋' },
  { url: 'assets/memory-globe.webp', name: '玻璃球里的冬天' },
  { url: 'assets/memory-mugs.webp', name: '窗边的一点暖意' },
  { url: 'assets/memory-gift.webp', name: '留给你的礼物' },
];
const positions = [
  [.53, .29, 12, 76], [.76, .26, -9, 86], [.62, .65, -11, 82], [.85, .56, 13, 66],
  [.65, .19, 6, 64], [.87, .35, -8, 67], [.51, .52, -8, 64], [.76, .69, 8, 70],
  [.61, .41, -7, 63], [.77, .45, 11, 60], [.91, .23, 10, 57], [.68, .54, 9, 59],
];
const mobilePositions = [
  [.21, .43], [.72, .42], [.33, .63], [.81, .61],
  [.47, .39], [.88, .48], [.15, .54], [.59, .67], [.39, .51], [.64, .52], [.89, .39], [.57, .59],
];
const mobile = matchMedia('(max-width: 650px)');
let scattered = false;
let userPhotos = [];
let currentPhoto = 0;
let photoFocused = false;
let noticeTimeout = 0;

const sharedAlbum=new URLSearchParams(location.hash.slice(1));
const albumId=sharedAlbum.get('album'),albumKey=sharedAlbum.get('key');
let albumMode=!!albumId,albumReady=!albumMode;
function gallery(){return albumMode?userPhotos:(userPhotos.length?userPhotos:samplePhotos);}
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
  userPhotos=loaded;albumReady=true;currentPhoto=0;renderCards();
  experience.dataset.album='ready';announce('专属回忆已就绪');
 }catch(e){experience.dataset.album='error';announce('专属相册无法打开，请检查完整链接或联系赠送者。');stateLabel.textContent='专属相册无法打开';console.warn('Album:',e.message);}
}


function announce(message) {
  clearTimeout(noticeTimeout);
  notice.textContent = message;
  notice.hidden = false;
  noticeTimeout = setTimeout(() => { notice.hidden = true; }, 3600);
}

function setScene(value) {
  if (!value) { scene.clearFocus?.(); photoFocused=false; }
  if (value === scattered) return;
  if (!value && dialog.open) dialog.close();
  scattered = value;
  scene.setScattered(value);
  experience.dataset.scene = value ? 'scatter' : 'tree';
  sceneAction.textContent = value ? '聚合成树' : '散开光点';
  stateLabel.textContent = value ? '光点已散开 · 点亮一张回忆' : '圣诞树已点亮';
  photoField.inert = !value;
}

function renderCards() {
  if(scene.is3D){scene.setPhotos(gallery());photoField.hidden=true;photoFocused=false;return;}
  const fragment = document.createDocumentFragment();
  gallery().forEach((photo, index) => {
    const [left, top, tilt, size] = positions[index];
    const [x, y] = mobile.matches ? mobilePositions[index] : [left, top];
    const button = document.createElement('button');
    button.className = 'photo-card';
    button.type = 'button';
    button.setAttribute('aria-label', `查看照片 ${photo.name}`);
    button.style.left = `${x * 100}%`;
    button.style.top = `${y * 100}%`;
    button.style.setProperty('--tilt', `${tilt}deg`);
    button.style.setProperty('--card-size', `${Math.round(size * (mobile.matches ? .74 : 1))}px`);
    const image = document.createElement('img');
    image.src = photo.url;
    image.alt = '';
    image.draggable = false;
    button.append(image);
    button.addEventListener('click', () => showPhoto(index));
    fragment.append(button);
  });
  photoField.replaceChildren(fragment);
}

function showPhoto(index) {
  const items = gallery();
  if(!albumReady||!items.length){announce('专属相册尚未就绪');return;}
  currentPhoto = (index + items.length) % items.length;
  experience.dataset.photoIndex=String(currentPhoto);
  const photo = items[currentPhoto];
  if(scene.is3D){setScene(true);scene.focusPhoto(currentPhoto);photoFocused=true;return;}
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

photoField.inert = true;
scene.onPick?.(showPhoto);
scene.onToggle?.(()=>setScene(!scattered));
renderCards();
if(albumMode)loadSharedAlbum();
mobile.addEventListener('change', renderCards);

byId('toggle-scene').addEventListener('click', () => setScene(!scattered));
byId('add-photos').addEventListener('click', () => photos.click());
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
    currentPhoto = 0;
    renderCards();
    setScene(true);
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
  if (dialog.open) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showPhoto(currentPhoto + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  } else if (photoFocused && event.key === 'Escape') {scene.clearFocus?.();photoFocused=false;
  } else if (photoFocused && ['ArrowLeft','ArrowRight'].includes(event.key)) {event.preventDefault();showPhoto(currentPhoto+(event.key==='ArrowLeft'?-1:1));
  } else if (event.code === 'Space' && !event.repeat && !event.target.closest?.('button, input, textarea, a, [contenteditable]')) {
    event.preventDefault();
    setScene(!scattered);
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
// Explicit download progress, slow-network recovery, older-WASM fallback.
async function downloadModel(url){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),120000);
 try{
  const response=await fetch(url,{signal:abort.signal,cache:'force-cache'});
  if(!response.ok)throw Error('模型文件 HTTP '+response.status);
  const total=Number(response.headers.get('content-length'))||0;
  if(!response.body?.getReader)return new Uint8Array(await response.arrayBuffer());
  const reader=response.body.getReader(),parts=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;parts.push(value);size+=value.length;say(total?'下载手势模型 · '+Math.min(100,Math.floor(size/total*100))+'%':'下载手势模型 · '+(size/1048576).toFixed(1)+' MB');}
  const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}return bytes;
 }finally{clearTimeout(timer);}
}
async function initModel(){
 if(typeof WebAssembly==='undefined')throw Error('此浏览器不支持 WebAssembly');
 const here=new URL('./vendor/vision-0.10.21/',import.meta.url).href;
 const {FilesetResolver,HandLandmarker}=await deadline(import(here+'vision_bundle.mjs'),120000,'识别组件下载超时');
 let model;
 try{model=await downloadModel(new URL('./vendor/hand_landmarker.task',import.meta.url).href);}
 catch(e){say('模型下载重试…');model=await downloadModel(new URL('./vendor/hand_landmarker.task?v=28',import.meta.url).href);}
 if(model.length<100000)throw Error('模型文件不完整');
 const primary=await deadline(FilesetResolver.forVisionTasks(here+'wasm'),15000,'浏览器兼容检测超时');
 const compat={wasmLoaderPath:here+'wasm/vision_wasm_nosimd_internal.js',wasmBinaryPath:here+'wasm/vision_wasm_nosimd_internal.wasm'};
 const attempts=[primary];if(primary.wasmBinaryPath!==compat.wasmBinaryPath)attempts.push(compat);
 let error;
 for(let i=0;i<attempts.length;i++){
  say(i?'正在启动兼容手势引擎…':'正在启动手势引擎 · 首次加载较慢');
  try{
   const result=await deadline(HandLandmarker.createFromOptions(attempts[i],{baseOptions:{modelAssetBuffer:model.slice(),delegate:'CPU'},runningMode:'IMAGE',numHands:1,minHandDetectionConfidence:.30,minHandPresenceConfidence:.30,minTrackingConfidence:.40}),150000,'手势引擎启动超时');
   panel.dataset.modelVariant=attempts[i].wasmBinaryPath.includes('nosimd')?'compat':'simd';return result;
  }catch(e){error=e;console.warn('Hand model attempt '+(i+1),e);}
 }
 throw error||Error('无法启动手势引擎');
}
function stopCam(message='手势已关闭 · 点击开启'){
 token++;pending=false;running=false;cancelAnimationFrame(raf);
 if(videoCallback&&v.cancelVideoFrameCallback)v.cancelVideoFrameCallback(videoCallback);videoCallback=0;
 const previousStream=stream;stream=null;previousStream?.getTracks().forEach(t=>t.stop());v.srcObject=null;
 try{landmarker?.close();}catch{}landmarker=null;
 pinchGate.reset();lastGesture=applied=null;stable=0;handX=handY=null;handAt=0;scene.setHandActive?.(false);state('idle');toggleLabel(camera,false,'关闭摄像头','开启摄像头');say(message);
}
function interpret(p,now){
 if(!p){pinchGate.missing();lastGesture=applied=null;stable=0;handX=handY=null;scene.setHandActive?.(false);panel.dataset.handVisible='0';say(now-seenHandAt>4500?'未识别到手 · 请将手掌放在画面中央':'请伸手');return;}
 seenHandAt=now;panel.dataset.handVisible='1';panel.dataset.handFrames=String(++handFrames);
 // Original distance-ratio classifier (scaled to actual capture aspect ratio).
 const w=v.videoWidth||256,h=v.videoHeight||192;
 const dist=(i,j)=>Math.hypot((p[i].x-p[j].x)*w,(p[i].y-p[j].y)*h);
 const palm=Math.max(15,dist(0,9)),n=[8,12,16,20].filter(i=>dist(i,0)>dist(i-2,0)*1.10).length;
 const pinch=pinchGate.step(dist(4,8)/palm,n>=1||dist(8,5)>palm*.60);
 const g=pinch.active?'pinch':n>=3?'open':n<=1?'fist':null;
 if(pinch.fire){if(!scattered)setScene(true);showPhoto(dialog.open||photoFocused?currentPhoto+1:currentPhoto);}
 if(g===lastGesture)stable++;else{lastGesture=g;stable=1;}
 if(stable>=2&&g!==applied){
  applied=g;
  if(g==='open'&&!photoFocused&&!dialog.open){setScene(true);}
  if(g==='fist'){if(dialog.open)dialog.close();setScene(false);}

 }
 const steer=g!=='pinch'&&!photoFocused&&!dialog.open;
 scene.setHandActive?.(steer);
 if(steer){const x=1-p[9].x,y=p[9].y;
  if(handX!==null&&now-handAt<850){const dx=x-handX,dy=y-handY;const clamp=(a,b)=>Math.max(-b,Math.min(b,a));if(Math.hypot(dx,dy)>.006)scene.rotateBy?.(clamp(dx*9,.65),clamp(dy*4.8,.34));}
  handX=x;handY=y;handAt=now;
 }else{handX=handY=null;}
 say(({open:'张开 · 散开 / 移手旋转',fist:'握拳 · 聚合 / 移手旋转',pinch:'捏合 · 松开再捏切换下一张'})[g]||'已检测到手部 · 移手旋转');
}
async function startCam(){
 if(stream||pending||running||stopped)return;
 if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){state('error');say('浏览器不支持摄像头 · 请用 Chrome');return;}
 pending=true;const id=++token;stage='permission';state('loading');say('请允许摄像头权限…');
 try{
  let st;try{st=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:480},height:{ideal:360}},audio:false});}
  catch(e){if(e.name!=='OverconstrainedError')throw e;st=await navigator.mediaDevices.getUserMedia({video:true,audio:false});}
  if(id!==token){st.getTracks().forEach(t=>t.stop());return;}
  stream=st;stage='play';v.srcObject=st;
  st.getVideoTracks()[0]?.addEventListener('ended',()=>{if(stream===st){stopCam('摄像头已断开 · 点击重试');state('error');}});
  await deadline(v.play(),15000,'视频无法播放');
  if(id!==token)return;
  stage='model';say('摄像头已开启 · 加载本地手势模型');
  const loaded=await initModel();if(id!==token){loaded.close();return;}landmarker=loaded;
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
document.addEventListener('click',e=>{if(!panel.contains(e.target)&&!stream&&!pending&&!stopped&&!blocked)startCam();},{capture:true});
window.addEventListener('pagehide',()=>{paused=!!stream&&!stopped;stopCam();});
window.addEventListener('pageshow',e=>{if(e.persisted&&paused&&!stopped){paused=false;startCam();}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&stream){lastFrameAt=performance.now();v.play().catch(()=>{});}});
state('idle');say('轻触开启手势 · 仅本机识别');
(async()=>{try{if((await navigator.permissions?.query({name:'camera'}))?.state==='granted')startCam();}catch{}})();
