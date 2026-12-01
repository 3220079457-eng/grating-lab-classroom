const measurementSnapshot=(()=>{
const el=id=>document.getElementById(id);
let data;
const mode=()=>el('mode').value;
function persist(){
 if(draft.measurements){draft.measurements[mode()]=data;save();return}
 try{localStorage.setItem(measurementKey(mode()),JSON.stringify(data));showSaveStatus(true)}
 catch{showSaveStatus(false)}
}
function calculationIssue(){
  const point=measuredLine(data,Number(el('pick').value));
  if(!point)return '待核对谱线需要四个有效且左右不重合的读数。';
  const phi=parseAngle(data.phi);
  if(!Number.isFinite(phi)||!(Number(data.spacing)>0))return '请填写有效的 φ（度 分）和 d（nm）。';
  if(Math.abs(phi-point.phi)>0.02||Math.abs(+data.spacing-point.d)>Math.max(2,point.d*.002)){
    return '所选谱线的 φ 或 d 未吻合。请复查待核对行、度与弧度，以及跨零角差是否取半。';
  }
  return '';
}
function load(){
  const demo=el('mode').value==='demo';
  const raw=rows.map(([k,,w])=>{
    const a=Math.asin(k*w/2000)*180/Math.PI;
    return demo?[10-a,190-a,10+a,190+a].map(n=>formatDegMin((n+360)%360)):['','','',''];
  });
  data=measurementForDisplay(storedMeasurement(mode())||{raw});
  const body=el('record').querySelector('tbody');body.replaceChildren();
  for(const id of ['instrument','grating','major','labDate','width','procedurePlan','work','note'])el(id).value=data[id]??'';
  rows.forEach(([k,name,w],i)=>{
    const row=body.insertRow();row.insertCell().textContent=k;row.insertCell().textContent=w?name+' '+w:name;
    data.raw[i].forEach((v,j)=>{if(!k && j>=2){row.insertCell().textContent='—';return}const field=document.createElement('input');field.value=v;
      field.setAttribute('aria-label',k+'级'+name+['左 I','左 II','右 I','右 II'][j]);field.oninput=()=>{data.raw[i][j]=field.value;persist();render()};field.onblur=()=>{const angle=parseAngle(field.value);if(Number.isFinite(angle)){field.value=formatDegMin(angle);data.raw[i][j]=field.value;persist();render()}};row.insertCell().append(field)});
    for(let j=0;j<4;j++)row.insertCell().className='computed';
  });
  el('phi').value=displayAngle(data.phi);el('spacing').value=data.spacing||'';el('pick').value=data.pick||'1';render();
}
function render(){
  el('mathFeedback').textContent='';
  const points=[];
  document.querySelectorAll('#record .computed').forEach(cell=>cell.textContent='');
  rows.forEach((row,i)=>{const p=measuredLine(data,i);if(!p)return;
    points.push(p);const cells=el('record').querySelector('tbody').rows[i].cells;cells[6].textContent=formatDegMin(p.phiI);cells[7].textContent=formatDegMin(p.phiII);cells[8].textContent=formatDegMin(p.phi);cells[9].textContent=p.d.toFixed(1)});
  drawDispersion(el('plot'),points);
  const summaries=gratingSummary(data);
  el('stats').replaceChildren(...summaries.map(text=>{const p=document.createElement('p');p.textContent=text;return p}));
}
rows.slice(1).forEach(([k,n],i)=>el('pick').add(new Option(k+' 级 '+n,i+1)));
el('check').onclick=()=>{
  el('mathFeedback').textContent=calculationIssue()||'本行计算吻合。';
};
for(const id of ['instrument','grating','major','labDate','width','procedurePlan','work','note'])el(id).oninput=()=>{data[id]=el(id).value;persist();if(id==='width'&&el('plot').querySelector('svg'))render()};
for(const id of ['phi','spacing','pick'])el(id).oninput=()=>{data[id]=el(id).value;persist();render()};
el('mode').value=draft.measurementMode||'real';
el('mode').onchange=()=>{draft.measurementMode=el('mode').value;save();load()};
load();
return source=>source===mode()?data:storedMeasurement(source);
})();
