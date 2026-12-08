import { createScene } from './scene.js';

const byId = (id) => document.getElementById(id);
const experience = byId('experience');
const scene = createScene(byId('scene'), {
  letter: document.querySelector('.letter'),
  gesturePanel: document.querySelector('.gesture-panel'),
});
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

let cameraStream;
let detector;
let detectionFrame;
let lastFrameTime = 0;
let lastVideoTime = -1;
let candidate = null;
let candidateFrames = 0;
let previousGesture = null;

function stopCamera(status = '等待开启摄像头') {
  cancelAnimationFrame(detectionFrame);
  cameraStream?.getTracks().forEach((track) => track.stop());
  cameraStream = undefined;
  cameraFeed.srcObject = null;
  cameraFeed.hidden = true;
  cameraStatus.textContent = status;
  toggleLabel(camera, false, '关闭摄像头', '开启摄像头');
  candidate = previousGesture = null;
  candidateFrames = 0;
  lastFrameTime = 0;
  lastVideoTime = -1;
}

function reactToGesture(gesture) {
  if (gesture === 'open') {
    if (dialog.open) dialog.close();
    setScene(true);
  } else if (gesture === 'fist') {
    setScene(false);
  } else if (gesture === 'pinch' && scattered) {
    showPhoto(dialog.open ? currentPhoto + 1 : currentPhoto);
  }
}

function trackHand(time) {
  if (!cameraStream) return;
  detectionFrame = requestAnimationFrame(trackHand);
  if (time - lastFrameTime < 90 || cameraFeed.readyState < 2 || cameraFeed.currentTime === lastVideoTime) return;
  lastFrameTime = time;
  lastVideoTime = cameraFeed.currentTime;
  try {
    const { handVisible, gesture } = detector.read(cameraFeed, time);
    if (gesture !== candidate) {
      candidate = gesture;
      candidateFrames = 1;
    } else {
      candidateFrames++;
    }

    if (candidateFrames >= 3 && candidate !== previousGesture) {
      previousGesture = candidate;
      if (candidate) reactToGesture(candidate);
    }
    const labels = { open: '已识别 · 张开', fist: '已识别 · 握拳', pinch: '已识别 · 捏合' };
    const status = labels[previousGesture] || (handVisible ? '手部已入镜' : '请将一只手放入画面');
    if (cameraStatus.textContent !== status) cameraStatus.textContent = status;
  } catch {
    stopCamera('识别中断，可以重新开启');
    detector?.close();
    detector = undefined;
  }
}

camera.addEventListener('click', async () => {
  if (cameraStream) {
    stopCamera();
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraStatus.textContent = '当前页面无法使用摄像头';
    return;
  }
  camera.disabled = true;
  cameraStatus.textContent = '正在请求摄像头权限';
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 } },
      audio: false,
    });
    cameraFeed.srcObject = cameraStream;
    await cameraFeed.play();
    cameraFeed.hidden = false;
    cameraStatus.textContent = '正在加载手势识别';
    if (!detector) {
      const { createGestureDetector } = await import('./gestures.js');
      detector = await createGestureDetector();
    }
    toggleLabel(camera, true, '关闭摄像头', '开启摄像头');
    cameraStatus.textContent = '请将一只手放入画面';
    cameraStream.getVideoTracks()[0].addEventListener('ended', () => stopCamera('摄像头已断开'));
    detectionFrame = requestAnimationFrame(trackHand);
  } catch (error) {
    const message = error.name === 'NotAllowedError' ? '摄像头权限未开启'
      : error.name === 'NotFoundError' ? '未找到可用摄像头'
      : '无法启动手势，可重试';
    stopCamera(message);
  } finally {
    camera.disabled = false;
  }
});

window.addEventListener('pagehide', () => {
  if (cameraStream) stopCamera();
});
