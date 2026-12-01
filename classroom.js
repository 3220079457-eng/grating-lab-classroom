"use strict";
const by = id => document.getElementById(id);
const lessons = [
 {title:"从入射光到一级谱线",page:0,ref:"实验目的与光栅方程",steps:["汞灯经狭缝和平行光管形成平行光，垂直入射光栅。","沿入射光方向观察零级，各波长的主极大重合。","转动望远镜，在两侧寻找同一级次的蓝、绿、黄线。","正入射时 d sin φ = kλ。同一级内，长波长偏离零级更远。"],q:"在右侧一级光谱中，哪条谱线离零级最远？",choices:["蓝线 435.8 nm","绿线 546.1 nm","黄线 579.0 nm"],answer:2,hint:"固定光栅常数和级次，比较各波长对应的 sin φ。"},
 {title:"跟随分光计读双游标",page:3,ref:"表 4-1 · 左右角位置",steps:["第 1 步 · 0 级初始位置。白色中央像对准叉丝。Ⅰ 30° 00′，Ⅱ 210° 00′。","第 2 步 · 转向左侧。左一级绿线对准叉丝。Ⅰ 14° 10′，Ⅱ 194° 10′。","第 3 步 · 逆向转过零级，右一级绿线对准叉丝。Ⅰ 45° 50′，Ⅱ 225° 50′。","第 4 步 · 计算并作答。左Ⅰ 14° 10′、右Ⅰ 45° 50′；左Ⅱ 194° 10′、右Ⅱ 225° 50′。分别相减取半并求平均。"],q:"这条绿线的衍射角是多少度、多少分？",answer:"15° 50′",hint:"左右相差 31° 40′，取差值的一半。"},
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
function draw(){
 ctx.clearRect(0,0,880,330);
 for(let x=0;x<880;x+=40)line(x,0,x,330,"#1b353b",1);
 for(let y=0;y<330;y+=40)line(0,y,880,y,"#1b353b",1);
 const t=progress/100;
 if(lesson===0){
  const ox=330,oy=166;
  line(50,oy,ox,oy,"#aababc",2);line(50,oy,50+280*Math.min(1,t*4),oy,"#ffffdf",5);
  for(let y=118;y<220;y+=6)line(ox-6,y,ox+6,y,"#b1c6bd",3);
  label("平行入射光",58,211);label("光栅",305,253);line(ox,oy,760,oy,"#adc2bf",2);label("零级",770,172);
  [435.8,546.1,579].forEach((w,i)=>{const color=["#779aff","#80e5a2","#ffdc79"][i],dy=430*Math.tan(Math.asin(w/2000));for(const dir of [-1,1]){const endY=oy+dir*dy;const f=Math.min(1,Math.max(.09,(t-.22)*1.65));line(ox,oy,ox+430*f,oy+dir*dy*f,color,2);if(i===1)label(dir<0?"左一级":"右一级",770,endY+6,color,16)}});
 }else if(lesson===1){
  const phi=15+50/60;
  const angle=manualAngle??dialPosition();
  label("望远镜视野",62,54);ctx.save();ctx.beginPath();ctx.arc(165,165,83,0,Math.PI*2);ctx.fillStyle="#081b1c";ctx.fill();ctx.clip();
  for(const offset of [-phi,0,phi]){
    const x=165+(30+offset-angle)*12;line(x,80,x,250,offset?"#69ee9b":"white",5);
  }
  line(165,80,165,250,"#919f96",1);line(80,165,250,165,"#919f96",1);ctx.restore();
  const centered=Math.abs(angle-30)<.01?"0 级中央像":Math.abs(angle-(30-phi))<.01?"左一级绿线":Math.abs(angle-(30+phi))<.01?"右一级绿线":"寻找谱线";
  label(centered,68,284,"#c6edda",17);
  drawDial(ctx,angle);
 }else{
  const width=3+37*t,amplitude=.38+.62*t;for(let x=90;x<790;x++){const strength=Math.exp(-((x-420)**2)/(2*width**2))+Math.exp(-((x-470)**2)/(2*width**2));ctx.fillStyle="rgba(255,218,89,"+Math.min(1,amplitude*strength)+")";ctx.fillRect(x,75,1,135)}
  label("577.0 nm",326,248,"#e9d28c");label("579.0 nm",472,248,"#e9d28c");label("入口狭缝　"+(t<.35?"窄":t<.7?"中等":"宽"),65,50);label("局部视野 · 定性示意",605,300);
 }
 const step=Math.min(3,Math.floor(progress/25));let caption=lessons[lesson].steps[step];
 if(lesson===1){
   caption=lessons[1].steps[dialStep()];
   if(progress>8&&progress<33)caption="转向左侧，观察绿线移向叉丝中心。";
   if(progress>43&&progress<66)caption="逆向转过白色零级，寻找右侧同级绿线。左侧已记录 14° 10′、194° 10′。";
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
function select(i){resetDial();stop();lesson=i;progress=0;const u=lessons[i];
 by("number").textContent="0"+(i+1)+" / 03";by("title").textContent=u.title;by("pageName").textContent=u.ref;
 by("guide").textContent=["实验目标：用汞灯、光栅和分光计测出衍射角与波长的关系。先认清光从哪里来，又在哪里观察。","表 4-1 的左、右表示谱线位于零级的哪一侧；Ⅰ、Ⅱ是分光计上相隔约 180° 的两个游标。","教材思考：狭缝太宽与太窄时，各会出现什么现象？尝试兼顾谱线亮度与两线的可辨程度。"][i];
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



