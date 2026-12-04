"use strict";
const by = id => document.getElementById(id);
const lessons = [
 {title:"光栅衍射与色散",page:0,ref:"实验目的与光栅方程",steps:["一束白光沿法线入射到光栅。","各波长的零级都沿法线出射，重合形成白色零级中央像。","正、负一级方向的相邻缝光程差分别为 +λ 和 −λ。它们与零级同时出射。","正入射时 d sin φ = kλ。固定光栅和级次，波长越长，衍射角的绝对值越大。"],q:"在正一级光谱中，哪条谱线离零级最远？",choices:["蓝线 435.8 nm","绿线 546.1 nm","黄线 579.0 nm"],answer:2,hint:"固定光栅常数和级次，比较各波长对应的 sin φ。"},
 {title:"跟随分光计读双游标",page:3,ref:"表 4-1 · 左右角位置",steps:["第 1 步 · 0 级初始位置。白色中央像对准叉丝。Ⅰ 30° 00′，Ⅱ 210° 00′。","第 2 步 · 转向负一级。负一级绿线对准叉丝。Ⅰ 14° 10′，Ⅱ 194° 10′。","第 3 步 · 逆向转过零级，正一级绿线对准叉丝。Ⅰ 45° 50′，Ⅱ 225° 50′。","第 4 步 · 计算并作答。左Ⅰ 14° 10′、右Ⅰ 45° 50′；左Ⅱ 194° 10′、右Ⅱ 225° 50′。分别相减取半并求平均。"],q:"这条绿线的衍射角是多少度、多少分？",answer:"15° 50′",hint:"左右相差 31° 40′，取差值的一半。"},
 {title:"调节狭缝观察黄双线",page:5,ref:"思考题 · 狭缝宽度",steps:["观察 577.0 nm 和 579.0 nm 两条黄线。画面为局部放大示意。","入口狭缝较窄时谱线较细，通光量较小。","逐渐加宽狭缝，谱线变亮，同时线像变宽。","两条线的中心位置保持不变，但宽线像开始重叠。"],q:"黄双线很亮却难以区分。保持级次和光栅不变，先怎样调节？",choices:["适当收窄入口狭缝","继续加宽入口狭缝"],answer:0,hint:"比较两条线中心之间的距离和每条线本身的宽度。"}
];
const profile=JSON.parse(sessionStorage.getItem("grating-login")||"null");
const suffix=profile?":"+profile.number:":guest";
const draftKey="optics-class-draft-v1"+suffix;
const measurementKey=mode=>"grating-measure-v1-"+mode+suffix;
const draft=JSON.parse(localStorage.getItem(draftKey)||"null") || {id:crypto.randomUUID(),version:0,attempts:[[],[],[]],student:"",analysis:"",figure:"",material:""};
if(profile){draft.student=profile.student;draft.identity={...draft.identity,number:profile.number}}
// Restores write the draft and both measurement modes together in one atomic storage operation.
function storedMeasurement(mode){
 if(draft.measurements)return draft.measurements[mode];
 return JSON.parse(localStorage.getItem(measurementKey(mode)) || "null");
}
function showSaveStatus(ok){
 const status=by("saveStatus");
 if(status){status.textContent=ok?"已自动保存 · 本浏览器":"保存失败，请保留当前页面并检查浏览器存储空间";status.dataset.state=ok?"saved":"error"}
}
function save(){
 try{localStorage.setItem(draftKey,JSON.stringify(draft));showSaveStatus(true);return true}
 catch{showSaveStatus(false);return false}
}
const canvas=by("scene"),ctx=canvas.getContext("2d");
let lesson=0,progress=0,timer=null,stepFrame=null,stepTarget=null;
const dialStops=[0,33,66,100];
function dialStep(){
 return progress<33?0:progress<66?1:progress<100?2:3;
}
function dialPosition(){
 const phi=15+50/60;
 // Hold each alignment for reading, then rotate the main scale towards the next line.
 const sweep=(start,end)=>{
   const u=Math.max(0,Math.min(1,(progress-start)/(end-start)));
   return u*u*(3-2*u);
 };
 return 30-phi*sweep(8,33)+2*phi*sweep(43,66);
}
function line(x,y,X,Y,color,width=2){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
function label(s,x,y,c="#b7cec6",size=19){ctx.fillStyle=c;ctx.font=size+"px system-ui";ctx.fillText(s,x,y)}
const mercuryLight=[
 {name:"蓝",nm:435.8,color:"#82a7ff"},
 {name:"绿",nm:546.1,color:"#80e5a2"},
 {name:"黄一",nm:577.0,color:"#ffdc79"},
 {name:"黄二",nm:579.0,color:"#ffe389"}
];
let rayView="diffraction",wavelengthIndex=0;
function activeLight(){return mercuryLight[wavelengthIndex]}
function firstOrderAngle(light){return Math.asin(light.nm/2000)}
function syncRayTools(){
 by("gratingTools").hidden=lesson!==0;
 by("wavelengths").hidden=rayView!=="dispersion";
 for(const button of by("gratingTools").querySelectorAll("[data-view]"))button.setAttribute("aria-pressed",String(button.dataset.view===rayView));
 for(const [i,button] of [...by("wavelengths").children].entries())button.setAttribute("aria-pressed",String(i===wavelengthIndex));
 const light=activeLight(),angle=(firstOrderAngle(light)*180/Math.PI).toFixed(2);
 by("rayReading").textContent=rayView==="diffraction"?"白光正入射 · 白色零级与两侧的正、负一级光谱同时出射。":
   "d = 2000 nm　零级 0°　正一级 +"+angle+"°　负一级 −"+angle+"°";
}
for(const button of by("gratingTools").querySelectorAll("[data-view]"))button.onclick=()=>{
 if(rayView===button.dataset.view)return;
 rayView=button.dataset.view;syncRayTools();seek(rayView==="dispersion"?100:0);
};
mercuryLight.forEach((light,i)=>{
 const button=document.createElement("button");button.type="button";button.textContent=light.name+" "+light.nm.toFixed(1)+" nm";
 button.onclick=()=>{wavelengthIndex=i;syncRayTools();draw()};by("wavelengths").append(button);
});
function drawGratingRays(t){
 const light=activeLight(),angle=firstOrderAngle(light);
 const start=55,grating=286,axis=160,length=433;
 // The incident plane front reaches every illuminated slit at the same instant.
 const distance=t*(grating-start+length),incoming=Math.min(distance,grating-start);
 const whiteBeam=rayView==="diffraction";
 if(whiteBeam){
   line(start,axis,start+incoming,axis,"#ffffff",4);
 }else{
   for(const y of [axis-10,axis,axis+10])line(start,y,start+incoming,y,light.color,2);
   for(let x=start+incoming;x>start;x-=32)line(x,axis-12,x,axis+12,light.color,1);
 }
 for(let y=axis-45;y<=axis+45;y+=10)line(grating,y-3,grating,y+3,"#c6d8d0",4);
 label(whiteBeam?"入射白光":"平行入射光",start,axis+48);label("光栅",grating-18,axis+79);
 const outgoing=distance-(grating-start);
 if(outgoing<=0)return;
 if(whiteBeam){
   line(grating,axis,grating+outgoing,axis,"#ffffff",3);
   label("零级",740,axis+6,"#ffffff",20);
   for(const order of [1,-1]){
     for(const band of mercuryLight){
       const theta=order*firstOrderAngle(band);
       line(grating,axis,grating+outgoing*Math.cos(theta),axis-outgoing*Math.sin(theta),band.color,2);
     }
     label(order===1?"正一级":"负一级",740,axis-order*length*Math.sin(firstOrderAngle(mercuryLight[1]))+6);
   }
   return;
 }
 // Equal propagation distance along all three directions. For k=0 the outgoing fronts stay parallel to the grating.
 for(const order of [1,0,-1]){
   const theta=order*angle,dx=Math.cos(theta),dy=-Math.sin(theta);
   if(order===0){
     for(const offset of [-10,0,10])line(grating,axis+offset,grating+outgoing,axis+offset,light.color,2);
   }else line(grating,axis,grating+outgoing*dx,axis+outgoing*dy,light.color,3);
   for(let d=outgoing;d>0;d-=32){
     const x=grating+d*dx,y=axis+d*dy;
     const span=order===0?12:7;
     line(x-span*dy,y+span*dx,x+span*dy,y-span*dx,light.color,1);
   }
   label(["负一级","零级","正一级"][order+1],740,axis+length*dy+6,light.color,20);
 }
}
function draw(){
 ctx.clearRect(0,0,880,330);
 for(let x=0;x<880;x+=40)line(x,0,x,330,"#1b353b",1);
 for(let y=0;y<330;y+=40)line(0,y,880,y,"#1b353b",1);
 const t=progress/100;
 if(lesson===0){
  drawGratingRays(t);
 }else if(lesson===1){
  const phi=15+50/60;
  const angle=manualAngle??dialPosition();
  label("望远镜视野",62,54);ctx.save();ctx.beginPath();ctx.arc(165,165,83,0,Math.PI*2);ctx.fillStyle="#081b1c";ctx.fill();ctx.clip();
  for(const offset of [-phi,0,phi]){
    const x=165+(30+offset-angle)*12;line(x,80,x,250,offset?"#69ee9b":"white",5);
  }
  line(165,80,165,250,"#919f96",1);line(80,165,250,165,"#919f96",1);ctx.restore();
  const centered=Math.abs(angle-30)<.01?"0 级中央像":Math.abs(angle-(30-phi))<.01?"负一级绿线":Math.abs(angle-(30+phi))<.01?"正一级绿线":"寻找谱线";
  label(centered,68,284,"#c6edda",17);
  drawDial(ctx,angle);
 }else{
  const halfWidth=Math.round(2+27*t**3);
  ctx.fillStyle="hsl(48 94% "+Math.round(47+17*t)+"%)";
  for(const center of [420,470])ctx.fillRect(center-halfWidth,75,2*halfWidth,135);
  label("577.0 nm",326,248,"#e9d28c");label("579.0 nm",472,248,"#e9d28c");label("入口狭缝　"+(t<.35?"窄":t<.7?"中等":"宽"),65,50);label("局部视野 · 定性示意",605,300);
 }
 const step=Math.min(3,Math.floor(progress/25));let caption=lessons[lesson].steps[step];
 if(lesson===0 && rayView==="diffraction")caption=lessons[0].steps[t<.35?0:t<.65?1:2];
 if(lesson===0 && rayView==="dispersion")caption="逐一选择单色光，比较同一级的出射方向。零级始终沿法线；波长越长，正、负一级偏离法线的角度越大。";
 if(lesson===1){
   caption=lessons[1].steps[dialStep()];
   if(progress>8&&progress<33)caption="转向负一级，观察绿线移向叉丝中心。";
   if(progress>43&&progress<66)caption="逆向转过白色零级，寻找正一级绿线。负一级已记录 14° 10′、194° 10′。";
   if(manualAngle!==null)caption="手动读数 · 游标Ⅰ "+formatDegMin(manualAngle)+"　游标Ⅱ "+formatDegMin(manualAngle+180);
 }
 by("caption").textContent=caption;by("timeline").value=progress;
}
function stop(){cancelAnimationFrame(stepFrame);stepFrame=null;stepTarget=null;clearInterval(timer);timer=null;by("play").textContent=progress>=100?"重播演示":"播放演示"}
function answer(value){
 const unit=lessons[lesson],ok=value===unit.answer;
 draft.attempts[lesson].push({value:unit.choices?unit.choices[value]:String(value),ok});save();
 by("feedback").textContent=ok?"判断正确。"+unit.steps[3]:"再观察一次。"+unit.hint;
}
function select(i){resetDial();stop();lesson=i;progress=0;syncRayTools();const u=lessons[i];
 by("number").textContent="0"+(i+1)+" / 03";by("title").textContent=u.title;by("pageName").textContent=u.ref;
 by("guide").textContent=["实验目标：用汞灯、光栅和分光计测出衍射角与波长的关系。先播放「色散」演示，再切换到「衍射」，逐一比较不同波长。","本演示取角读数增加的方向为正。负一级记入表 4-1 的左Ⅰ、左Ⅱ，正一级记入右Ⅰ、右Ⅱ。Ⅰ、Ⅱ为两个游标。","教材思考：狭缝太宽与太窄时，各会出现什么现象？尝试兼顾谱线亮度与两线的可辨程度。"][i];
 by("question").textContent=u.q;by("answers").replaceChildren();by("feedback").textContent=draft.attempts[i].length?"上次作答："+draft.attempts[i].at(-1).value:"";
 for(const [j,b] of [...by("lessons").children].entries())b.classList.toggle("active",i===j);
 if(u.choices){u.choices.forEach((c,j)=>{const b=document.createElement("button");b.textContent=c;b.onclick=()=>answer(j);by("answers").append(b)})}
 else{
   const saved=String(draft.quizInputs?.[i]??"");
   const parts=saved.includes("°")?saved.split(/[°′]/).map(v=>v.trim()):["",""];
   if(saved&&!saved.includes("°")&&Number.isFinite(Number(saved))){const total=Math.round(Number(saved)*60);parts[0]=Math.floor(total/60);parts[1]=total%60}
   const fields=["度","分"].map((name,j)=>{
     const label=document.createElement("label"),input=document.createElement("input");
     label.textContent=name+(j?"（′）":"（°）");input.type="number";input.min=0;input.max=j?59:90;input.step=1;input.required=true;input.value=parts[j]??"";
     input.oninput=()=>{(draft.quizInputs??={})[i]=fields[0].value+"° "+(fields[1].value?String(Number(fields[1].value)).padStart(2,"0"):"")+"′";save()};
     label.append(input);by("answers").append(label);return input;
   });
   const b=document.createElement("button");b.textContent="检查读数";b.onclick=()=>{
     if(fields.every(field=>field.reportValidity()))answer(Number(fields[0].value)+"° "+String(Number(fields[1].value)).padStart(2,"0")+"′");
   };by("answers").append(b);
 }

 draw();
}
lessons.forEach((u,i)=>{const b=document.createElement("button");b.textContent="0"+(i+1)+"　"+u.title;b.onclick=()=>select(i);by("lessons").append(b)});
by("play").onclick=()=>{if(timer){stop();return}stop();resetDial();if(progress>=100)progress=0;by("play").textContent="暂停";timer=setInterval(()=>{progress=Math.min(100,progress+.5);draw();if(progress===100)stop()},90)};
function seek(v){resetDial();stop();progress=Math.min(100,Math.max(0,v));draw()}
function moveStep(direction){
 if(lesson!==1){seek((direction>0?Math.floor(progress/25)+1:Math.ceil(progress/25)-1)*25);return}
 const from=stepTarget??progress;
 const target=direction>0?dialStops.find(n=>n>from)??100:dialStops.filter(n=>n<from).at(-1)??0;
 if(matchMedia("(prefers-reduced-motion: reduce)").matches){seek(target);return}
 stop();resetDial();stepTarget=target;
 const start=performance.now(),initial=progress;
 function tick(now){
   const fraction=Math.min(1,(now-start)/650);
   progress=initial+(target-initial)*fraction;draw();
   if(fraction<1)stepFrame=requestAnimationFrame(tick);else stop();
 }
 stepFrame=requestAnimationFrame(tick);
}
by("next").onclick=()=>moveStep(1);by("back").onclick=()=>moveStep(-1);
by("timeline").oninput=e=>seek(+e.target.value);
select(0);



