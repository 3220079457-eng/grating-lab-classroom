"use strict";
const stageNames=["实验目的","实验仪器","实验步骤与注意事项","实验原理","仿真与自测","实测记录（表4-1）","导出实验报告"];
// These IDs also index stored answers and reports. Only their classroom order changes.
const journeyOrder=[0,1,3,2,4,5,6];
const stepHash=id=>"#step-"+(journeyOrder.indexOf(id)+1);
draft.responses ??= {};
// Older drafts stored the three observations together in the first field.
const observations = draft.responses[4] ??= [];
while (observations.length < 3) observations.push("");
let stage = 0;
const nav=by("journey"), advance=by("advance"),form=by("entryForm");
const topButtons=journeyOrder.map((id,i)=>{const b=action((i+1)+" "+stageNames[id],()=>location.hash=stepHash(id));nav.append(b);return b});
function refresh(){
 topButtons.forEach((b,i)=>b.setAttribute("aria-current",journeyOrder[i]===stage?"step":"false"));
 by("continue").hidden=stage===6;
 advance.hidden=stage===6;
}
function dirty(i){
 save();
 document.querySelector(".paper")?.remove();refresh();
}
function referenceBox(entries){
 const box=el("details");box.id="references";
 box.append(el("summary","查看参考答案"));
 for(const [prompt,reference] of entries)box.append(el("h3",prompt),el("p",reference));
 return box;
}
function written(){
 form.replaceChildren();
 by("thinking").querySelector("details")?.remove();
 if(stage===6)by("thinking").append(referenceBox(thoughtReferences));
 const entries=rubrics[stage];if(!entries||stage>=6)return;
 if(stage===5){form.append(referenceBox(entries));return}
 const card=el("article");card.className="card";card.append(el("h2",stageNames[stage]),el("p","按条用自己的话填写，可随时展开参考答案自查。"));
 const answers=draft.responses[stage]??=entries.map(()=>"");
 entries.forEach(([prompt],i)=>{const label=el("label",prompt),area=el("textarea");area.value=answers[i]||"";area.rows=2;area.oninput=()=>{answers[i]=area.value;dirty(stage)};label.append(area);card.append(label)});
 card.append(referenceBox(entries));form.append(card);
 const reviewIndices=[[0],[1],[],[2,3],[],[]][stage];
 for(const i of reviewIndices){
   const [question,options,correct,reason]=prepChecks[i],practice=el("details");practice.className="card";practice.append(el("summary","随堂练习 · "+question));
   const result=el("p",draft.prepChecks?.[i]?.at(-1)?.value||"");options.forEach((option,j)=>practice.append(action(option,()=>{draft.prepChecks??={};(draft.prepChecks[i]??=[]).push({value:option,ok:j===correct});save();result.textContent=(j===correct?"正确。":"再想想。")+reason})));practice.append(result);form.append(practice);
 }
}
const submitted=by("submit"),outputs=el("div");outputs.id="reportActions";submitted.before(outputs);outputs.append(action("预览报告",()=>previewReport().scrollIntoView({block:"start"})),action("打印 / 导出 PDF",async()=>{const p=previewReport();if(!p)return;await Promise.all([...p.querySelectorAll("img")].map(im=>im.decode().catch(()=>{})));document.body.classList.add("print-report");window.print()}),submitted);
window.addEventListener("beforeprint",()=>{
 if(!profile||by("report").hidden)return;
 if(!by("report").querySelector(".paper"))previewReport();
 document.body.classList.add("print-report");
});
window.addEventListener("afterprint",()=>document.body.classList.remove("print-report"));
by("report").addEventListener("input",()=>dirty(6));
by("measure").addEventListener("input",e=>{if(e.target.id!=="mode"&&by("mode").value==="real")dirty(5)});
const studentPage=()=>location.hash!=="#teacher"&&location.hash!=="#shelf"&&!!location.hash;
function route(){
 stop();
 const shelf=!location.hash||location.hash==="#shelf",teacher=location.hash==="#teacher",active=studentPage()&&!!profile;
 by("shelf").hidden=!(shelf||(!profile&&!teacher));by("teacher").hidden=!teacher;
 document.querySelector(".mast").hidden=!active;nav.hidden=advance.hidden=!active;
 by("logout").hidden=!profile;by("learn").hidden=by("measure").hidden=by("report").hidden=true;
 if(!active){if(studentPage()&&!by("login").open)by("login").showModal();return}
 const hash=location.hash.slice(1),requested=/^step-[1-7]$/.test(hash)?journeyOrder[Number(hash.slice(5))-1]:({learn:draft.lastStage??0,report:6,sim:4,quiz:4,data:5,review:6})[hash]??0;
 stage=requested;draft.lastStage=stage;save();history.replaceState(null,"",stepHash(stage));
 by("who").textContent=profile.student+" · "+profile.number;
 by("learn").hidden=stage===6;by("measure").hidden=stage!==5;by("report").hidden=stage!==6;
 const visiblePanels=[[0],[1],[],[2,3],[4],[],[]][stage];prepPanels.forEach((panel,i)=>panel.hidden=!visiblePanels.includes(i));
 by("materials").hidden=stage>3;written();
 if(stage===5)by("measure").append(form);else by("learn").prepend(form);
 form.hidden=stage===6;refresh();if(stage===6)previewReport();
 window.scrollTo(0,0);
}
by("continue").onclick=()=>{const next=journeyOrder[journeyOrder.indexOf(stage)+1];if(next!==undefined)location.hash=stepHash(next)};
const login=by("login");login.querySelector("form").onsubmit=e=>{
 e.preventDefault();const f=e.target.elements,name=f.student.value.trim(),id=f.number.value.trim();
 if(!name||!id||f.password.value!==courseConfig.password){login.querySelector("p").textContent="请检查姓名、学号与课堂密码。";return}
 sessionStorage.setItem("grating-login",JSON.stringify({student:name,number:id}));
 const legacy=JSON.parse(localStorage.getItem("optics-class-draft-v1")||"null");
 if(legacy?.identity?.number===id&&!localStorage.getItem("optics-class-draft-v1:"+id)){localStorage.setItem("optics-class-draft-v1:"+id,JSON.stringify(legacy));const raw=localStorage.getItem("grating-measure-v1-real");if(raw)localStorage.setItem("grating-measure-v1-real:"+id,raw)}
 location.reload();
};
by("cancelLogin").onclick=()=>login.close();login.onclose=()=>{if(!profile)location.hash="shelf"};
by("logout").onclick=()=>{sessionStorage.removeItem("grating-login");history.replaceState(null,"","#shelf");location.reload()};
const toolsBox=el("div");toolsBox.id="dialTools";
const dialRange=el("input");dialRange.type="range";dialRange.min=0;dialRange.max=21599;dialRange.step=1;
function rotate(angle){stop();manualAngle=((Math.round(angle*60)%21600)+21600)%21600/60;draw()}
dialRange.oninput=()=>rotate(Number(dialRange.value)/60);
const coarse=el("label","转动度盘");coarse.append(dialRange);
const fine=el("div");fine.className="dial-fine";
for(const [caption,delta] of [["−1′",-1],["+1′",1]])fine.append(action(caption,()=>rotate((Number(dialRange.value)+delta)/60)));
for(const [i,caption] of ["读游标Ⅰ","读游标Ⅱ"].entries())fine.append(action(caption,()=>{selectedVernier=i;draw()}));
toolsBox.append(coarse,fine);by("scene").after(toolsBox);toolsBox.hidden=true;
const dialCanvas=by("scene");
function pointerAngle(event){
 const box=dialCanvas.getBoundingClientRect();
 const x=(event.clientX-box.left)*dialCanvas.width/box.width-465;
 const y=(event.clientY-box.top)*dialCanvas.height/box.height-165;
 return {distance:Math.hypot(x,y),angle:Math.atan2(x,-y)*180/Math.PI};
}
let dragOrigin=null;
dialCanvas.addEventListener("pointerdown",event=>{
 const point=pointerAngle(event);
 if(lesson!==1||point.distance>140||point.distance<12)return;
 dialCanvas.setPointerCapture(event.pointerId);
 dragOrigin=point.angle+Number(dialRange.value)/60;rotate(Number(dialRange.value)/60);
});
dialCanvas.addEventListener("pointermove",event=>{
 if(lesson===1&&dialCanvas.hasPointerCapture(event.pointerId))rotate(dragOrigin-pointerAngle(event).angle);
});
by("lessons").addEventListener("click",()=>{toolsBox.hidden=lesson!==1;dialCanvas.style.touchAction=lesson===1?"none":"auto"});

let pasteNoticeTimer;
function discouragePaste(event){
 if(!event.target.matches("#entryForm textarea,#thinking textarea,#analysis,#measure textarea,#measure input:not([type=file]),#answers input"))return;
 if(event.type==="keydown"&&!(event.key.toLowerCase()==="v"&&(event.ctrlKey||event.metaKey)))return;
 event.preventDefault();
 const status=by("pasteNotice");status.textContent="请用自己的话手动输入，暂不支持直接粘贴";status.hidden=false;
 clearTimeout(pasteNoticeTimer);pasteNoticeTimer=setTimeout(()=>status.hidden=true,3000);
}
for(const type of ["keydown","paste","drop"])document.addEventListener(type,discouragePaste);
window.addEventListener("hashchange",route);window.addEventListener("pageshow",route);route();


// Save text edits on change as well as input, including browser autofill.
document.addEventListener("change",event=>{
 const input=event.target;
 if(input.matches("textarea,input:not([type=file]):not([type=password]),select")&&typeof input.oninput==="function"){
   input.oninput(event);
 }
});
