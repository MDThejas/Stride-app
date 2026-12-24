import { sb } from './supabase.js';

const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const SHORT = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
let userId = null, routines = [], exercises = [], logs = [];
let selectedDay = new Date().getDay(), chartWeek = null, chartExercise = null, chartMuscle = null;
let progressExerciseId = '', currentView = 'today';

const today = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const esc = (v='') => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const byDay = day => routines.find(r => r.day_of_week === day);
const exercisesFor = id => exercises.filter(e => e.routine_id === id && e.active !== false).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
const logsFor = (date, exerciseId) => logs.find(l => l.workout_date === date && l.exercise_id === exerciseId);
const toast = (msg, icon='✓') => window.showToast?.(msg, icon);

export async function initGym(id) {
  userId = id;
  window.__openGym = openGymTracker;
  window.__gymTab = setView;
  window.__gymDay = day => { selectedDay = Number(day); renderRoutineEditor(); };
  window.__gymAddExercise = addExercise;
  window.__gymDeleteExercise = deleteExercise;
  window.__gymSaveRoutineName = saveRoutineName;
  window.__gymToggleExercise = toggleExercise;
  window.__gymProgressExercise = id => { progressExerciseId = id; renderProgress(); };
}

async function loadGymData() {
  const [r,e,l] = await Promise.all([
    sb.from('gym_routines').select('*').eq('user_id',userId).order('day_of_week'),
    sb.from('gym_exercises').select('*').eq('user_id',userId).eq('active',true).order('sort_order'),
    sb.from('gym_workout_logs').select('*').eq('user_id',userId).order('workout_date')
  ]);
  if (r.error) throw new Error(r.error.message);
  if (e.error) throw new Error(e.error.message);
  if (l.error) throw new Error(l.error.message);
  routines = r.data || []; exercises = e.data || []; logs = l.data || [];
}

export async function openGymTracker() {
  try {
    await loadGymData();
    setView('today');
    document.querySelectorAll('.section').forEach(s=>s.classList.add('hidden'));
    document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
    document.getElementById('sec-gym')?.classList.remove('hidden');
    renderGym();
  } catch(e) { toast(e.message,'❌'); }
}

export function closeGymTracker() {
  document.getElementById('sec-gym')?.classList.add('hidden');
  window.showSection?.('manage');
}

function setView(view) {
  currentView = view;
  document.querySelectorAll('.gym-tab').forEach(b=>b.classList.toggle('active',b.dataset.gymTab===view));
  document.querySelectorAll('.gym-view').forEach(v=>v.classList.toggle('hidden',v.id!==`gym-view-${view}`));
  if (view==='progress') renderProgress();
  else if (view==='routine') renderRoutineEditor();
  else renderGym();
}

function renderGym() {
  const todayDay = new Date().getDay();
  const routine = byDay(todayDay);
  const list = document.getElementById('gym-today-list');
  if (!list) return;
  document.getElementById('gym-today-title').textContent = `${DAYS[todayDay]} · ${routine?.name || 'Rest day'}`;
  document.getElementById('gym-today-date').textContent = "Today's workout";
  const dayExercises = routine ? exercisesFor(routine.id) : [];
  const doneCount = dayExercises.filter(e=>logsFor(today(),e.id)?.completed).length;
  const progress = dayExercises.length ? Math.round(doneCount/dayExercises.length*100) : 0;
  document.getElementById('gym-today-count').textContent = `${doneCount} / ${dayExercises.length} exercises completed`;
  document.getElementById('gym-today-fill').style.width = progress+'%';
  document.getElementById('gym-today-pct').textContent = progress+'%';
  if (!dayExercises.length) {
    list.innerHTML = `<div class="empty-state"><div class="empty-icon">💪</div><p>No exercises planned for ${DAYS[selectedDay]}.</p><button class="btn btn-primary btn-sm" onclick="window.__gymTab('routine')">Set up this day's routine</button></div>`;
    return;
  }
  list.innerHTML = dayExercises.map(e=>{
    const log=logsFor(today(),e.id), done=!!log?.completed;
    const weight=log?.best_weight_kg ?? e.target_weight_kg ?? 0;
    const reps=log?.sets?.[0]?.reps ?? e.target_reps;
    return `<div class="gym-exercise-row ${done?'done':''}">
      <button class="gym-check ${done?'checked':''}" aria-label="Toggle ${esc(e.name)}" onclick="window.__gymToggleExercise('${e.id}',${done})">${done?'✓':''}</button>
      <div class="gym-exercise-main">
        <div class="gym-exercise-name">${esc(e.name)}</div>
        <div class="gym-exercise-meta">${esc(e.muscle_group||'Other')} · ${e.target_sets} sets × ${e.target_reps} reps · Target ${Number(e.target_weight_kg||0)} kg</div>
        <div class="gym-log-inputs">
          <label>Weight (kg)<input type="number" min="0" step="0.5" id="gym-weight-${e.id}" value="${weight}"></label>
          <label>Reps / set<input type="number" min="1" step="1" id="gym-reps-${e.id}" value="${reps}"></label>
        </div>
      </div>
      <span class="gym-exercise-status">${done?'Done':'Planned'}</span>
    </div>`;
  }).join('');
}

async function toggleExercise(id, currentlyDone) {
  const exercise=exercises.find(e=>e.id===id);
  if (!exercise) return;
  const date=today();
  try {
    if (currentlyDone) {
      const {error}=await sb.from('gym_workout_logs').update({completed:false}).eq('user_id',userId).eq('exercise_id',id).eq('workout_date',date);
      if(error) throw error;
    } else {
      const weight=Number(document.getElementById(`gym-weight-${id}`)?.value ?? exercise.target_weight_kg ?? 0);
      const reps=Number(document.getElementById(`gym-reps-${id}`)?.value ?? exercise.target_reps ?? 1);
      if (!Number.isFinite(weight)||weight<0||!Number.isInteger(reps)||reps<1) throw new Error('Enter a valid weight and reps');
      const sets=Array.from({length:exercise.target_sets},(_,i)=>({set:i+1,reps,weight_kg:weight}));
      const volume=sets.reduce((sum,s)=>sum+s.reps*s.weight_kg,0);
      const payload={user_id:userId,routine_id:exercise.routine_id,exercise_id:id,exercise_name:exercise.name,muscle_group:exercise.muscle_group||'Other',workout_date:date,completed:true,sets,volume_kg:volume,best_weight_kg:weight};
      const {error}=await sb.from('gym_workout_logs').upsert(payload,{onConflict:'user_id,exercise_id,workout_date'});
      if(error) throw error;
    }
    await loadGymData(); renderGym(); toast(currentlyDone?'Exercise unchecked':'Exercise completed 💪',currentlyDone?'↩️':'✅');
  } catch(e) { toast(e.message,'❌'); }
}

async function saveRoutineName() {
  const name=document.getElementById('gym-routine-name')?.value.trim() || `${DAYS[selectedDay]} Workout`;
  try {
    const {data,error}=await sb.from('gym_routines').upsert({user_id:userId,day_of_week:selectedDay,name},{onConflict:'user_id,day_of_week'}).select().single();
    if(error) throw error;
    routines=routines.filter(r=>r.day_of_week!==selectedDay).concat(data);
    toast('Routine saved');
    renderRoutineEditor();
  } catch(e){toast(e.message,'❌');}
}

async function addExercise() {
  const routine=byDay(selectedDay);
  const name=document.getElementById('gym-ex-name')?.value.trim();
  const muscle=document.getElementById('gym-ex-muscle')?.value || 'Other';
  const sets=Number(document.getElementById('gym-ex-sets')?.value || 3);
  const reps=Number(document.getElementById('gym-ex-reps')?.value || 10);
  const weight=Number(document.getElementById('gym-ex-weight')?.value || 0);
  if(!name){toast('Enter an exercise name','⚠️');return;}
  if(!Number.isInteger(sets)||sets<1||!Number.isInteger(reps)||reps<1||weight<0){toast('Enter valid sets, reps and weight','⚠️');return;}
  try {
    let routineId=routine?.id;
    if(!routineId){
      const {data,error}=await sb.from('gym_routines').upsert({user_id:userId,day_of_week:selectedDay,name:`${DAYS[selectedDay]} Workout`},{onConflict:'user_id,day_of_week'}).select().single();
      if(error) throw error; routineId=data.id; routines.push(data);
    }
    const existing=exercises.filter(e=>e.routine_id===routineId);
    const {data,error}=await sb.from('gym_exercises').insert({user_id:userId,routine_id:routineId,name,muscle_group:muscle,target_sets:sets,target_reps:reps,target_weight_kg:weight,sort_order:existing.length}).select().single();
    if(error) throw error;
    exercises.push(data);
    ['gym-ex-name','gym-ex-sets','gym-ex-reps','gym-ex-weight'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
    toast('Exercise added');
    renderRoutineEditor();
  } catch(e){toast(e.message,'❌');}
}

async function deleteExercise(id) {
  if(!confirm('Remove this exercise from the routine?')) return;
  try {
    const {error}=await sb.from('gym_exercises').update({active:false}).eq('id',id).eq('user_id',userId);
    if(error) throw error;
    exercises=exercises.filter(e=>e.id!==id);
    toast('Exercise removed','🗑️'); renderRoutineEditor();
  } catch(e){toast(e.message,'❌');}
}

function renderRoutineEditor() {
  const tabs=document.getElementById('gym-routine-days');
  if(!tabs)return;
  tabs.innerHTML=SHORT.map((d,i)=>`<button class="gym-day-tab ${selectedDay===i?'active':''}" onclick="window.__gymDay(${i})">${d}</button>`).join('');
  const routine=byDay(selectedDay), list=exercisesFor(routine?.id);
  document.getElementById('gym-routine-name').value=routine?.name||`${DAYS[selectedDay]} Workout`;
  document.getElementById('gym-routine-list').innerHTML=list.length?list.map(e=>`
    <div class="gym-routine-exercise">
      <div><strong>${esc(e.name)}</strong><div class="gym-exercise-meta">${esc(e.muscle_group)} · ${e.target_sets} sets × ${e.target_reps} reps · ${Number(e.target_weight_kg||0)} kg</div></div>
      <button class="action-btn del" onclick="window.__gymDeleteExercise('${e.id}')">Remove</button>
    </div>`).join(''):`<div class="empty-state" style="padding:18px"><p>No exercises added for this day yet.</p></div>`;
}

function renderProgress() {
  const complete=logs.filter(l=>l.completed);
  const month=today().slice(0,7);
  const monthLogs=complete.filter(l=>l.workout_date.startsWith(month));
  const days=new Set(monthLogs.map(l=>l.workout_date));
  const volume=monthLogs.reduce((s,l)=>s+Number(l.volume_kg||0),0);
  const prMap={};
  complete.forEach(l=>{const key=l.exercise_id||l.exercise_name;prMap[key]=Math.max(prMap[key]||0,Number(l.best_weight_kg||0));});
  const prCount=Object.keys(prMap).filter(k=>prMap[k]>0).length;
  document.getElementById('gym-progress-kpis').innerHTML=`
    <div class="kpi-card"><div class="kpi-icon">📅</div><div class="kpi-val">${days.size}</div><div class="kpi-label">Gym days this month</div></div>
    <div class="kpi-card"><div class="kpi-icon">🏋️</div><div class="kpi-val">${monthLogs.length}</div><div class="kpi-label">Exercises completed</div></div>
    <div class="kpi-card"><div class="kpi-icon">⚖️</div><div class="kpi-val">${Math.round(volume).toLocaleString('en-IN')}</div><div class="kpi-label">Volume (kg)</div></div>
    <div class="kpi-card"><div class="kpi-icon">🏆</div><div class="kpi-val">${prCount}</div><div class="kpi-label">Exercises with logged records</div></div>`;
  renderGymCharts(complete);
}

function renderGymCharts(complete) {
  const weekCanvas=document.getElementById('gym-week-chart');
  if(weekCanvas){
    const labels=[],values=[];
    for(let i=7;i>=0;i--){
      const d=new Date();d.setDate(d.getDate()-i*7);
      const start=new Date(d);start.setDate(d.getDate()-d.getDay());
      const end=new Date(start);end.setDate(start.getDate()+6);
      const a=start.toLocaleDateString('en-CA'),b=end.toLocaleDateString('en-CA');
      labels.push(`W${8-i}`);
      values.push(new Set(complete.filter(l=>l.workout_date>=a&&l.workout_date<=b).map(l=>l.workout_date)).size);
    }
    if(chartWeek)chartWeek.destroy();
    chartWeek=new Chart(weekCanvas,{type:'bar',data:{labels,datasets:[{label:'Gym days',data:values,backgroundColor:'rgba(124,106,247,.75)',borderRadius:6}]},options:chartOptions('Gym days')});
  }
  const select=document.getElementById('gym-progress-exercise');
  const available=[...new Map(complete.map(l=>[l.exercise_id||l.exercise_name,{id:l.exercise_id||l.exercise_name,name:l.exercise_name}])).values()];
  if(select){
    if(!progressExerciseId||!available.some(x=>x.id===progressExerciseId))progressExerciseId=available[0]?.id||'';
    select.innerHTML=available.map(x=>`<option value="${esc(x.id)}" ${x.id===progressExerciseId?'selected':''}>${esc(x.name)}</option>`).join('')||'<option value="">No exercise history yet</option>';
    select.onchange=()=>{progressExerciseId=select.value;renderProgress();};
  }
  const exerciseCanvas=document.getElementById('gym-exercise-chart');
  if(exerciseCanvas){
    const series=complete.filter(l=>(l.exercise_id||l.exercise_name)===progressExerciseId).sort((a,b)=>a.workout_date.localeCompare(b.workout_date));
    if(chartExercise)chartExercise.destroy();
    chartExercise=new Chart(exerciseCanvas,{type:'line',data:{labels:series.map(l=>l.workout_date),datasets:[{label:'Best weight (kg)',data:series.map(l=>Number(l.best_weight_kg||0)),borderColor:'rgba(167,139,250,.95)',backgroundColor:'rgba(167,139,250,.1)',fill:true,tension:.3}]},options:chartOptions('Weight (kg)')});
  }
  const muscleCanvas=document.getElementById('gym-muscle-chart');
  if(muscleCanvas){
    const groups={};complete.forEach(l=>{const k=l.muscle_group||'Other';groups[k]=(groups[k]||0)+Number(l.volume_kg||0);});
    if(chartMuscle)chartMuscle.destroy();
    chartMuscle=new Chart(muscleCanvas,{type:'doughnut',data:{labels:Object.keys(groups),datasets:[{data:Object.values(groups),backgroundColor:['#8b7cf6','#22c55e','#f59e0b','#06b6d4','#ec4899','#f97316','#64748b'],borderWidth:0}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:true,position:'bottom',labels:{color:'#8892b0'}}}}});
  }
  const history=document.getElementById('gym-exercise-history');
  if(history){
    const rows=complete.filter(l=>(l.exercise_id||l.exercise_name)===progressExerciseId).sort((a,b)=>b.workout_date.localeCompare(a.workout_date));
    history.innerHTML=rows.length?rows.map(l=>`<div class="gym-pr-row"><span>${esc(l.workout_date)}</span><span>${l.sets?.length||0} sets · ${Number(l.best_weight_kg||0)} kg · ${Number(l.volume_kg||0).toLocaleString('en-IN')} kg volume</span></div>`).join(''):'<div class="empty-state"><p>No history for this exercise yet.</p></div>';
  }
  const prs=document.getElementById('gym-pr-list');
  if(prs){
    const best={};complete.forEach(l=>{const k=l.exercise_id||l.exercise_name;if(!best[k]||Number(l.best_weight_kg)>Number(best[k].best_weight_kg))best[k]=l;});
    const rows=Object.values(best).filter(l=>Number(l.best_weight_kg)>0).sort((a,b)=>Number(b.best_weight_kg)-Number(a.best_weight_kg));
    prs.innerHTML=rows.length?rows.map(l=>`<div class="gym-pr-row"><strong>${esc(l.exercise_name)}</strong><span>${Number(l.best_weight_kg)} kg</span></div>`).join(''):'<div class="empty-state"><p>Complete exercises with weights to build your records.</p></div>';
  }
}

function chartOptions(label){
  return {responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{backgroundColor:'#1d2240',titleColor:'#eef0f8',bodyColor:'#8892b0',cornerRadius:8,padding:10}},scales:{x:{grid:{display:false},ticks:{color:'#7d789c'}},y:{beginAtZero:true,title:{display:true,text:label,color:'#7d789c'},grid:{color:'rgba(255,255,255,.05)'},ticks:{color:'#7d789c'}}}};
}
