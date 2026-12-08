const VERSION='0.10.3';
const sources=[
 {js:new URL('./vendor/vision_bundle.mjs',import.meta.url).href,wasm:new URL('./vendor/wasm',import.meta.url).href,model:new URL('./vendor/hand_landmarker.task',import.meta.url).href},
 {js:'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@'+VERSION+'/vision_bundle.mjs',wasm:'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@'+VERSION+'/wasm'},
 {js:'https://unpkg.com/@mediapipe/tasks-vision@'+VERSION+'/vision_bundle.mjs',wasm:'https://unpkg.com/@mediapipe/tasks-vision@'+VERSION+'/wasm'},
 {js:'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@'+VERSION+'/+esm',wasm:'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@'+VERSION+'/wasm'}
];
const modelAssetPath='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z-b.z)*.5);
function angle(a,b,c){
 const u=[a.x-b.x,a.y-b.y,(a.z-b.z)*.5],v=[c.x-b.x,c.y-b.y,(c.z-b.z)*.5];
 return (u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/(Math.hypot(...u)*Math.hypot(...v)||1);
}
export function classifyHand(h){
 if(!h||h.length<21)return null;
 const palm=Math.max(distance(h[0],h[9]),distance(h[5],h[17]),.015);
 const extended=[5,9,13,17].map(i=>angle(h[i],h[i+1],h[i+3])<-.60&&distance(h[0],h[i+3])>distance(h[0],h[i+1])*1.08);
 const count=extended.filter(Boolean).length;
 const pinch=distance(h[4],h[8])/palm;
 const reach=[8,12,16,20].reduce((s,i)=>s+distance(h[0],h[i]),0)/(4*palm);
 if((reach<1.25&&count<2)||(count<=1&&[5,9,13,17].filter(i=>distance(h[i+3],h[i])<palm*.83).length>=3))return 'fist';
 if(pinch<.37&&(count>=2||distance(h[8],h[5])>palm*.60))return 'pinch';
 if((count>=3||reach>1.72)&&pinch>.45)return 'open';
 return null;
}
export async function createGestureDetector(preferCPU=false,onProgress=()=>{}){
 let lastError;
 const timeout=(promise,ms)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('手势模型网络超时')),ms);})]).finally(()=>clearTimeout(timer));};
 for(const source of sources){
  try{
   onProgress(source.model?'正在读取本站手势库':'正在尝试备用识别库');
   const {FilesetResolver,HandLandmarker}=await timeout(import(source.js),source.model?30000:12000);
   onProgress('正在检查 WASM 运行环境');
   const files=await timeout(FilesetResolver.forVisionTasks(source.wasm),source.model?30000:12000);
   for(const delegate of (preferCPU?['CPU','GPU']:['GPU','CPU'])){
    try{
     onProgress('正在初始化 '+delegate+' 手势模型');
     const detector=await timeout(HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:source.model||modelAssetPath,delegate},runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.35,minHandPresenceConfidence:.35,minTrackingConfidence:.35}),source.model?60000:22000);
     return {read(video,time){const h=detector.detectForVideo(video,time).landmarks?.[0];return {handVisible:!!h,gesture:classifyHand(h),x:h?1-h[9].x:null,y:h?h[9].y:null}},close(){detector.close()}};
    }catch(e){lastError=e;}
   }
  }catch(e){lastError=e;}
 }
 throw lastError||new Error('手势模型加载失败');
}
