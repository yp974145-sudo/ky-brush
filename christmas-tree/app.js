import { createScene as createFallbackScene } from './scene.js?v=3';

const byId = (id) => document.getElementById(id);
const experience = byId('experience');
let scene;
let canvas=byId('scene');
const sceneOptions={letter:document.querySelector('.letter'),gesturePanel:document.querySelector('.gesture-panel')};
try {
  const {createScene}=await import('./scene3d.js?v=10');
  scene=createScene(canvas);
  experience.dataset.renderer='webgl';
} catch(error) {
  console.error('3D renderer unavailable:',error);
  const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;
  scene=createFallbackScene(canvas,sceneOptions);
  experience.dataset.renderer='fallback';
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

let cameraStream, detector, detectionFrame, retryTimer;
let starting=false, leaving=false, userStopped=false, preferCPU=false, errors=0, lastTime=0, lastVideo=-1;
let candidate=null, frames=0, previous=null, lastAction=0, lastHandX=null;
function status(s){if(cameraStatus.textContent!==s)cameraStatus.textContent=s;}
function stopCamera(message='摄像头已关闭'){
 cancelAnimationFrame(detectionFrame);clearTimeout(retryTimer);
 cameraStream?.getTracks().forEach(t=>t.stop());cameraStream=undefined;
 cameraFeed.srcObject=null;detector?.close();detector=undefined;
 candidate=previous=null;frames=0;lastVideo=-1;lastHandX=null;errors=0;
 toggleLabel(camera,false,'关闭摄像头','开启摄像头');status(message);
}
function react(gesture){
 if(gesture==='open'){if(dialog.open)dialog.close();scene.clearFocus?.();photoFocused=false;setScene(true);}
 else if(gesture==='fist'){if(dialog.open)dialog.close();setScene(false);}
 else if(gesture==='pinch'){if(!scattered)setScene(true);showPhoto(dialog.open||photoFocused?currentPhoto+1:currentPhoto);}
}
function trackHand(time){
 if(!cameraStream||!detector)return;
 detectionFrame=requestAnimationFrame(trackHand);
 if(time-lastTime<65||cameraFeed.readyState<2||cameraFeed.currentTime===lastVideo)return;
 lastTime=time;lastVideo=cameraFeed.currentTime;
 try{
  const {handVisible,gesture,x}=detector.read(cameraFeed,time);errors=0;
  if(gesture!==candidate){candidate=gesture;frames=1;}else frames++;
  if(!handVisible){lastHandX=null;}
  if(frames>=2&&candidate!==previous&&time-lastAction>280){
   previous=candidate;if(candidate){react(candidate);lastAction=time;}
  }
  if(handVisible&&x!=null&&scattered&&!dialog.open&&!photoFocused&&gesture==='open'){
    if(lastHandX!=null)scene.rotateBy?.((x-lastHandX)*3.8);
    lastHandX=x;
  }else lastHandX=null;
  const labels={open:'张开 · 星光散开',fist:'握拳 · 圣诞树聚合',pinch:'捏合 · 回忆照片'};
  status(labels[gesture]||(handVisible?'已检测到手部':'摄像头已开启 · 请伸手'));
 }catch(e){
  console.warn('Hand tracking frame:',e);
  if(++errors>=15){preferCPU=true;cancelAnimationFrame(detectionFrame);detector?.close();detector=undefined;status('正在恢复识别…');retryTimer=setTimeout(startCamera,1200);}
 }
}
async function startCamera(){
 if(starting||leaving||userStopped||(cameraStream&&detector))return;
 if(!navigator.mediaDevices?.getUserMedia){status('请使用 HTTPS 浏览器');return;}
 starting=true;camera.disabled=true;clearTimeout(retryTimer);
 try{
  if(!cameraStream){
   status('请允许摄像头权限');
   cameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:24}},audio:false});
   if(leaving||userStopped){stopCamera();return;}
   const track=cameraStream.getVideoTracks()[0];
   track.addEventListener('ended',()=>{if(!leaving&&!userStopped){stopCamera('摄像头断开 · 正在恢复');retryTimer=setTimeout(startCamera,1500);}});
   cameraFeed.srcObject=cameraStream;cameraFeed.hidden=false;
  }
  await cameraFeed.play();
  status('正在加载手势模型…');
  if(!detector){const {createGestureDetector}=await import('./gestures.js?v=5');detector=await createGestureDetector(preferCPU);}
  if(leaving||userStopped){stopCamera();return;}
  toggleLabel(camera,true,'关闭摄像头','开启摄像头');status('摄像头已开启 · 请伸手');
  lastTime=0;lastVideo=-1;errors=0;cancelAnimationFrame(detectionFrame);
  detectionFrame=requestAnimationFrame(trackHand);
 }catch(e){
  console.warn('Camera startup:',e);
  if(e.name==='NotAllowedError'||e.name==='SecurityError'){status('请授权摄像头 · 点击重试');}
  else if(e.name==='NotFoundError'){status('未找到摄像头');}
  else {status('手势加载失败 · 自动重试');if(!leaving&&!userStopped)retryTimer=setTimeout(startCamera,4000);}
 }finally{starting=false;camera.disabled=false;}
}
camera.addEventListener('click',()=>{
 if(cameraStream&&detector){userStopped=true;stopCamera();}
 else{userStopped=false;startCamera();}
});
document.addEventListener('pointerdown',()=>{if(!userStopped&&!cameraStream&&!starting)startCamera();},{passive:true});
window.addEventListener('pagehide',()=>{leaving=true;stopCamera();});
window.addEventListener('pageshow',()=>{leaving=false;if(!userStopped)startCamera();});
startCamera();
