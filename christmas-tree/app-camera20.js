import { createScene as createFallbackScene } from './scene.js?v=15';

const byId = (id) => document.getElementById(id);
const experience = byId('experience');
let scene;
let canvas=byId('scene');
const sceneOptions={letter:document.querySelector('.letter'),gesturePanel:document.querySelector('.gesture-panel')};
try {
  const {createScene}=await import('./scene-friends.js?v=19');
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

function gallery() {
  return userPhotos.length ? userPhotos : samplePhotos;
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
  currentPhoto = (index + items.length) % items.length;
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

let cameraStream,detector,detectionFrame,retryTimer;
let starting=false,leaving=false,userStopped=false,preferCPU=true,errors=0,attempts=0,permissionBlocked=false,stallRecoveries=0,watchdog=0,lastGoodFrame=0,pausedByPage=false;
let lastTime=0,lastVideo=-1,candidate=null,frames=0,previous=null,lastAction=0,lastHandX=null,lastHandY=null,lastHandTime=0;
let session=0,frameSource=cameraFeed,frameReader=null,frameCanvas=null,frameClock=0,frameGeneration=0,videoClock=0,videoCallback=0,videoPoll=0,frameFailures=0;
let cameraStage='permission';
const panel=document.querySelector('.gesture-panel');
cameraFeed.muted=true;cameraFeed.defaultMuted=true;cameraFeed.playsInline=true;cameraFeed.autoplay=true;cameraFeed.removeAttribute('hidden');
// Keep the video composited within the camera icon. CSS masks every pixel black; no preview.
camera.prepend(cameraFeed);
function status(s){if(cameraStatus.textContent!==s)cameraStatus.textContent=s;}
function cameraState(s){panel.dataset.cameraState=s;scene.setCameraBusy?.(s==='loading'||s==='ready');}
function closeDetector(){try{detector?.close();}catch(e){console.warn(e);}detector=undefined;}
function stopCamera(message='已关闭 · 点击开启'){
 session++;frameGeneration++;stopVideoClock();clearInterval(watchdog);watchdog=0;scene.setHandActive?.(false);try{frameReader?.cancel().catch(()=>{});}catch{}frameReader=null;frameSource=cameraFeed;cancelAnimationFrame(detectionFrame);clearTimeout(retryTimer);closeDetector();
 const old=cameraStream;cameraStream=undefined;old?.getTracks().forEach(t=>t.stop());
 cameraFeed.srcObject=null;candidate=previous=null;frames=0;lastVideo=-1;lastHandX=lastHandY=null;lastHandTime=0;errors=0;
 toggleLabel(camera,false,'关闭摄像头','开启摄像头');cameraState('idle');status(message);
}
function react(gesture){
 if(gesture==='open'){if(dialog.open)dialog.close();scene.clearFocus?.();photoFocused=false;setScene(true);}
 else if(gesture==='fist'){if(dialog.open)dialog.close();setScene(false);}
 else if(gesture==='pinch'){if(!scattered)setScene(true);showPhoto(dialog.open||photoFocused?currentPhoto+1:currentPhoto);}
}
function scheduleRecovery(){
 if(leaving||userStopped)return;
 cancelAnimationFrame(detectionFrame);clearTimeout(retryTimer);closeDetector();preferCPU=true;
 if(++attempts>2){cameraState('error');status('摄像头已开 · 点此重试模型');return;}
 cameraState('loading');status('正在恢复手势识别…');retryTimer=setTimeout(startCamera,1500);
}
function trackHand(time){
 if(!cameraStream||!detector||leaving||userStopped)return;
 detectionFrame=requestAnimationFrame(trackHand);
 if(time-lastTime<(preferCPU?90:65)||(frameSource===cameraFeed?(cameraFeed.readyState<2||!cameraFeed.videoWidth||!videoClock||videoClock===lastVideo):(!frameClock||frameClock===lastVideo)))return;
 lastTime=time;lastVideo=frameSource===cameraFeed?videoClock:frameClock;
 try{
  const {handVisible,gesture,x,y}=detector.read(frameSource,performance.now());errors=0;attempts=0;lastGoodFrame=performance.now();stallRecoveries=0;
  if(gesture!==candidate){candidate=gesture;frames=1;}else frames++;
  if(!handVisible){lastHandX=lastHandY=null;lastHandTime=0;scene.setHandActive?.(false);}
  if(frames>=2&&candidate!==previous&&time-lastAction>230){previous=candidate;if(candidate){react(candidate);lastAction=time;}}
  // Gesture classification chooses the mode; continuous palm coordinates steer either mode.
  // Do not reset the rotation anchor on an uncertain single-frame pose.
  const canSteer=handVisible&&Number.isFinite(x)&&Number.isFinite(y)&&gesture!=='pinch'&&candidate!=='pinch'&&!dialog.open&&!photoFocused;
  scene.setHandActive?.(canSteer);
  if(canSteer){
   if(lastHandX===null||time-lastHandTime>420){lastHandX=x;lastHandY=y;}
   else{
    const smooth=.64, nx=lastHandX+(x-lastHandX)*smooth,ny=lastHandY+(y-lastHandY)*smooth;
    const dx=nx-lastHandX,dy=ny-lastHandY;
    if(Math.hypot(dx,dy)>.003){
     const clamp=(v,m)=>Math.max(-m,Math.min(m,v));
     scene.rotateBy?.(clamp(dx*9.5,.40),clamp(dy*5.0,.24));
    }
    lastHandX=nx;lastHandY=ny;
   }
   lastHandTime=time;
  }else{lastHandX=lastHandY=null;lastHandTime=0;}
  const labels={open:'张开 · 散开 / 移手旋转',fist:'握拳 · 聚合 / 移手旋转',pinch:'捏合 · 回忆照片'};
  cameraState('ready');status(labels[gesture]||(handVisible?'已检测到手部':'手势已开启 · 请伸手'));
 }catch(e){console.warn('Hand tracking frame:',e);if(++errors>=10)scheduleRecovery();}
}
async function acquireCamera(simple=false){
 const constraints={video:{facingMode:{ideal:'user'},width:{ideal:480},height:{ideal:360},frameRate:{ideal:20,max:24}},audio:false};
 if(simple)return navigator.mediaDevices.getUserMedia({video:true,audio:false});
 try{return await navigator.mediaDevices.getUserMedia(constraints);}
 catch(e){if(['OverconstrainedError','ConstraintNotSatisfiedError','TypeError'].includes(e.name))return navigator.mediaDevices.getUserMedia({video:true,audio:false});throw e;}
}
function stopVideoClock(){
 clearInterval(videoPoll);videoPoll=0;
 if(videoCallback&&cameraFeed.cancelVideoFrameCallback)cameraFeed.cancelVideoFrameCallback(videoCallback);
 videoCallback=0;videoClock=0;
}
function startVideoClock(){
 stopVideoClock();let lastQuality=-1,lastMediaTime=-1;
 const gen=frameGeneration;
 if(typeof cameraFeed.requestVideoFrameCallback==='function'){
  const presented=()=>{if(gen!==frameGeneration||!cameraStream)return;videoClock++;videoCallback=cameraFeed.requestVideoFrameCallback(presented);};
  videoCallback=cameraFeed.requestVideoFrameCallback(presented);
 }
 videoPoll=setInterval(()=>{
  if(gen!==frameGeneration||!cameraStream)return;
  if(cameraFeed.readyState<2||!cameraFeed.videoWidth)return;
  let q=0;try{q=cameraFeed.getVideoPlaybackQuality?.().totalVideoFrames||cameraFeed.webkitDecodedFrameCount||0;}catch{}
  const t=cameraFeed.currentTime;
  if((q>0&&q!==lastQuality)||(t>0&&t!==lastMediaTime))videoClock++;
  lastQuality=q;lastMediaTime=t;
 },100);
}
function waitForVideo(ms=8500){
 const start=performance.now();
 return new Promise((resolve,reject)=>{
  const check=()=>{if(videoClock>0&&cameraFeed.readyState>=2&&cameraFeed.videoWidth)resolve();
  else if(performance.now()-start>=ms)reject(new Error('视频未输出新帧'));
  else setTimeout(check,100);};check();
 });
}
async function prepareFrameSource(){
 if(frameReader&&frameClock&&performance.now()-lastGoodFrame<4500){frameSource=frameCanvas;return;}
 frameSource=cameraFeed;startVideoClock();cameraFeed.play()?.catch(()=>{});
 try{await waitForVideo();return;}catch{}stopVideoClock();
 const track=cameraStream?.getVideoTracks()[0];
 if(!track)throw new Error('没有视频轨道');
 const generation=++frameGeneration;
 frameCanvas=document.createElement('canvas');frameCanvas.width=480;frameCanvas.height=360;
 const ctx=frameCanvas.getContext('2d',{alpha:false});frameClock=0;
 if(typeof MediaStreamTrackProcessor==='function'){
  try{
   frameReader=new MediaStreamTrackProcessor({track}).readable.getReader();
   const reader=frameReader;
   const first=await Promise.race([reader.read(),new Promise((_,reject)=>setTimeout(()=>reject(new Error('读取视频轨道超时')),3500))]);
   if(first.done||!first.value||generation!==frameGeneration){first.value?.close();throw new Error('没有视频帧');}
   function draw(frame){try{ctx.drawImage(frame,0,0,480,360);frameClock++;}finally{frame.close();}}
   draw(first.value);frameSource=frameCanvas;
   (async()=>{try{while(generation===frameGeneration){const {done,value}=await reader.read();if(done)break;if(generation!==frameGeneration){value.close();break;}draw(value);}}catch(e){console.warn('Video track reader',e);}finally{if(frameReader===reader)frameReader=null;try{reader.releaseLock();}catch{}}})();
   return;
  }catch(e){try{frameReader?.cancel().catch(()=>{});}catch{}frameReader=null;console.warn(e);}
 }
 if(typeof ImageCapture==='function'){
  try{
   const capture=new ImageCapture(track);
   async function grab(){const image=await capture.grabFrame();try{if(generation===frameGeneration){ctx.drawImage(image,0,0,480,360);frameClock++;}}finally{image.close();}}
   await Promise.race([grab(),new Promise((_,reject)=>setTimeout(()=>reject(new Error('抓帧超时')),3500))]);
   frameSource=frameCanvas;
   const loop=async()=>{if(generation!==frameGeneration||!cameraStream)return;try{await grab();}catch(e){console.warn(e);}if(generation===frameGeneration)setTimeout(loop,90);};loop();return;
  }catch(e){console.warn(e);}
 }
 throw new Error('浏览器未提供可读取的摄像头画面');
}
async function startCamera(){
 if(starting||leaving||userStopped||(cameraStream&&detector))return;
 if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){cameraState('error');status('请在 Chrome / Edge 中打开');return;}
 starting=true;clearTimeout(retryTimer);const token=++session;
 cameraState('loading');let permissionTimer;
 try{
  if(!cameraStream||!cameraStream.getVideoTracks().some(t=>t.readyState==='live')){
   status('请在浏览器弹窗中允许摄像头');
   permissionTimer=setTimeout(()=>{if(token===session&&starting&&!cameraStream)status('等待授权 · 检查浏览器权限弹窗');},7000);
   cameraStage='permission';const stream=await acquireCamera(frameFailures>0);clearTimeout(permissionTimer);
   if(token!==session||leaving||userStopped){stream.getTracks().forEach(t=>t.stop());return;}
   cameraStream=stream;cameraFeed.srcObject=stream;
   const track=stream.getVideoTracks()[0];
   track?.addEventListener('ended',()=>{if(cameraStream!==stream)return;stopCamera('摄像头断开 · 点击重新开启');});
  }
  cameraStage='frames';status('摄像头已授权 · 正在获取视频帧');
  await prepareFrameSource();
  if(token!==session||leaving||userStopped)return;
  toggleLabel(camera,true,'关闭摄像头','开启摄像头');
  frameFailures=0;cameraStage='model';status('摄像头已开启 · 加载本地手势模型');
  const {createGestureDetector}=await import('./gestures-stable.js?v=19');
  const loaded=await createGestureDetector(preferCPU,message=>{if(token===session&&!leaving&&!userStopped)status(message);});
  if(token!==session||leaving||userStopped){loaded.close();return;}
  detector=loaded;lastVideo=-1;lastTime=0;errors=0;lastGoodFrame=performance.now();cameraStage='ready';cameraState('ready');status('手势已开启 · 请伸手');
  clearInterval(watchdog);watchdog=setInterval(()=>{if(document.hidden||starting||leaving||userStopped||!detector)return;if(performance.now()-lastGoodFrame>6500){if(++stallRecoveries>2){stopCamera('视频帧中断 · 点击重新开启');cameraState('error');return;}stopCamera('正在重新连接摄像头…');cameraState('loading');retryTimer=setTimeout(startCamera,500);}},1500);
  cancelAnimationFrame(detectionFrame);detectionFrame=requestAnimationFrame(trackHand);
 }catch(e){
  clearTimeout(permissionTimer);if(token!==session||leaving||userStopped)return;
  console.warn('Camera startup:',e);panel.dataset.cameraError=String(e?.message||e);camera.title=panel.dataset.cameraError;
  cameraState('error');
  if(!cameraStream){
   if(e.name==='NotAllowedError'||e.name==='SecurityError'){permissionBlocked=true;status('权限被拒绝 · 在网站设置允许后重试');}
   else if(e.name==='NotFoundError')status('未检测到摄像头');
   else if(e.name==='NotReadableError'||e.name==='AbortError')status('摄像头被占用 · 关闭其他应用后重试');
   else status('摄像头启动失败 · 点此重试');
  }else if(cameraStage==='frames'){
   const detail={ready:cameraFeed.readyState,width:cameraFeed.videoWidth,time:cameraFeed.currentTime,frames:videoClock,track:cameraStream.getVideoTracks()[0]?.readyState,muted:cameraStream.getVideoTracks()[0]?.muted};
   console.warn('Camera frame diagnostics',detail);panel.dataset.cameraDiagnostics=JSON.stringify(detail);
   if(++frameFailures<=1){stopCamera('视频未输出 · 正在重新连接');cameraState('loading');retryTimer=setTimeout(startCamera,650);}
   else{stopCamera('无视频帧 · 请用 Chrome 打开后重试');cameraState('error');}
  }else{
   status('摄像头已开 · 模型加载失败，点击重试');
   if(++attempts<=2){preferCPU=true;retryTimer=setTimeout(startCamera,2000);}
  }
 }finally{clearTimeout(permissionTimer);starting=false;}
}
function activate(){
 if(starting){cameraFeed.play()?.catch(()=>{});return;}
 if(cameraStream&&detector){userStopped=true;stopCamera();return;}
 userStopped=false;permissionBlocked=false;attempts=0;stallRecoveries=0;frameFailures=0;startCamera();
}
camera.addEventListener('click',e=>{e.stopPropagation();activate();});
panel.addEventListener('click',()=>{if(!cameraStream||!detector)activate();});
async function resumeIfGranted(){
 if(userStopped||permissionBlocked||leaving||starting||cameraStream)return;
 try{const permission=await navigator.permissions?.query({name:'camera'});if(permission?.state==='granted')startCamera();}catch{}
}
// Some Android browsers cannot query camera permissions. A first user interaction
// can request access directly, while explicit denial/stop never causes repeated prompts.
document.addEventListener('click',e=>{if(!panel.contains(e.target)&&!cameraStream&&!starting&&!userStopped&&!permissionBlocked)startCamera();},{capture:true});
window.addEventListener('pagehide',()=>{pausedByPage=!!cameraStream&&!userStopped;leaving=true;stopCamera();});
window.addEventListener('pageshow',()=>{leaving=false;if(pausedByPage&&!userStopped){pausedByPage=false;startCamera();}else resumeIfGranted();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(cameraStream){lastGoodFrame=performance.now();cameraFeed.play()?.catch(()=>{});}else resumeIfGranted();});
cameraState('idle');status('轻触开启手势 · 仅本机识别');resumeIfGranted();
