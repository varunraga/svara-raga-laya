// Thom is closed (more bass, less brightness) only on the shifted shrutis F to A#; recorded shrutis and other strokes are untouched.
// usage: node mri_thom_test.js <port> <srl|raga>
const { chromium } = require('playwright');
(async()=>{ const [port,app]=[process.argv[2],process.argv[3]]; let bad=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) bad++; };
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:'+port+'/index.html'); await p.waitForTimeout(2000);
const res=await p.evaluate(async()=>{
  const out={}; const sas=['C','B','E','F','G','A#'];
  function bands(d,sr){ // naive spectrum: energy below 250 Hz and above 2000 Hz
    const N=8192, x=d.slice(0,N); let lo=0,hi=0;
    for(let k=1;k<N/2;k+=2){ const f=k*sr/N; if(f>8000) break; let re=0,im=0; for(let n=0;n<N;n++){ const w=0.5-0.5*Math.cos(2*Math.PI*n/N), a=2*Math.PI*k*n/N; re+=x[n]*w*Math.cos(a); im-=x[n]*w*Math.sin(a); } const e=re*re+im*im; if(f<250) lo+=e; else if(f>2000) hi+=e; }
    return 10*Math.log10((lo+1e-12)/(hi+1e-12)); }
  for(const sa of sas){
    $('#tpPitch').value=sa; $('#tpPitch').dispatchEvent(new Event('change')); talaTickSound='mridangam';
    const id=talaMriTonic().want; await talaEnsureMridangamLoaded(true); for(let i=0;i<60 && !talaMriBuf[id];i++) await new Promise(r=>setTimeout(r,100));
    out[sa]={};
    for(const stroke of ['thom','tha']){
      const sr=44100; const rend=async(viaApp)=>{ const oc=new OfflineAudioContext(1,sr,sr); talaMriBus=null;
        if(viaApp){ talaMriStroke(oc,0.05,stroke,0,1); }
        else { const t=talaMriTonic(), si=TALA_STROKES.indexOf(stroke), s=oc.createBufferSource(); s.buffer=talaMriBuf[t.id]; s.playbackRate.value=t.rate; const bus=talaMriBusFor(oc); s.connect(bus.input); s.start(0.05,(si*TALA_MRI_TAKES+talaMriTake[stroke])*TALA_MRI_SLOT+TALA_MRI_LEAD-0.002,0.5); }
        const buf=await oc.startRendering(); return bands(buf.getChannelData(0),sr); };
      talaMriTake[stroke]=2; const a=await rend(true); talaMriTake[stroke]=0; const r=await rend(false);   // app call moves 2 -> take 0; the raw copy reads take 0
      out[sa][stroke]={app:a,raw:r,delta:a-r,shift:talaMriTonic().shift};
    }
  }
  return out; });
console.log(JSON.stringify(res));
for(const sa of Object.keys(res)){ const t=res[sa].thom, h=res[sa].tha, synth=t.shift!==0;
  if(synth) ok(t.delta>6, sa+': Thom is closed (+'+t.delta.toFixed(1)+' dB bass-to-top)'); else ok(Math.abs(t.delta)<0.6, sa+': Thom on a recorded shruti is untouched ('+t.delta.toFixed(2)+' dB)');
  ok(Math.abs(h.delta)<0.6, sa+': Tha is untouched ('+h.delta.toFixed(2)+' dB)'); }
ok(errs.length===0,'no page errors '+errs.slice(0,1)); await b.close(); process.exit(bad?1:0);})();
