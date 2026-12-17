// Builds the claude.ai artifact copy of a NoteToScene page: the same page plus narration in a Claude voice.
// usage: node artifact.cjs <page.html> <teach.js> <out.html> <title> <minutes-narrated> <minutes-silent> <scene-count>
// The visuals follow the voice: each spoken line moves the timeline to its scene and point.
const fs = require("fs");
const [src, teachPath, out, TITLE, MIN_N, MIN_S, NSC, LANGARG] = process.argv.slice(2);
const LANG = LANGARG === "ar" ? "ar" : "en";
const TX = LANG === "ar" ? { lead: `${NSC} مشهد، كل نقطة في الملف. الدرس المشروح بالصوت: حوالي ${MIN_N} دقيقة. بدون صوت: حوالي ${MIN_S}.`, voice: "شغّل الدرس بالصوت", play: "تشغيل", silent: "تشغيل بدون صوت", speed: "سرعة الصوت", pause: "إيقاف مؤقت", resume: "متابعة", stop: "إيقاف", off: "القراءة بالصوت مقفلة لهذه الصفحة. التشغيل بدون صوت.", na: "الصوت غير متاح الآن. التشغيل بدون صوت.", note: "بالصوت" }
  : { lead: `${NSC} scenes, every point of the study notes. Narrated as a lesson with examples: about ${MIN_N} minutes. Silent: about ${MIN_S}.`, voice: "Play the narrated lesson", play: "Play", silent: "Play without sound", speed: "Voice speed", pause: "Pause", resume: "Resume", stop: "Stop", off: "Reading aloud is turned off for this page. Playing without sound.", na: "Narration is not available right now. Playing without sound.", note: "narrated" };
const esc = x => String(x).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let s = fs.readFileSync(src, "utf8");
const a = s.indexOf("/* ---------------- player (hidden when recording) ---------------- */");
const b = s.lastIndexOf("})();");
if (a < 0 || b < 0) throw new Error("player markers not found");

const TEACHSRC = fs.readFileSync(teachPath, "utf8").replace(/^\/\/.*\n/, "");
const player = TEACHSRC + "\n" + `/* ---------------- player: silent autoplay, or narrated in a Claude voice ---------------- */
window.ready=Promise.all(["800 40px Sora","600 40px 'IBM Plex Sans'","500 40px 'IBM Plex Sans'","600 40px 'IBM Plex Mono'"].map(function(f){return document.fonts.load(f)})).catch(function(){}).then(function(){LATE.forEach(function(f){f()});seek(0);return true});
var $=function(id){return document.getElementById(id)};
var vt=0,cap=DUR,playing=false,last=null,mode="idle",tts=null,lines=[],queued=0,curLine=-1;
function plain(h){return h.replace(/<[^>]+>/g,"").replace(/→/g," then ").replace(/\\s·\\s/g,". ").replace(/≠/g," is not ").replace(/&amp;/g,"and").replace(/\\s+/g," ").trim()}
SC.forEach(function(sc,i){
  lines.push({id:"s"+i+"t",text:TEACH[i][0],at:sc.a,end:sc.a+sc.bt[0]-0.05});
  sc.b.forEach(function(p,j){lines.push({id:"s"+i+"b"+j,text:TEACH[i][1][j],at:sc.a+sc.bt[j],end:j+1<sc.b.length?sc.a+sc.bt[j+1]-0.05:sc.e-0.75})});
});
var byId={};lines.forEach(function(l,k){l.k=k;byId[l.id]=l});
function fmt(x){return Math.floor(x/60)+":"+String(Math.floor(x%60)).padStart(2,"0")}
function loop(ts){
  if(last===null)last=ts;var dt=Math.min(.1,(ts-last)/1000);last=ts;
  if(playing){vt=Math.min(cap,vt+dt);if(mode==="silent"&&vt>=DUR){playing=false;setMode("done")}}
  seek(vt);$("scrub").value=vt;$("tt").textContent=fmt(vt)+" / "+fmt(DUR);
  requestAnimationFrame(loop)}
function setMode(m){mode=m;
  $("start").hidden=m!=="idle"&&m!=="done";$("ui").hidden=m==="idle"||m==="done";
  $("pause").textContent=playing?"${TX.pause}":"${TX.resume}";$("scrub").disabled=m==="narrated";
  $("speak-note").hidden=m!=="narrated"}
function feed(){if(!tts)return;var batch=lines.slice(queued,queued+25);if(!batch.length)return;queued+=batch.length;
  tts.add(batch.map(function(l){return {text:l.text,id:l.id}}),{language:"${LANG}",rate:+$("rate").value}).catch(function(){})}
function startSilent(){if(tts)tts.stop().catch(function(){});mode="silent";cap=DUR;if(vt>=DUR)vt=0;playing=true;setMode("silent")}
function startNarrated(){
  if(!tts){startSilent();return}
  vt=0;cap=lines[0].end;playing=true;queued=0;curLine=-1;setMode("narrated");
  var first=lines.slice(0,30);queued=first.length;
  tts.speak(first.map(function(l){return {text:l.text,id:l.id}}),{language:"${LANG}",rate:+$("rate").value}).catch(function(e){
    if(e&&e.code==="stopped")return;
    $("start-msg").textContent=e&&e.code==="not_granted"?"${TX.off}":"${TX.na}";
    startSilent()});
}
$("go-voice").addEventListener("click",startNarrated);
$("go-silent").addEventListener("click",startSilent);
$("pause").addEventListener("click",function(){playing=!playing;if(mode==="narrated"&&tts){(playing?tts.resume():tts.pause()).catch(function(){})}setMode(mode)});
$("stop").addEventListener("click",function(){playing=false;if(tts)tts.stop().catch(function(){});setMode("done")});
$("rate").addEventListener("change",function(){if(tts&&tts.setRate)tts.setRate(+$("rate").value).catch(function(){})});
$("scrub").max=DUR;$("scrub").addEventListener("input",function(){if(mode!=="narrated"){vt=+$("scrub").value;cap=DUR}});
window.ready.then(function(){requestAnimationFrame(loop)});
setMode("idle");
try{var u=window.claude&&window.claude.use;if(u)window.claude.use("tts").then(function(t){
  if(!t)return;tts=t;$("go-voice").hidden=false;$("go-silent").textContent="${TX.silent}";
  t.onLine(function(e){var l=byId[e.id];if(!l||mode!=="narrated")return;curLine=l.k;if(vt<l.at||vt>l.end)vt=l.at;cap=l.end;if(queued-l.k<12)feed()});
  t.onState(function(e){if(e.state==="idle"&&mode==="narrated"){
    if(e.reason==="completed"&&curLine>=lines.length-1){cap=DUR;setTimeout(function(){playing=false;setMode("done")},900)}
    else if(e.reason!=="replaced"&&e.reason!=="completed"){playing=false;setMode("done")}}});
}).catch(function(){})}catch(e){}
`;
s = s.slice(0, a) + player + s.slice(b);

// controls: a start card and a bar
s = s.replace(/<div id="ui">[\s\S]*?<\/div>\n<script src=/, `<div id="start" class="startcard">
  <h2>${esc(TITLE)}</h2>
  <p>${esc(TX.lead)}</p>
  <div class="row"><button id="go-voice" type="button" hidden>${TX.voice}</button><button id="go-silent" type="button" class="ghost">${TX.play}</button></div>
  <label class="rate">${TX.speed} <select id="rate"><option value="0.9">0.9×</option><option value="1" selected>1×</option><option value="1.15">1.15×</option><option value="1.3">1.3×</option></select></label>
  <p id="start-msg" class="msg"></p>
</div>
<div id="ui" hidden><button id="pause" type="button">${TX.pause}</button><button id="stop" type="button" class="ghost">${TX.stop}</button><input id="scrub" type="range" min="0" step="0.01" value="0" aria-label="Time"><span id="tt"></span><span id="speak-note">${TX.note}</span></div>
<script src=`);
s = s.replace("#ui{position:fixed;", `#ui[hidden],.startcard[hidden]{display:none}
.startcard{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);background:#0B0E20F2;border:1px solid #FFB22E55;border-radius:12px;padding:26px 30px;color:var(--ink);font-family:"IBM Plex Sans",sans-serif;text-align:center;max-width:min(92vw,520px)}
.startcard h2{margin:0 0 6px;font:800 22px/1.2 "Sora",sans-serif}.startcard p{margin:0 0 16px;color:var(--gray)}
.startcard .row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.startcard button,#ui button{font:700 14px "IBM Plex Mono",monospace;background:var(--gold);color:var(--bg);border:0;border-radius:8px;padding:10px 16px;cursor:pointer}
.startcard button.ghost,#ui button.ghost{background:transparent;color:var(--ink);border:1px solid #F2F0EA55}
.startcard .rate{display:block;margin-top:14px;font-size:13px;color:var(--gray)}.startcard select{margin-left:6px;font:600 13px "IBM Plex Mono",monospace}
.startcard .msg{margin:12px 0 0;color:var(--coral);font-size:13px;min-height:1em}
button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
#speak-note{color:var(--mint)}
#ui{position:fixed;`);
s = s.replace(/<title>[^<]*<\/title>/, '<title>' + esc(TITLE) + '</title>\n<meta name="claude:search" content="A narrated 3D study lesson made from course notes. Voxel tiles animate beside bullet points while a voice teaches each point with hooks and examples, ending with revision and self-test scenes. Plays like a video lesson, with a silent mode.">');
fs.writeFileSync(out, s);
const scripts = [...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
scripts.forEach(c => new Function(c));
console.log("wrote", out, s.length, "bytes; scripts parse OK");
