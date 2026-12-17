let ctx;
export let enabled = localStorage.getItem('ff-sound') !== 'off';
export function toggle() {
  enabled = !enabled;
  localStorage.setItem('ff-sound',enabled?'on':'off');
  if (enabled) play('tap');
}
function tone(freq,end,duration,delay=0,gain=.07,kind='sine'){
  const t = ctx.currentTime + delay;
  const voice = ctx.createOscillator(), env=ctx.createGain();
  voice.type = kind;
  voice.frequency.setValueAtTime(freq,t);
  voice.frequency.exponentialRampToValueAtTime(end,t+duration);
  env.gain.setValueAtTime(.001,t);
  env.gain.linearRampToValueAtTime(gain,t+.012);
  env.gain.exponentialRampToValueAtTime(.001,t+duration);
  voice.connect(env).connect(ctx.destination);
  voice.start(t);
  voice.stop(t+duration+.04);
}
export function play(event) {
  if (!enabled || !window.AudioContext) return;
  ctx ||= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume().catch(()=>{});
  switch(event) {
    case 'whistle': tone(1050,2100,.32); tone(1810,1320,.47,.19); break;
    case 'dog': for (const at of [0,.24,.68]) {tone(330,136,.22,at,.14,'sawtooth'); tone(200,65,.18,at,.17,'triangle');} break;
    case 'shoot': tone(270,25,.42,0,.23,'sawtooth'); tone(100,25,.25,0,.3); break;
    case 'eat': tone(350,86,.19,0,.12,'triangle');tone(240,65,.14,.13,.12,'triangle');break;
    case 'won': [392,494,587,784].forEach((n,i)=>tone(n,n,.48,i*.12,.12,'triangle'));break;
    case 'lost': [392,330,245].forEach((n,i)=>tone(n,n,.5,i*.16,.12,'triangle'));break;
    case 'tick': tone(580,600,.18);break;
    default: tone(430,720,.11);
  }
}
