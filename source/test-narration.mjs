import assert from 'node:assert/strict';
import {mountTutorialNarration,tutorialCueSets,selectPolishLocalVoice} from './tutorial-narration.mjs';
class FakeElement {
 constructor(props={}){Object.assign(this,{handlers:new Map(),attributes:new Map(),textContent:'',disabled:false},props)}
 addEventListener(name,fn){if(!this.handlers.has(name))this.handlers.set(name,new Set());this.handlers.get(name).add(fn)}
 removeEventListener(name,fn){this.handlers.get(name)?.delete(fn)}
 emit(name){for(const fn of this.handlers.get(name)??[])fn({type:name,currentTarget:this})}
 setAttribute(name,val){this.attributes.set(name,val)}
}
class FakeSpeech extends FakeElement{
 constructor(voices){super({voices,speaking:false,pending:false,spoken:[],canceled:0,active:null})}
 getVoices(){return this.voices}
 speak(u){this.spoken.push(u);this.active=u;this.speaking=true;u.onstart?.()}
 end(){const old=this.active;this.active=null;this.speaking=false;old?.onend?.()}
 fail(error){const old=this.active;this.active=null;this.speaking=false;old?.onerror?.({error})}
 cancel(){this.canceled++;const old=this.active;this.active=null;this.speaking=false;old?.onerror?.({error:'canceled'})}
}
const local={lang:'pl-PL',name:'Polski',localService:true,default:true};
const remote={lang:'pl-PL',name:'Polski Premium',localService:false};
const localPremium={lang:'pl-PL',name:'Polski Enhanced',localService:true};
const make=(app,voices=[local],capable=true)=>{
 const video=new FakeElement({hidden:true,currentTime:0,paused:true,ended:false,seeking:false,playbackRate:1});
 const dialog=new FakeElement({open:true}),playButton=new FakeElement(),toggle=new FakeElement(),status=new FakeElement(),synthesis=capable?new FakeSpeech(voices):undefined,documentRef=new FakeElement({hidden:false}),windowRef=new FakeElement();
 const api=mountTutorialNarration({video,dialog,playButton,toggle,status,app,synthesis,Utterance:capable?class U{constructor(text){this.text=text}}:undefined,documentRef,windowRef});
 const start=()=>{playButton.emit('click');video.hidden=false;video.paused=false;video.emit('playing')};
 const seek=t=>{video.seeking=true;video.emit('seeking');video.currentTime=t;video.seeking=false;video.emit('seeked')};
 const advance=t=>{video.currentTime=t;video.emit('timeupdate')};
 return {video,dialog,playButton,toggle,status,synthesis,documentRef,windowRef,api,start,seek,advance};
};
let tests=0;function test(label,fn){fn();tests++;console.log('PASS',label)}
test('select local Polish; no substitution with remote or non-Polish',()=>{assert.equal(selectPolishLocalVoice([remote,local]),local);assert.equal(selectPolishLocalVoice([remote]),null);assert.equal(selectPolishLocalVoice([local,localPremium]),localPremium);assert.equal(selectPolishLocalVoice([{lang:'en-US',localService:true}]),null)});
for(const app of ['kitchen','bike','guitar'])test(app+' exact cue timing, no speak before play, no repeat while running',()=>{
 const m=make(app);assert.equal(m.synthesis.spoken.length,0);m.video.emit('playing');assert.equal(m.synthesis.spoken.length,0);m.start();assert.equal(m.synthesis.spoken[0].text,tutorialCueSets[app][0].text);for(const [i,c] of tutorialCueSets[app].entries()){if(i){m.synthesis.end();m.advance(c.start+.03)}assert.equal(m.synthesis.spoken.at(-1).text,c.text);m.advance(c.start+.4);assert.equal(m.synthesis.spoken.length,i+1)}m.api.dispose();assert.equal(m.synthesis.active,null);
});
test('pause, seek near boundary, seek past, restart, and close cancel own only',()=>{const m=make('kitchen');m.start();m.video.paused=true;m.video.emit('pause');assert.equal(m.synthesis.active,null);m.seek(13.9);assert.equal(m.synthesis.spoken.length,1);m.video.paused=false;m.video.emit('playing');assert.equal(m.synthesis.spoken.length,1);m.advance(14.1);assert.equal(m.synthesis.spoken.length,2);m.seek(0.5);assert.equal(m.synthesis.spoken.at(-1).text,tutorialCueSets.kitchen[0].text);m.dialog.open=false;m.dialog.emit('close');assert.equal(m.synthesis.active,null);m.video.emit('playing');assert.equal(m.synthesis.spoken.length,3);});
test('switch off cancels own; switch on resumes current scene; no unsolicited voice after closed',()=>{const m=make('bike');m.start();m.toggle.emit('click');assert.equal(m.synthesis.active,null);m.advance(8);assert.equal(m.synthesis.spoken.length,1);m.toggle.emit('click');assert.equal(m.synthesis.spoken.length,2);assert.equal(m.toggle.attributes.get('aria-pressed'),'true');m.dialog.emit('cancel');assert.equal(m.synthesis.active,null)});
test('local voice missing, async voiceschanged, silent fallback never remote',()=>{const m=make('guitar',[remote]);m.start();assert.equal(m.synthesis.spoken.length,0);assert.match(m.status.textContent,/Brak lokalnego polskiego głosu/);m.synthesis.voices=[local];m.synthesis.emit('voiceschanged');assert.equal(m.synthesis.spoken.length,1);assert.equal(m.synthesis.spoken[0].voice,local)});
test('unsupported synthesis: video stays playable, toggle disabled',()=>{const m=make('guitar',[],false);m.start();assert.equal(m.toggle.disabled,true);assert.match(m.status.textContent,/nie obsługuje lektora/)});
test('browser gesture denial recoverable via one direct toggle gesture',()=>{const m=make('guitar');m.start();m.synthesis.fail('not-allowed');assert.match(m.status.textContent,/Dotknij/);m.advance(.3);assert.equal(m.synthesis.spoken.length,1);m.toggle.emit('click');assert.equal(m.synthesis.spoken.length,2);assert.equal(m.toggle.attributes.get('aria-pressed'),'true')});
test('unrelated speech not canceled; defer until queue clears',()=>{const m=make('kitchen');m.synthesis.speaking=true;m.start();assert.equal(m.synthesis.canceled,0);assert.equal(m.synthesis.spoken.length,0);m.synthesis.speaking=false;m.advance(.1);assert.equal(m.synthesis.spoken.length,1);m.synthesis.end();m.synthesis.speaking=true;m.dialog.emit('close');assert.equal(m.synthesis.canceled,0)});
test('rate, buffering, visibility and pagehide stop narration without stale callbacks',()=>{const m=make('bike');m.start();const stale=m.synthesis.active;m.video.playbackRate=1.5;m.video.emit('ratechange');assert.equal(m.synthesis.active,null);assert.match(m.status.textContent,/normalnej prędkości/);stale.onend();m.video.playbackRate=1;m.video.emit('ratechange');assert.equal(m.synthesis.spoken.length,2);m.video.emit('waiting');assert.equal(m.synthesis.active,null);m.video.emit('playing');assert.equal(m.synthesis.spoken.length,3);m.documentRef.hidden=true;m.documentRef.emit('visibilitychange');assert.equal(m.synthesis.active,null);m.documentRef.hidden=false;m.documentRef.emit('visibilitychange');assert.equal(m.synthesis.spoken.length,4);m.windowRef.emit('pagehide');assert.equal(m.synthesis.active,null)});
test('new scene supersedes unfinished utterance and does not overlap',()=>{const m=make('guitar');m.start();m.advance(8.05);assert.equal(m.synthesis.canceled,1);assert.equal(m.synthesis.spoken.length,2);assert.equal(m.synthesis.active.text,tutorialCueSets.guitar[1].text)});
console.log(`${tests} suites passed`);
