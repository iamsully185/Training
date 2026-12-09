
'use strict';
const $ = selector => document.querySelector(selector);
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const clock = seconds => {
  const s = Math.max(0, Math.floor(seconds));
  return [Math.floor(s/3600), Math.floor(s/60)%60, s%60].slice(s>=3600?0:1).map(n=>String(n).padStart(2,'0')).join(':');
};
const date = time => new Date(time).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
const today = () => (new Date().getDay()+6)%7;
const key = 'training-v1';
const main = $('#main');
let state = {version:1, routine:defaultRoutine, history:[], active:null};
let saved, blocked=false;
const str = x=>typeof x==='string';
const numeric = x=>str(x) && (x==='' || (Number.isFinite(+x) && +x>=0));
function validDay(d,i){
  return d.name===defaultRoutine[i].name && d.kind===defaultRoutine[i].kind && str(d.title) && str(d.notes) &&
    Array.isArray(d.exercises) && d.exercises.every(e=>str(e.name)&&str(e.group)&&str(e.id)&&str(e.reps)&&
      Number.isInteger(e.sets)&&e.sets>0&&e.sets<=30&&Number.isInteger(e.rest)&&e.rest>=0&&e.rest<=3600);
}
function validSession(s){
  if(!Number.isInteger(s.index)||s.index<0||s.index>6)return false;
  return validDay(s.plan,s.index) && Number.isFinite(s.start) && Number.isFinite(s.until) &&
    numeric(s.miles) && str(s.runTime) && Array.isArray(s.rows) && s.rows.length===s.plan.exercises.length &&
    s.rows.every((row,i)=>Array.isArray(row)&&row.length===s.plan.exercises[i].sets&&row.every(r=>numeric(r.lb)&&numeric(r.reps)&&typeof r.done==='boolean'));
}
function valid(data){
  return object(data) && (data.daily===undefined || validDaily(data.daily)) && data.version===1 && Array.isArray(data.routine)&&data.routine.length===7&&data.routine.every(validDay) &&
    (data.active===null || validSession(data.active)) && Array.isArray(data.history) &&
    data.history.every(s=>validSession(s)&&Number.isFinite(s.end)&&Number.isFinite(s.seconds));
}
try {
  saved=localStorage.getItem(key);
  if(saved!==null){
    const data=JSON.parse(saved);
    if(!valid(data)) throw Error();
    state=data;
  }
} catch { blocked=true; }
let selected=state.active?.index??today(), editing=selected, metric='', notice;
function notify(message){
  clearTimeout(notice);
  $('#status').textContent=message;
  $('#status').hidden=false;
  notice=setTimeout(()=>$('#status').hidden=true,3500);
}
function store(data=state){
  try {
    if(blocked || localStorage.getItem(key)!==saved) throw Error();
    const json=JSON.stringify(data);
    localStorage.setItem(key,json);
    saved=json;
    state=data;
    $('#connection').textContent='Saved on this device';
    return true;
  } catch {
    $('#connection').textContent='Unsaved • export a backup';
    notify('Save failed. Export your data before reloading.');
    return false;
  }
}
const total = d=>d.exercises.reduce((n,e)=>n+e.sets,0);
const completed = s=>s.rows.flat().filter(r=>r.done).length;
const result = r=>`${r.lb===''?'BW':r.lb+' lb'} × ${r.reps}`;
const runResult = s=>`${s.miles} mi · ${clock(s.seconds)} · ${clock(Math.round(s.seconds/+s.miles))}/mi`;
const button=(action,label,cls='')=>`<button type="button" class="${cls}" data-action="${action}">${label}</button>`;
function week(index){
  return `<div class="week">${state.routine.map((d,i)=>`<button data-action="day-${i}" aria-label="${d.name}" aria-pressed="${i===index}" class="${i===today()?'today':''}">${d.name.slice(0,3)}</button>`).join('')}</div>`;
}
function groups(d,render){
  return d.exercises.map((e,i)=>(e.group!==d.exercises[i-1]?.group?`<h2>${escape(e.group)}</h2>`:'')+render(e,i)).join('');
}
function past(id){
  return state.history.flatMap(s=>s.plan.exercises.flatMap((e,i)=>{
    const sets=s.rows[i].filter(r=>r.done);
    return e.id===id&&sets.length?[{time:s.start,sets}]:[];
  }));
}
function exercise(e,i){
  const previous=past(e.id)[0]?.sets;
  const s=state.active;
  return `<article class="card"><div class="row split"><h3>${escape(e.name)}</h3><small>${e.sets} × ${escape(e.reps)}</small></div>
    ${previous?`<p class="muted">Last · ${escape(previous.map(result).join(' / '))}</p>`:''}
    ${!s?`<small>Rest ${clock(e.rest)}</small>`:`<div class="set-grid muted"><small>#</small><small>Weight (lb)</small><small>Reps</small><small>Done</small></div>
    ${s.rows[i].map((r,j)=>`<div class="set-grid"><span>${j+1}</span>${['lb','reps'].map(k=>`<input type="number" inputmode="${k==='lb'?'decimal':'numeric'}" min="0" step="${k==='lb'?'any':'1'}" aria-label="${escape(e.name)} set ${j+1} ${k}" data-entry="${i}-${j}-${k}" value="${escape(r[k])}" placeholder="${k==='lb'?'BW':'–'}" ${r.done?'disabled':''}>`).join('')}
    <button class="set-done" aria-label="Complete ${escape(e.name)} set ${j+1}" aria-pressed="${r.done}" data-action="done-${i}-${j}">✓</button></div>`).join('')}
    <div class="row split rest-setting"><small>Rest after set</small><div class="row">${button('minus-'+i,'−15')} ${clock(e.rest)} ${button('plus-'+i,'+15')}</div></div>`}</article>`;
}
function workout(){
  const s=state.active, d=s?.plan??state.routine[selected], lift=d.kind==='lift';
  return `${s?'':week(selected)}<div class="eyebrow">${d.name}${selected===today()?' · Today':''}</div><h1>${escape(d.title)}</h1>
  <section class="card hero">${lift?'<div class="eyebrow">Warm-up</div>':''}<p>${escape(d.notes)}</p>
  ${d.kind==='rest'?button('next','View Monday →'):`<div class="metrics">${s?'<div><small>Elapsed</small><strong id="elapsed"></strong></div>':''}
  ${lift?`<div><small>Working sets</small><strong>${s?completed(s)+' / ':''}${total(d)}</strong></div><div><small>Exercises</small><strong>${d.exercises.length}</strong></div>`:''}</div>
  ${s&&lift?`<progress max="${total(d)}" value="${completed(s)}"></progress><p><small>Leave weight blank for bodyweight. Tap ✓ to log each set.</small></p>`:''}
  ${s&&!lift?`<label class="field">Distance (mi)<input type="number" inputmode="decimal" min="0" step="any" data-run="miles" value="${escape(s.miles)}"></label>
  <label class="field">Run time (mm:ss)<input data-run="runTime" placeholder="Uses elapsed time if blank" value="${escape(s.runTime)}"></label>`:''}
  <div class="row">${s?button('finish','Finish workout','primary')+button('discard','Discard'):button('start',lift?'Start workout':'Start run','primary')+button('edit','Edit routine')}</div>`}</section>
  ${groups(d,exercise)}${s&&lift?button('finish','Finish workout','primary'):''}`;
}
function field(label,k,v,type='text',limits=''){
  return `<label class="field">${label}<input name="${k}" type="${type}" value="${escape(v)}" ${limits} required></label>`;
}
function editRow(e){
  return `<fieldset class="card editor"><div class="wide">${field('Exercise','name',e.name)}</div>${field('Category','group',e.group)}${field('Target reps','reps',e.reps)}${field('Sets','sets',e.sets,'number','min="1" max="30"')}${field('Rest (seconds)','rest',e.rest,'number','min="0" max="3600"')}${button('remove','Remove')}</fieldset>`;
}
function routine(){
  const d=state.routine[editing];
  return `<h1>Routine</h1>${week(editing)}<form id="editor"><div class="eyebrow">${d.name}</div>
    ${field('Workout name','title',d.title)}
    <label>${d.kind==='lift'?'Warm-up':'Plan'}<textarea name="notes">${escape(d.notes)}</textarea></label>
    ${state.active?'<p class="muted">Changes apply to future workouts.</p>':''}
    <div id="exercises">${d.exercises.map(editRow).join('')}</div>
    <div class="row">${d.kind==='lift'?button('add','+ Exercise'):''}<button class="primary">Save routine</button></div></form>`;
}
function history(){
  return `<h1>History</h1>${state.history.map(s=>`<details class="card"><summary>${escape(s.plan.title)} · ${date(s.start)}<br><small>${clock((s.end-s.start)/1000)} elapsed · ${s.plan.kind==='run'?escape(runResult(s)):completed(s)+' sets'}</small></summary>
  ${groups(s.plan,(e,i)=>`<p>${escape(e.name)}<br><small>${escape(s.rows[i].filter(r=>r.done).map(result).join(' / ')||'Skipped')}</small></p>`)}</details>`).join('')||'<p>Finish a workout to see your sets and times here.</p>'}`;
}
function progress(){
  const options=new Map();
  for(const s of state.history){
    if(s.plan.kind==='run')options.set('@run','Running');
    s.plan.exercises.forEach((e,i)=>{if(s.rows[i].some(r=>r.done))options.set(e.id,e.name);});
  }
  if(!options.size)return '<h1>Progress</h1><p>Finish a workout to start tracking your lifts and runs.</p>';
  if(!options.has(metric))metric=options.keys().next().value;
  const run=metric==='@run';
  const list=run?state.history.filter(s=>s.plan.kind==='run').map(s=>({time:s.start,value:+s.miles,detail:runResult(s)})):
    past(metric).map(({time,sets})=>({time,detail:sets.map(result).join(' / '),value:Math.max(...sets.map(r=>+r.lb))}));
  const best=Math.max(...list.map(x=>x.value));
  return `<h1>Progress</h1><select aria-label="Exercise" id="metric">${[...options].map(([id,name])=>`<option value="${escape(id)}" ${metric===id?'selected':''}>${escape(name)}</option>`).join('')}</select>
  <section class="card hero"><div class="eyebrow">${run?'Longest run':'Heaviest set'}</div><h2>${best} ${run?'mi':'lb'}</h2>
  ${run?'':`<p>Most reps at this weight · ${Math.max(...past(metric).flatMap(x=>x.sets.filter(r=>+r.lb===best).map(r=>+r.reps)))}</p>`}</section>
  ${list.map(x=>`<div class="card"><small>${date(x.time)}</small><p>${escape(x.detail)}</p>${best?`<progress aria-label="${run?'Miles':'Top weight'}" max="${best}" value="${x.value}"></progress>`:''}</div>`).join('')}`;
}
function settings(){
  return `<h1>Backup</h1><div class="card"><h3>${state.history.length} saved workouts</h3><p>Training saves your routine, history, current session and daily logs in this browser. Export before clearing site data or switching devices.</p>${button('export','Download backup','primary')}</div>
  <div class="card"><h3>Restore</h3><p>Choose a Training backup to replace this browser’s data.</p><input aria-label="Restore backup" type="file" accept=".json,application/json" id="import"></div><p id="offline" class="muted">Offline access requires HTTPS or localhost.</p>`;
}
function view(){return ['training','routine','history','progress','settings'].includes(location.hash.slice(1))?location.hash.slice(1):'workout';}
function render(){
  const page=view();
  main.innerHTML=({workout,training,routine,progress,history,settings})[page]();
  if(page==='training')drawWeights();
  document.querySelectorAll('nav a').forEach(a=>a.dataset.view===page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  if($('#offline')&&navigator.serviceWorker?.controller)$('#offline').textContent='Offline access is ready on this device.';
  const bar=$('#rest');
  bar.hidden=!state.active?.until;
  if(!bar.hidden)bar.innerHTML=`<output id="remaining"></output>${button('less','−15 s')}${button('more','+15 s')}${button('skip','Skip')}`;
  tick();
}
function tick(){
  const s=state.active;
  if(!s)return;
  if($('#elapsed'))$('#elapsed').textContent=clock((Date.now()-s.start)/1000);
  if(!s.until)return;
  const left=Math.ceil((s.until-Date.now())/1000);
  if(left>0){$('#remaining').textContent='Rest '+clock(left);return;}
  s.until=0;
  $('#rest').hidden=true;
  store();
  notify('Rest complete');
  navigator.vibrate?.(180);
}
function finish(s){
  let seconds=Math.floor((Date.now()-s.start)/1000);
  if(s.plan.kind==='run'){
    if(!numeric(s.miles)||+s.miles<=0)return notify('Enter your distance in miles.');
    if(s.runTime){
      if(!/^\d{1,4}:[0-5]\d$/.test(s.runTime))return notify('Use minutes and seconds, like 12:30.');
      const [m,sec]=s.runTime.split(':').map(Number);
      seconds=m*60+sec;
    }
    if(!seconds)return notify('Enter a run time greater than zero.');
  } else {
    if(!completed(s))return notify('Tap ✓ to complete at least one set.');
    if(completed(s)<total(s.plan)&&!confirm(`Save ${completed(s)} completed sets and skip the rest?`))return;
  }
  const session={...s,end:Date.now(),seconds,until:0};
  if(store({...state,history:[session,...state.history],active:null})){
    location.hash='history';
    notify('Workout saved');
  }
}
main.oninput=({target:t})=>{
  if(t.dataset.dailyNumber)return dailyInput(t);
  if(t.type==='number' && !numeric(t.value)){
    t.value='';
    notify('Use a nonnegative number.');
  }
  if(t.dataset.entry){
    const [i,j,k]=t.dataset.entry.split('-');
    state.active.rows[i][j][k]=t.value;
    store();
  }
  if(t.dataset.run){state.active[t.dataset.run]=t.value;store();}
};
main.onsubmit=event=>{
  event.preventDefault();
  const form=event.target;
  if(form.hasAttribute('data-goal-add'))return addGoal(form);
  const d={...state.routine[editing],title:form.elements.title.value.trim(),notes:form.elements.notes.value.trim()};
  d.exercises=[...form.querySelectorAll('fieldset')].map(row=>{
    const get=k=>row.elements[k].value.trim();
    const name=get('name');
    return {name,id:name.toLowerCase().replace(/\s+/g,' '),group:get('group'),sets:+get('sets'),reps:get('reps'),rest:+get('rest')};
  });
  for(const e of d.exercises){
    const known=[...defaultRoutine,...state.routine,...state.history.map(s=>s.plan)].flatMap(d=>d.exercises).find(x=>x.name.toLowerCase()===e.name.toLowerCase());
    if(known)e.id=known.id;
    else e.id='custom-'+e.id;
  }
  if(!d.title||d.exercises.some(e=>!e.group||!e.name||!e.reps)||(d.kind==='lift'&&!d.exercises.length))return notify('Fill in the routine and include an exercise.');
  state.routine[editing]=d;
  if(store()){
    if(!state.active)selected=editing;
    location.hash='workout';
    notify('Routine saved');
  }
};
main.onchange=async({target:t})=>{
  if(t.closest('#daily-log'))return dailyChange(t);
  if(t.id==='metric'){metric=t.value;render();}
  if(t.id!=='import'||!t.files.length)return;
  try{
    const data=JSON.parse(await t.files[0].text());
    if(!valid(data))throw Error();
    if(confirm(`Replace this device’s routine, active session and history with this backup (${data.history.length} workouts)?${data.daily ? ' Daily logs and targets will also be replaced.' : ''}`)&&store(data.daily || !state.daily ? data : {...data,daily:state.daily})){
      selected=data.active?.index??today();
      render();
      notify('Backup restored');
    }
  }catch{notify('Could not read a valid Training backup.');}
  t.value='';
};
document.addEventListener('click',event=>{
  if(event.target.closest('#daily-today')){
    viewedDay='';
    return render();
  }
  const deleteGoal=event.target.closest('[data-goal-delete]');
  if(deleteGoal){
    const [day,index]=goalLocation(deleteGoal);
    if(saveDaily(log=>{log.goals.splice(index,1);},day)){
      render();
      $(`[data-goals-day="${day}"] [name="goal"]`)?.focus();
    }
    return;
  }
  const t=event.target.closest('[data-action]');
  if(!t)return;
  const [action,a,b]=t.dataset.action.split('-');
  const s=state.active;
  if(action==='day'){
    if(view()==='routine')editing=+a;
    else selected=+a;
  }
  if(action==='next')selected=0;
  if(action==='edit'){editing=selected;location.hash='routine';return;}
  if(action==='remove'){t.closest('fieldset').remove();return;}
  if(action==='add'){
    $('#exercises').insertAdjacentHTML('beforeend',editRow({name:'',group:'',reps:'8–12',sets:2,rest:90}));
    $('#exercises').lastElementChild.querySelector('input').focus();
    return;
  }
  if(action==='export'){
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));
    link.download=`Training-backup-${Date.now()}.json`;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
    return;
  }
  if(action==='start'&&!s){
    const plan=structuredClone(state.routine[selected]);
    state.active={plan,index:selected,start:Date.now(),until:0,miles:'',runTime:'',
      rows:plan.exercises.map(e=>Array.from({length:e.sets},()=>({lb:'',reps:'',done:false})))};
  }
  if(action==='finish')return finish(s);
  if(action==='discard'){
    if(!confirm('Discard this session and its entries?'))return;
    state.active=null;
  }
  if(action==='done'){
    const r=s.rows[a][b];
    if(!r.done&&(!Number.isInteger(+r.reps)||+r.reps<=0||!numeric(r.lb)))return notify('Enter whole reps and a nonnegative weight.');
    r.done=!r.done;
    const rest=s.plan.exercises[a].rest;
    if(r.done){
      s.last=`${a}-${b}`;
      s.until=rest?Date.now()+rest*1000:0;
    }else if(s.last===`${a}-${b}`)s.until=0;
  }
  if(action==='minus'||action==='plus'){
    const e=s.plan.exercises[a];
    e.rest=Math.min(3600,Math.max(0,e.rest+(action==='plus'?15:-15)));
  }
  if(action==='less'||action==='more')s.until+=action==='more'?15000:-15000;
  if(action==='skip')s.until=0;
  if(action!=='day'&&action!=='next')store();
  render();
});
window.onhashchange=()=>{render();window.scrollTo(0,0);};
window.addEventListener('storage',event=>{if(event.key===key||event.key===null)location.reload();});
if(blocked)$('#connection').textContent='Storage unavailable • export before leaving';
render();
setInterval(tick,300);
setInterval(refreshDailyDate,1000);
document.addEventListener('visibilitychange',refreshDailyDate);
window.addEventListener('focus',refreshDailyDate);
window.addEventListener('resize',drawWeights);
if('serviceWorker' in navigator && location.protocol!=='file:'){
  navigator.serviceWorker.register('./sw.js').catch(()=>notify('Offline setup failed. Reopen online to retry.'));
}

