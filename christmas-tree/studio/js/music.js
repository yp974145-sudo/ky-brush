
export function initMusic(){
 let ctx=null,timer=null,i=0;
 const melody=[69,72,76,79,76,72,69,null,67,71,74,76,74,71,67,null,64,67,72,76,72,67,64,null,67,69,72,76,74,72,69,null];
 function tone(n){if(n==null||!ctx||ctx.state!=='running')return;const now=ctx.currentTime;let o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=440*Math.pow(2,(n-69)/12);g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(.035,now+.035);g.gain.exponentialRampToValueAtTime(.0001,now+1);o.connect(g).connect(ctx.destination);o.start(now);o.stop(now+1.05)}
 async function play(){if(timer)return;try{ctx=ctx||new(window.AudioContext||window.webkitAudioContext)();await ctx.resume();if(!timer&&ctx.state==='running'){tone(melody[i++%melody.length]);timer=setInterval(()=>tone(melody[i++%melody.length]),430)}}catch{}}
 document.addEventListener('pointerdown',play,{passive:true});document.addEventListener('visibilitychange',()=>{if(ctx){if(document.hidden)ctx.suspend();else if(timer)ctx.resume()}});window.addEventListener('pagehide',()=>{clearInterval(timer);timer=null;ctx?.suspend()});
}
