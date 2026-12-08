import { FilesetResolver, HandLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/+esm';
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y,(a.z-b.z)*.55)}
export function classifyHand(hand){
 const palm=distance(hand[0],hand[9]);if(palm<.025)return null;
 const extended=[8,12,16,20].map(tip=>distance(hand[tip],hand[0])>distance(hand[tip-2],hand[0])*1.13&&distance(hand[tip],hand[tip-3])>palm*.42);
 const fingers=extended.filter(Boolean).length,pinch=distance(hand[4],hand[8])/palm,indexAwayFromPalm=distance(hand[8],hand[5])/palm>.56;
 if(pinch<.32&&(fingers>=2||indexAwayFromPalm))return 'pinch';
 if(fingers>=4||(fingers===3&&extended[0]&&extended[1]&&pinch>.72))return 'open';
 if(fingers===0&&[8,12,16,20].every(tip=>distance(hand[tip],hand[0])<palm*1.3))return 'fist';
 return null;
}
export async function createGestureDetector(){
 const wasmPath='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm';
 const modelAssetPath='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
 const files=await FilesetResolver.forVisionTasks(wasmPath);
 const detector=await HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath},runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.55,minHandPresenceConfidence:.55,minTrackingConfidence:.55});
 return {read(video,timestamp){const hand=detector.detectForVideo(video,timestamp).landmarks[0];return {handVisible:Boolean(hand),gesture:hand?classifyHand(hand):null}},close(){detector.close()}};
}