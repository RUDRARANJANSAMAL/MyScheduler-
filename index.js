

/* -------- STORAGE KEYS -------- */
const TASK_KEY="ms_tasks_final_v3";
const CAT_KEY="ms_categories_final_v3";
const NOTIFIED_KEY="ms_notified_final_v3";

function readTasks(){try{return JSON.parse(localStorage.getItem(TASK_KEY)||"{}");}catch(e){return{}}}
function writeTasks(v){localStorage.setItem(TASK_KEY,JSON.stringify(v));}
function readCategories(){try{return JSON.parse(localStorage.getItem(CAT_KEY)||"[]");}catch(e){return[]}}
function writeCategories(v){localStorage.setItem(CAT_KEY,JSON.stringify(v));}
function readNotified(){try{return JSON.parse(localStorage.getItem(NOTIFIED_KEY)||"[]");}catch(e){return[]}}
function writeNotified(v){localStorage.setItem(NOTIFIED_KEY,JSON.stringify(v));}

function uid(){return"t_"+Math.random().toString(36).slice(2,10);}
function todayISO(){return new Date().toISOString().slice(0,10);}
function dateStart(d){return new Date(d+"T00:00:00");}

/* -------- DOM -------- */
const datePicker=document.getElementById("datePicker");
const taskList=document.getElementById("taskList");
const emptyPlaceholder=document.getElementById("emptyPlaceholder");
const labelDate=document.getElementById("labelDate");
const countInfo=document.getElementById("countInfo");

const modal=document.getElementById("modal");
const modalTitle=document.getElementById("modalTitle");
const taskTitle=document.getElementById("taskTitle");
const taskTime=document.getElementById("taskTime"); // text input "hh:mm"
const ampm=document.getElementById("ampm");
const taskDesc=document.getElementById("taskDesc");
const taskCategory=document.getElementById("taskCategory");
const addCategoryBtn=document.getElementById("addCategoryBtn");
const newCatRow=document.getElementById("newCatRow");
const newCategoryName=document.getElementById("newCategoryName");
const newCategoryColor=document.getElementById("newCategoryColor");
const saveCategoryBtn=document.getElementById("saveCategoryBtn");
const cancelCategoryBtn=document.getElementById("cancelCategoryBtn");
const saveBtn=document.getElementById("saveBtn");
const cancelBtn=document.getElementById("cancelBtn");

const confirmBg=document.getElementById("confirm");
const confirmTitle=document.getElementById("confirmTitle");
const confirmText=document.getElementById("confirmText");
const confirmOk=document.getElementById("confirmOk");
const confirmCancel=document.getElementById("confirmCancel");

const historyPanel=document.getElementById("historyPanel");
const historyList=document.getElementById("historyList");
const closeHistory=document.getElementById("closeHistory");
const noHistory=document.getElementById("noHistory");

const openHistoryItem=document.getElementById("openHistoryItem");
const resetDayItem=document.getElementById("resetDayItem");

const toast=document.getElementById("toast");
const floatingAdd=document.getElementById("floatingAdd");
const backHome=document.getElementById("backHome");
const menuBox=document.getElementById("menuBox");
const dotBtn=document.getElementById("dotBtn");

/* -------- categories default -------- */
const DEFAULT_CATEGORIES=[
  {id:"work",name:"Work",color:"#4f9ef7"},
  {id:"personal",name:"Personal",color:"#7bd389"},
  {id:"study",name:"Study",color:"#e9b23c"},
  {id:"health",name:"Health",color:"#f97b7b"}
];

if(readCategories().length===0) writeCategories(DEFAULT_CATEGORIES);
populateCategorySelect();

function populateCategorySelect(){
  const cats=readCategories();
  taskCategory.innerHTML="";
  const o=document.createElement("option");
  o.value=""; o.textContent="No category";
  taskCategory.appendChild(o);
  cats.forEach(c=>{
    const el=document.createElement("option");
    el.value=c.id; el.textContent=c.name;
    taskCategory.appendChild(el);
  });
}

/* -------- state -------- */
let inHistoryView=false;
let historySelectedDate=null;
let editContext=null;
let saveLocked=false; // prevents double-click duplicate adds

/* -------- modal open/close -------- */
function openModal(mode,date,id){
  const sel=datePicker.value;
  if(mode==="add" && dateStart(sel) < dateStart(todayISO())){
    return showToast("⚠ Cannot add tasks to past dates");
  }

  editContext=null;
  modalTitle.textContent = (mode==="edit" ? "Edit Task" : "Add Task");
  taskTitle.value=""; taskDesc.value=""; taskTime.value=""; ampm.value="AM"; taskCategory.value="";

  // if editing, populate fields
  if(mode==="edit"){
    const all = readTasks();
    const t = (all[date]||[]).find(x=>x.id===id);
    if(!t) return showToast("Task not found");
    editContext={date,id};
    taskTitle.value = t.title;
    taskDesc.value = t.desc||"";
    if(t.time) {
      // t.time stored in "HH:MM" 24-hour — convert to 12h display
      const parts = t.time.split(":").map(Number);
      const hh = parts[0], mm = parts[1];
      const display = to12(t.time); // e.g. "9:05 AM"
      // split display to hh:mm and AM/PM
      const m = display.match(/^(\d{1,2}:\d{2})\s*(AM|PM)$/);
      if(m){
        taskTime.value = m[1];
        ampm.value = m[2];
      } else {
        // fallback
        taskTime.value = String(parts[0]).padStart(2,"0")+":"+String(parts[1]).padStart(2,"0");
        ampm.value = (hh>=12) ? "PM" : "AM";
      }
    }
    taskCategory.value = t.category || "";
  }

  modal.classList.add("show");
}
function closeModal(){
  modal.classList.remove("show");
  editContext=null;
  saveLocked=false;
}
cancelBtn.onclick = closeModal;
modal.onclick = e => { if(e.target===modal) closeModal(); };

/* -------- time parsing/validation (12-hour) --------
   We require user to enter hh:mm where hh is 1-12, mm 00-59.
   Regex: ^(0?[1-9]|1[0-2]):([0-5][0-9])$
*/
function parse12HourInput(raw){
  if(!raw) return null;
  raw = String(raw).trim();
  // allow forms like "9:5" -> normalize to 09:05
  const m = raw.match(/^0*([0-9]{1,2}):([0-9]{1,2})$/);
  if(!m) return null;
  let hh = Number(m[1]);
  let mm = Number(m[2]);
  if(hh < 1 || hh > 12) return null;
  if(mm < 0 || mm > 59) return null;
  const hhS = String(hh).padStart(2,"0");
  const mmS = String(mm).padStart(2,"0");
  return hhS + ":" + mmS; // returns "hh:mm" but hour in 12h format (01-12)
}
function to24From12(hhmm, ampm){
  // hhmm = "hh:mm" where hh 01-12
  let [h,m] = hhmm.split(":").map(Number);
  if(ampm === "AM"){
    if(h === 12) h = 0;
  } else { // PM
    if(h !== 12) h += 12;
  }
  return String(h).padStart(2,"0") + ":" + String(m).padStart(2,"0"); // "HH:MM" 24-hour
}
function to12(t24){
  const [H, M] = t24.split(":").map(Number);
  const pm = H >= 12 ? "PM" : "AM";
  let h = H % 12 || 12;
  return String(h) + ":" + String(M).padStart(2,"0") + " " + pm;
}

/* -------- save (with validation and duplicate prevention) -------- */
saveBtn.addEventListener("click", ()=>{
  if(saveLocked) return;
  saveLocked = true;

  let title = taskTitle.value.trim();
  if(!title){ showToast("⚠ Enter a task title"); saveLocked=false; return; }

  const raw = taskTime.value.trim();
  const am = ampm.value;

  // Validate time (we require a time)
  const parsed = parse12HourInput(raw);
  if(!parsed){ showToast("⚠ Enter time as hh:mm (1-12):mm)"); saveLocked=false; return; }

  const final24 = to24From12(parsed, am); // stored time in 24-hour e.g. "21:05"

  const selDate = datePicker.value;
  if(!selDate){ showToast("⚠ Please select a date"); saveLocked=false; return; }

  // construct target Date
  const target = new Date(selDate + "T" + final24 + ":00");
  const now = new Date();

  // If selected date is today -> forbid past or equal times
  if(selDate === todayISO()){
    if(target <= now){
      showToast("⚠ Choose a future time for today");
      saveLocked = false;
      return;
    }
  }

  // good to go
  const desc = taskDesc.value;
  const category = taskCategory.value || null;
  const all = readTasks();
  if(!all[selDate]) all[selDate]=[];

  if(editContext){
    // find and update (note: editContext.date might differ if user changed date while editing)
    const tlist = all[selDate];
    // If editing original date different, remove from old date
    if(editContext.date && editContext.date !== selDate){
      const old = readTasks();
      old[editContext.date] = (old[editContext.date] || []).filter(x=>x.id !== editContext.id);
      if(old[editContext.date] && old[editContext.date].length===0) delete old[editContext.date];
      writeTasks(old);
      all[selDate] = all[selDate] || [];
    }
    const index = (all[selDate]||[]).findIndex(x => x.id === editContext.id);
    if(index >= 0){
      all[selDate][index].title = title;
      all[selDate][index].desc = desc;
      all[selDate][index].time = final24;
      all[selDate][index].category = category;
    } else {
      // fallback: push
      all[selDate].push({id:editContext.id,title,desc,time:final24,completed:false,category});
    }
  } else {
    // single push
    all[selDate].push({id:uid(),title,desc,time:final24,completed:false,category});
  }

  writeTasks(all);
  closeModal();
  render();
  scheduleAll();
});

/* -------- render tasks -------- */
function render(){
  const d = datePicker.value;
  labelDate.textContent = (d ? new Date(d).toDateString() : "");

  // floating add show/hide
  if(inHistoryView){
    floatingAdd.style.display = "none";
    backHome.style.display = "inline-block";
  } else {
    backHome.style.display = "none";
    floatingAdd.style.display = (d && dateStart(d) < dateStart(todayISO())) ? "none" : "flex";
  }

  renderTasks(d);
  renderHistory();
}

function renderTasks(d){
  const all = readTasks();
  const arr = all[d] || [];
  taskList.innerHTML = "";

  if(!arr || arr.length === 0){
    emptyPlaceholder.style.display = "block";
    countInfo.textContent = "";
    return;
  }
  emptyPlaceholder.style.display = "none";

  // sort: tasks with time first sorted by time
  arr.sort((a,b)=>{
    if(a.time && b.time) return a.time.localeCompare(b.time);
    if(a.time) return -1;
    if(b.time) return 1;
    return 0;
  });

  arr.forEach(t=>{
    const row = document.createElement("div");
    row.className = "task";
    // add completed class for styling
    if(t.completed) row.classList.add("completed");

    if(inHistoryView && historySelectedDate === d){
      row.classList.add(t.completed ? "history-task-done" : "history-task-pending");
    }

    const left = document.createElement("div");
    left.className = "task-row-left";

    const chkWrap = document.createElement("div");
    chkWrap.className = "checkbox-wrap";

    const chk = document.createElement("input");
    chk.type = "checkbox";
    chk.checked = !!t.completed;
    // checkbox allowed in history and normal view
    chk.disabled = false;
    chk.addEventListener("change", ()=>{
      t.completed = chk.checked;
      // update class
      if(t.completed) row.classList.add("completed");
      else row.classList.remove("completed");
      persistTask(d, t);
    });

    chkWrap.appendChild(chk);

    const meta = document.createElement("div");
    meta.className = "title-desc";
    const titleEl = document.createElement("div");
    titleEl.className = "title";
    titleEl.textContent = t.title;
    const descEl = document.createElement("div");
    descEl.className = "desc";
    descEl.textContent = t.desc || "";

    meta.appendChild(titleEl);
    meta.appendChild(descEl);

    // category pill
    if(t.category){
      const cats = readCategories();
      const c = cats.find(x=>x.id===t.category);
      if(c){
        const pill = document.createElement("span");
        pill.className = "cat-pill";
        pill.textContent = c.name;
        pill.style.background = hexToRgba(c.color,0.12);
        pill.style.color = c.color;
        meta.appendChild(pill);
      }
    }

    left.appendChild(chkWrap);
    left.appendChild(meta);

    const actions = document.createElement("div");
    actions.className = "actions";

    if(t.time){
      const p = document.createElement("div");
      p.className = "pill";
      p.textContent = to12(t.time);
      actions.appendChild(p);
    }

    // Only show edit/delete when NOT in compact history panel read-mode (but you asked checkbox still enabled)
    if(!inHistoryView){
      if(!t.completed){
        const edit = document.createElement("button");
        edit.className = "icon-btn";
        edit.innerHTML = "✏️";
        edit.title = "Edit";
        edit.onclick = ()=> {
          // set editContext.date so if user changes date while editing we can handle
          openModal("edit", d, t.id);
        };
        actions.appendChild(edit);
      }
      const del = document.createElement("button");
      del.className = "icon-btn";
      del.innerHTML = "🗑️";
      del.title = "Delete";
      del.onclick = ()=> showConfirm({
        title:"Delete Task",
        text:"Delete this task permanently?",
        confirmText:"Delete"
      }).then(ok=>{ if(ok) deleteTask(d, t.id); });
      actions.appendChild(del);
    }

    row.appendChild(left);
    row.appendChild(actions);
    taskList.appendChild(row);
  });

  countInfo.textContent = `${arr.filter(x=>x.completed).length}/${arr.length} completed`;
}

/* persist update*/
function persistTask(d,t){
  const all = readTasks();
  all[d] = all[d] || [];
  const idx = all[d].findIndex(x=>x.id===t.id);
  if(idx>=0) all[d][idx] = t;
  else all[d].push(t);
  writeTasks(all);
  render();
  scheduleAll();
}

/* delete */
function deleteTask(d,id){
  const all = readTasks();
  all[d] = (all[d]||[]).filter(x=>x.id!==id);
  if(all[d] && all[d].length===0) delete all[d];
  writeTasks(all);
  render();
  scheduleAll();
}

/* confirm dialog */
function showConfirm(opts){
  confirmTitle.textContent = opts.title;
  confirmText.textContent = opts.text;
  confirmOk.textContent = opts.confirmText;
  confirmBg.classList.add("show");

  return new Promise(res=>{
    function ok(){ cleanup(); res(true); }
    function cancel(){ cleanup(); res(false); }
    function cleanup(){
      confirmBg.classList.remove("show");
      confirmOk.removeEventListener("click", ok);
      confirmCancel.removeEventListener("click", cancel);
    }
    confirmOk.addEventListener("click", ok);
    confirmCancel.addEventListener("click", cancel);
  });
}

/* HISTORY */
openHistoryItem.onclick = ()=>{
  renderHistory();
  historyPanel.style.display = historyPanel.style.display==="block" ? "none" : "block";
  // hide floating add whenever history list visible
  if(historyPanel.style.display === "block") floatingAdd.style.display = "none";
  else if(!inHistoryView) floatingAdd.style.display = "flex";
};
closeHistory.onclick = ()=> {
  historyPanel.style.display = "none";
  if(!inHistoryView) floatingAdd.style.display = (dateStart(datePicker.value) < dateStart(todayISO())) ? "none":"flex";
};

function renderHistory(){
  const all = readTasks();
  const today = dateStart(todayISO());
  const dates = Object.keys(all).filter(d => dateStart(d) <= today).sort((a,b)=> b.localeCompare(a));
  historyList.innerHTML = "";
  if(dates.length === 0){
    noHistory.style.display = "block";
    return;
  }
  noHistory.style.display = "none";
  dates.forEach(d=>{
    const tasks = all[d] || [];
    const done = tasks.length>0 && tasks.every(t=>t.completed);
    const card = document.createElement("div");
    card.className = "history-card " + (done ? "green" : "red");
    card.innerHTML = `<div><strong>${new Date(d).toDateString()}</strong><div style="color:var(--muted);font-size:13px;">${tasks.length} tasks</div></div><div style="color:var(--muted)">Open</div>`;
    card.onclick = ()=>{
      historySelectedDate = d;
      inHistoryView = true;
      datePicker.value = d;
      historyPanel.style.display = "none";
      render();
    };
    historyList.appendChild(card);
  });
}

/* back home (exit history view) */
backHome.onclick = ()=>{
  inHistoryView = false;
  historySelectedDate = null;
  datePicker.value = todayISO();
  render();
};

/* reset day */
resetDayItem.onclick = ()=>{
  const d = datePicker.value;
  const all = readTasks();
  if(!all[d] || all[d].length===0){ showToast("⚠ No tasks to reset"); return; }

  showConfirm({ title:"Reset Tasks", text:"Delete all tasks for this date?", confirmText:"Delete" })
    .then(ok=>{
      if(ok){
        delete all[d];
        writeTasks(all);
        render();
        scheduleAll();
      }
    });
};

/* toast */
let toastTimer = null;
function showToast(msg){
  toast.textContent = msg;
  toast.style.opacity = "1";
  toast.style.transform = "translateX(-50%) translateY(0)";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>{
    toast.style.opacity = "0";
    toast.style.transform = "translateX(-50%) translateY(20px)";
  },2600);
}

/* Notifications (browser) */
async function requestPerm(){
  if(!("Notification" in window)) return false;
  if(Notification.permission === "granted") return true;
  if(Notification.permission === "denied") return false;
  return (await Notification.requestPermission()) === "granted";
}
function notifyNow(id,title){
  const notified = readNotified();
  if(notified.includes(id)) return;
  requestPerm().then(ok=>{
    if(ok){
      try{ new Notification("Boss! It's time to do: " + title); }catch(e){}
    } else {
      showToast("⏰ "+title);
    }
    notified.push(id);
    writeNotified(notified);
  });
}

/* Scheduler */
let timers = {};
let missInterval = null;

function scheduleAll(){
  // clear existing timers
  Object.values(timers).forEach(h=>clearTimeout(h));
  timers = {};
  const all = readTasks();
  const notified = readNotified();
  const now = new Date();

  for(const d in all){
    for(const t of all[d]){
      if(!t.time || t.completed) continue;
      if(notified.includes(t.id)) continue;
      const [hh,mm] = t.time.split(":").map(Number);
      const target = new Date(d);
      target.setHours(hh,mm,0,0);
      const diff = target - now;
      if(diff > 0){
        // schedule notification
        timers[t.id] = setTimeout(()=>{
          const fresh = readTasks();
          const arr = fresh[d] || [];
          const f = arr.find(x=>x.id===t.id);
          if(f && !f.completed) notifyNow(f.id,f.title);
        }, diff);
      } else {
        // if recently missed (3m), fire now
        if(now - target <= 180000) notifyNow(t.id,t.title);
      }
    }
  }

  if(missInterval) clearInterval(missInterval);
  missInterval = setInterval(()=>{
    const all2 = readTasks();
    const notified2 = readNotified();
    const now2 = new Date();
    for(const d in all2){
      for(const t of all2[d]){
        if(!t.time || t.completed) continue;
        if(notified2.includes(t.id)) continue;
        const [hh,mm] = t.time.split(":").map(Number);
        const target = new Date(d);
        target.setHours(hh,mm,0,0);
        if(target <= now2) notifyNow(t.id,t.title);
      }
    }
  }, 15000);
}

/* menu toggle */
dotBtn.onclick = e => { e.stopPropagation(); menuBox.classList.toggle("show"); };
menuBox.onclick = e => e.stopPropagation();
document.addEventListener("click", ()=> { if(menuBox.classList.contains("show")) menuBox.classList.remove("show"); });

/* date picker protection */
datePicker.onchange = ()=>{
  const sel = datePicker.value;
  if(dateStart(sel) < dateStart(todayISO())){
    datePicker.value = todayISO();
    return showToast("⚠ Past dates not allowed");
  }
  if(inHistoryView && sel !== historySelectedDate){
    inHistoryView = false;
    historySelectedDate = null;
  }
  render();
  scheduleAll();
};

/* floating add */
floatingAdd.onclick = ()=>{
  const sel = datePicker.value;
  if(dateStart(sel) < dateStart(todayISO())) return showToast("⚠ Cannot add tasks to past dates");
  openModal("add");
};

/* util */
function hexToRgba(hex,a){
  const r=parseInt(hex.substr(1,2),16);
  const g=parseInt(hex.substr(3,2),16);
  const b=parseInt(hex.substr(5,2),16);
  return `rgba(${r},${g},${b},${a})`;
}

/* init */
(function init(){
  datePicker.value = todayISO();
  datePicker.min = todayISO();
  const max = new Date(); max.setDate(max.getDate()+30);
  datePicker.max = max.toISOString().slice(0,10);
  render();
  scheduleAll();
})();

/* service worker registration (optional) */
if ("serviceWorker" in navigator){
  navigator.serviceWorker.register("service-worker.js")
    .then(()=>console.log("Service Worker Registered"))
    .catch(err=>console.log("SW failed", err));
}
