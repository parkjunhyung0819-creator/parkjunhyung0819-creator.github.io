"use strict";
const $=id=>document.getElementById(id);
const stage=$("stage"),center=$("center"),panel=$("dialogue"),pop=$("modal"),sheet=$("sheet");
const art=name=>"assets/"+name, pick=a=>a[Math.floor(Math.random()*a.length)];
function el(tag,content,cls){const n=document.createElement(tag);if(content!=null)n.textContent=content;if(cls)n.className=cls;return n}
function button(label,fn,cls){const b=el("button",label,cls);b.type="button";b.onclick=e=>{e.stopPropagation();fn()};return b}
function read(key){try{return JSON.parse(localStorage.getItem("afterimage-v1-"+key))}catch{return null}}
function write(key,value){try{localStorage.setItem("afterimage-v1-"+key,JSON.stringify(value));return true}catch{return false}}
const settings=Object.assign({volume:.55,size:1},read("settings"));
const channels={music:new Audio(),ambience:new Audio(),sound:new Audio()};
let state,checkpoint,advance=null,frame=null,lastTime=0,mode="title",resumeButton=null,noticeTimer,heldMovie=false;
function fresh(){return {pc:0,name:"나",turn_number:1,taken_this_turn:false,doses_total:0,suspicion:0,guilt:0,trust:0,inventory:[],letter_open:false,day5_distortion:0,day4_forced:false,history:[],bg:"classroom",sceneArgs:"",sceneType:"vignette",music:"",ambience:""}}
function sound(ch,name){const a=channels[ch];if(ch!=="sound"){state[ch]=name;if(name && a.dataset.track===name&&!a.paused)return}
 a.pause();a.dataset.track=name;if(!name)return;a.src=art(name+".mp3");a.loop=ch!=="sound";a.volume=settings.volume*(ch==="ambience"?.28:ch==="music"?.63:.8);a.play().catch(()=>{});}
function clock(ts){const delta=lastTime?Math.min(ts-lastTime,250):0;lastTime=ts;if(!pop.open&&!document.hidden&&frame)frame(delta);requestAnimationFrame(clock)}requestAnimationFrame(clock);
function delay(ms,fn){frame=dt=>{ms-=dt;if(ms<=0){frame=null;fn()}}}
function notice(text){$("notice").textContent=text;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$("notice").textContent="",1800)}
function line(who,text){$("speaker").textContent=who;$("line").textContent=text;$("line").style.fontSize=settings.size===1?"":"1.8rem"}
function clearUI(){advance=null;frame=null;center.replaceChildren();$("options").replaceChildren();$("arrow").hidden=true;stage.classList.remove("fog","dark","rush","room");$("effects").style.background="";panel.hidden=false;line("","")}
function scene(type,args){
 state.sceneType=type;state.sceneArgs=args;const names=[...args.matchAll(/"([^"]+)"/g)].map(m=>m[1]);
 const centered=type==="friend_center",bg=centered?"cafeteria":names[0],face=names[centered?0:1];state.bg=bg;
 const pane=el("div",null,"scene");pane.style.backgroundImage=(args.includes("dusk=True")?"linear-gradient(#34283c66,#34283c66),":"")+"url("+art(bg+".webp")+")";
 function portrait(id,cls){const img=el("img",null,cls);img.alt="";img.src=art(id+".webp");pane.append(img)}
 if(face){if(!centered&&!args.includes("close=True"))portrait(args.includes("weary=True")?"weary":"neutral","left");portrait(face,centered||args.includes("close=True")?"solo":"right")}
 const v=$("view"),old=v.lastElementChild;v.replaceChildren(...(old?[old]:[]),pane);if(old)setTimeout(()=>old.remove(),460);
 stage.classList.toggle("fracture",args.includes("blurred=True"));
}
function bg(name){scene("vignette",JSON.stringify(name))}
function choice(items){for(const [title,fn] of items)$("options").append(button(title,fn))}
function next(){clearUI();run()}
function value(v){if(v==="True"||v==="False")return v==="True";if(/^"/.test(v)||/^-?\d+$/.test(v))return JSON.parse(v);return state[v]}
function test(expr){return expr.split(" or ").some(part=>{const [a,op,b]=part.split(" ");if(!op)return !!state[a];const l=state[a],r=value(b);return op==="=="?l===r:op===">="?l>=r:l<=r})}
function dose(){if(!state.taken_this_turn){state.taken_this_turn=true;state.doses_total++}sound("sound","swallow")}
function run(){while(state.pc<STORY.code.length){const at=state.pc,[op,a,b,c]=STORY.code[state.pc++];$("day").textContent="DAY "+String(state.turn_number).padStart(2,"0");$("bag").hidden=!state.bag_available;
 if(["say","menu","screen","study"].includes(op)){checkpoint={...structuredClone(state),pc:at};}
 switch(op){
 case "jump":state.pc=STORY.labels[a];break;case "go":state.pc=a;break;case "unless":if(!test(a))state.pc=b;break;
 case "set":state[a]=b==="="?value(c):state[a]+(b==="+="?1:-1)*value(c);break;
 case "get":if(!state.inventory.includes(a))state.inventory.push(a);break;case "notice":notice(a);break;
 case "audio":sound(a,b);break;case "scene":scene(a,b);stage.classList.remove("dark");break;
 case "haze":stage.classList.add("fog");break;case "dark":stage.classList.add("dark");break;
 case "wait":delay(a,next);return;
 case "swallow":stage.classList.add("dark");if(a)dose();else sound("sound","swallow");delay(850,next);return;
 case "say":{
 const raw=b.replace("[player_name]",state.name),txt=raw.replace(/\{[^}]*\}/g,"");
 line(({me:state.name,friend:"서연",teacher:"선생님",system_voice:"소지품"})[a]||"",txt);
 advance=next;$("arrow").hidden=false;if(raw.includes("{nw}")){if(raw.includes("{w=0.4}")){let t=0;frame=dt=>{t+=dt;line(state.name,"그래. 그러자."+".".repeat(Math.min(3,Math.floor(t/400))));if(t>=1500)next()}}else delay(860,next)}return}
 case "menu":line("","");choice(a.map(([label,pc])=>[label,()=>{state.pc=pc;next()}]));return;
 case "screen":screen(a,b);return;case "study":study();return;
 default:throw Error(op)
 }}}
function card(title,subtitle){const box=el("div",null,"card");box.append(el("small",subtitle),el("h2",title));center.append(box);return box}
function screen(name,args){const strings=[...args.matchAll(/"([^"]+)"/g)].map(m=>m[1]);
 switch(name){
 case "enter_name":{const box=card("이름을 알려줘","");const form=el("form"),i=el("input");i.maxLength=12;i.autocomplete="off";i.setAttribute("aria-label","이름");const b=el("button","시작하기");form.append(i,b);form.onsubmit=e=>{e.preventDefault();state.name=i.value.trim()||"나";next()};box.append(form);i.focus();break}
 case "chapter_card":card(strings[1],strings[0]);delay(1500,next);advance=next;break;
 case "keepsake":{stage.classList.add("fog");const img=el("img",null,"prop");img.src=art(strings[0]+".webp");img.alt=strings[0]==="ticket"?"영화표":"약통";center.append(img);delay(strings[0]==="ticket"?4000:2000,next);advance=next;break}
 case "room_search":case "forced_cabinet":case "day3_room":case "rest_or_study":room(name,args);break;
 case "cupboard_choice":case "forced_dose":line(state.name,name==="forced_dose"?"약을 먹고 시작하자.":"오늘은 어떻게 할까.");choice([["복용한다",()=>{state._return=true;next()}],...(name==="forced_dose"?[]:[["복용하지 않는다",()=>{state._return=false;next()}]])]);break;
 case "rewritten_choice":line("","그래도 복용한다");$("line").classList.add("jitter");delay(1000,()=>{$("line").classList.remove("jitter");next()});break;
 case "drifting":stage.classList.add("fog");delay(3000,next);break;
 case "bench_intro":case "letter_cutscene":case "brain_end_movie":{const video=el("video");video.src=art(({bench_intro:"bench_1",letter_cutscene:"bench_2",brain_end_movie:"brain_end"})[name]+".webm");video.playsInline=true;video.muted=true;video.onended=next;video.onerror=()=>{panel.hidden=false;line("","영상을 재생할 수 없습니다.");choice([["계속하기",next]])};center.append(video);panel.hidden=true;video.play().catch(()=>{video.controls=true});break}
 case "fractured_rush":{stage.classList.add("rush");let n=0;function show(){if(n===STORY.broken.length){next();return}bg(["classroom","bench","2nd_studyroom"][n%3]);line("서연",STORY.broken[n]);delay(Math.max(120,650-n++*19),show)}show();break}
 case "chapter_report":result();break;default:throw Error(name)
 }}
function room(name,args){
 stage.classList.add("room");const map=el("div",null,"roommap");center.append(map);
 bg(state.turn_number===1?"studyroom":"2nd_studyroom");
 const cabinetOnly=name==="forced_cabinet"||(name==="room_search"&&args==="True"),optional=name==="day3_room",bed=name==="rest_or_study";
 line(state.name,cabinetOnly?"찬장에 넣어 뒀는데…":bed?"조금 더 할까, 아니면 잘까.":"책상에 앉아 볼까.");
 let misses=0;advance=()=>line(state.name,(["그래도 공부는 해야겠지?","키보드 키감이 별로던데…","일단 앉아서 자판이나 두들겨야지."][misses++]||pick(["하아….","힘들다, 진짜.","공부는 왜 할까?"])));
 function hit(label,css,rect,fn){const b=button("",fn,"hit "+css);b.append(el("span",label));Object.assign(b.style,rect);map.append(b)}
 if(cabinetOnly||optional)hit("찬장","cabinet",{left:"27%",top:"11%",width:"23%",height:"50%"},()=>{state._return="cabinet";next()});
 if(bed)hit("침대","",{left:"3%",top:"30%",width:"28%",height:"25%"},()=>{state._return="sleep";next()});
 hit("키보드","key",{left:"37%",top:"73%",width:"25%",height:"21%"},()=>{if(cabinetOnly){line(state.name,"약이 있었는데…");return}state._return="typing";next()})
}
function pool(){const {practice,short,hard}=STORY.words;if(state.day4_forced)return short.filter(x=>x.length<=2);if(state.midgame_dose&&state.turn_number===4)return [...short,"book","calm","hope","warm"];if(state.taken_this_turn)return short;if(state.turn_number===4)return hard.filter(x=>x.length>=9);return practice.filter(x=>x.length>=(state.turn_number===1?5:7))}
function study(){
 bg("typescreen");sound("music",state.day5_distortion?"typing_game_after_medication_distortion_30s":"typing_game_before");
 let time=state.turn_number===1?15000:25000,score=0,real=0,errors=0,offered=false,ticks=0,elapsed=0,word="";
 const box=el("div",null,"study"),bar=el("header"),timer=el("b"),points=el("span","0 점"),target=el("strong"),form=el("form"),input=el("input"),send=el("button","입력");
 const portrait=el("img",null,"study-portrait");portrait.src=art("student_0.png");portrait.alt="";center.append(portrait);
 input.autocomplete="off";input.spellcheck=false;input.autocapitalize="off";input.setAttribute("aria-label","제시어 입력");
 bar.append(timer,points,button("×",()=>ask("오늘은 여기까지 할까?",[["계속하기",()=>input.focus()],["그만하기",finish]]),"exit"));box.append(bar,target,form);form.append(input,send);center.append(box);
 function choose(){word=pick(pool().filter(x=>x!==word));target.textContent=word}choose();input.focus();line("공부","보이는 단어를 따라 치고 Enter를 누르자.");
 form.onsubmit=e=>{e.preventDefault();if(!input.value.trim())return;const ok=input.value.trim().toLowerCase()===word.toLowerCase();if(ok){score+=2;real+=state.taken_this_turn?1:2;choose()}else errors++;portrait.src=art("student_"+(errors>=5?3:errors>=3?2:errors>=1?1:0)+".png");
 const reaction=state.turn_number>=3?(state.taken_this_turn?pick(["확실히 쉬워지네.","집중 잘된다.","아까보다 잘 읽힌다.","손이 빨리 움직여.","조금만 더 해 보자.","이제 좀 할 수 있겠다."]):pick(["어? 이렇게 어려웠나?","뭐야, 집중이 하나도 안 돼.","분명 아는 단어인데…","손이 자꾸 멈추네.","약을 다시 먹어봐야 하나…"])):"";
 line(ok?"정답":"다시 한 번",reaction||(ok?"기억해 뒀다.":"단어를 다시 보자."));points.textContent=score+" 점";input.value="";input.focus()};
 function finish(){clearUI();state.history.push({day:state.turn_number,score,real,errors});if(state.day5_distortion){next();return}sound("music","title_screen_bgm");card(score+"점","DAY "+state.turn_number+" · 학습 기록");line("","맞힌 단어 "+score/2+"개　·　오타 "+errors+"회");advance=next;$("arrow").hidden=false}
 timer.textContent=Math.ceil(time/1000)+"초";
 frame=dt=>{time-=dt;elapsed+=dt;if(time<=0){finish();return}if(state.turn_number===4&&!state.taken_this_turn&&!offered&&time<=15000){offered=true;ask("약을 먹고 계속할까?",[["복용한다",()=>{dose();state.midgame_dose=true;choose();input.focus()}],["이대로 계속한다",()=>input.focus()]]);return}
 if(elapsed<150)return;elapsed=0;ticks++;timer.textContent=(state.day4_forced&&ticks%5===0?pick([1382,-38,4,-2,99]):Math.ceil(time/1000))+"초";
 if(state.day5_distortion){const mod=state.day5_distortion===2?2:4;target.textContent=[...word].map((c,i)=>(i+ticks)%mod===0?"▒":c).join("");target.classList.add("jitter");input.classList.add("jitter");if(time<7000){$("effects").style.background="linear-gradient(rgba(26,19,30,"+(1-time/7000)+"),rgba(26,19,30,"+(1-time/7000)+")), url("+art("unravel.webp")+") center/cover";box.style.opacity=Math.min(1,.25+time/4000)}}};
}
function openSheet(title,kind=""){if(!pop.open){const vid=center.querySelector("video");heldMovie=!!vid&&!vid.paused;if(heldMovie)vid.pause();pop.showModal()}pop.className=kind;sheet.replaceChildren(el("h2",title))}
function closeSheet(){pop.close();pop.className="";if(heldMovie){center.querySelector("video")?.play().catch(()=>{});heldMovie=false}}
function ask(title,items){openSheet(title);const actions=el("div",null,"actions");items.forEach(([t,f])=>actions.append(button(t,()=>{closeSheet();f()})));sheet.append(actions)}
function bag(){openSheet("소지품");const row=el("div",null,"actions");
 for(const item of state.inventory){const t=item==="ticket"?"영화표":state.letter_open?"읽은 편지":"봉인된 편지";const b=button(t,()=>{if(item==="ticket"){openSheet("영화표");const img=el("img");img.src=art("ticket.webp");img.style.width="100%";img.style.height="auto";sheet.append(img,button("가방으로",bag));return}state.letter_open=true;if(checkpoint)checkpoint.letter_open=true;sound("sound","paper");openSheet("서연의 편지","letter");sheet.append(el("article",state.name+"에게\n\n"+STORY.letter+"\n\n서연이가"),button("접기",bag))});const img=el("img");img.alt="";img.src=art((item==="letter"&&state.letter_open?"letter_open":item)+".webp");b.prepend(img);row.append(b)}sheet.append(row,button("닫기",closeSheet))}
function options(){openSheet("환경설정");const label=el("label","전체 음량"),range=el("input");range.type="range";range.min=0;range.max=1;range.step=.05;range.value=settings.volume;range.oninput=()=>{settings.volume=Number(range.value);for(const [ch,a] of Object.entries(channels))a.volume=settings.volume*(ch==="ambience"?.28:ch==="music"?.63:.8);write("settings",settings)};label.append(range);const font=button(settings.size===1?"글자 크기 · 기본":"글자 크기 · 크게",()=>{settings.size=settings.size===1?1.2:1;write("settings",settings);$("line").style.fontSize=settings.size===1?"":"1.8rem";options()});sheet.append(label,font,button("닫기",closeSheet))}
function slots(saving){
 openSheet(saving?"저장할 곳":"저장한 기록");const grid=el("div",null,"slots");
 for(let number=1;number<=9;number++){
  const key="slot"+number,record=read(key)||(number===1?read("save"):null);
  const label=String(number).padStart(2,"0")+"　"+(record?"DAY "+record.turn_number:"빈 자리");
  const b=button(label,()=>{if(!saving){closeSheet();loadGame(record);return}
   const save=()=>{const ok=write(key,checkpoint)&&write("save",checkpoint);if(pop.open)closeSheet();notice(ok?"저장했어.":"이 브라우저에 저장할 수 없어.")};
   if(record)ask("여기에 덮어쓸까?",[["돌아가기",()=>slots(true)],["덮어쓰기",save]]);else save();
  });b.disabled=!saving&&!record;grid.append(b)
 }
 sheet.append(grid,button("닫기",closeSheet))
}
function menu(){if(mode==="title"){options();return}openSheet("잠시 멈춤");const row=el("div",null,"actions");row.append(button("계속하기",closeSheet),button("환경설정",options));if(state.bag_available)row.append(button("소지품",bag));
 if(checkpoint&&mode!=="end")row.append(button("저장",()=>slots(true)));if(read("save"))row.append(button("불러오기",()=>slots(false)));row.append(button("처음으로",()=>ask("처음 화면으로 돌아갈까?",[["계속하기",()=>{}],["돌아가기",title]])));sheet.append(row)}
function result(){mode="end";$("bag").hidden=true;card(state.ending_code,"시험 전날의 기록");const real=state.history.reduce((n,d)=>n+d.real,0);line("최종 기록","신뢰 "+state.trust+"　의심 "+state.suspicion+"　죄책감 "+state.guilt+"　복용 "+state.doses_total+"회\n소지품 "+state.inventory.length+"/2 · "+(state.letter_open?"개봉한 편지":"봉인된 편지")+"　학습 "+real+"점");choice([["처음으로",title]])}
function title(){clearUI();mode="title";state=fresh();checkpoint=null;for(const a of Object.values(channels))a.pause();bg("bench");$("bag").hidden=true;$("day").textContent="";panel.hidden=true;
 const box=el("div",null,"titlebox");box.append(el("h1","약물지도"));const row=el("div",null,"actions");row.append(button("새 게임",()=>{mode="play";state=fresh();next()}));if(read("save"))row.append(button("이어하기",()=>slots(false)));row.append(button("환경설정",options));box.append(row);center.append(box)}
function loadGame(saved=read("save")){if(!saved||!Number.isInteger(saved.pc)||!STORY.code[saved.pc])return;clearUI();state=Object.assign(fresh(),saved);mode="play";scene(state.sceneType,state.sceneArgs||'"classroom"');sound("music",state.music);sound("ambience",state.ambience);run()}
$("pause").onclick=menu;$("bag").onclick=bag;pop.oncancel=e=>{e.preventDefault();if(sheet.querySelector(".actions")&&["오늘은 여기까지 할까?","약을 먹고 계속할까?"].includes(sheet.firstChild.textContent))return;closeSheet()};
const bagIcon=el("img");bagIcon.src=art("satchel.png");bagIcon.alt="";$("bag").prepend(bagIcon);
stage.addEventListener("click",e=>{if(!pop.open&&!e.target.closest("button,input,form,dialog,video")&&advance)advance()});
document.addEventListener("keydown",e=>{if(e.isComposing||e.repeat)return;if(e.key==="Escape"&&!pop.open){e.preventDefault();menu();return}if(pop.open||e.target.closest("input,button,form,video"))return;if((e.key==="Enter"||e.key===" ")&&advance){e.preventDefault();advance()}});
title();
