import {dayKey, shift, parsePhrase, make, itemPreview, types, shortDate, moods, examples} from './core.js';
import {practices, spheres, path} from './content.js';

const mount = document.querySelector('#view');
const key = 'heart-rhythm-v1';
const fresh = () => ({version:1, days:{}, journal:[], tree:[], map:Array(8).fill(5), path:[]});
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const hasText = (value,max) => typeof value === 'string' && value.length <= max;
const isId = value => typeof value === 'string' && /^[\w-]{1,64}$/.test(value);
const validTask = task => task && isId(task.id) && hasText(task.title,700) && Object.hasOwn(types,task.type) && /^(?:[0-2]\d:[0-5]\d)?$/.test(task.time) && typeof task.done === 'boolean';
const validEntry = entry => entry && isId(entry.id) && datePattern.test(entry.date) && hasText(entry.title,160) && hasText(entry.note,5000);
function valid(data) {
  return data?.version === 1 && data.days && typeof data.days === 'object' && !Array.isArray(data.days)
    && Object.entries(data.days).every(([date,day])=>datePattern.test(date) && day && Array.isArray(day.tasks) && day.tasks.every(validTask) && (day.mood === '' || moods.includes(day.mood)) && typeof day.light === 'boolean')
    && [data.journal,data.tree].every(list=>Array.isArray(list) && list.every(validEntry))
    && Array.isArray(data.map) && data.map.length === 8 && data.map.every(v=>Number.isInteger(v) && v>=0 && v<=10)
    && Array.isArray(data.path) && data.path.every(v=>Number.isInteger(v) && v>=0 && v<21);
}
let state = fresh();
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (valid(saved)) state = saved;
} catch {}
let storageFailed = false;
let selected = dayKey();
let practiceIndex = 0;
let pathIndex = 0;
let timerId;
let draft = '';
try { draft = sessionStorage.getItem('heart-demo-draft') || ''; sessionStorage.removeItem('heart-demo-draft'); } catch {}
const view = () => location.hash.slice(1) || 'today';
const id = () => crypto.randomUUID();
const day = () => state.days[selected] ??= {mood:'',tasks:[],light:false};
function save() {
  try { localStorage.setItem(key,JSON.stringify(state)); storageFailed=false; }
  catch { storageFailed=true; }
  if (storageFailed) {
    const warning = mount.querySelector('.storage-warning') || make('p',undefined,'storage-warning small');
    warning.textContent = 'Браузер не сохранил изменения. Скачай копию в разделе «Данные» перед закрытием страницы.';
    mount.prepend(warning);
  } else { mount.querySelector('.storage-warning')?.remove(); }
}
function button(label, action, cls='plain') {
  const element = make('button',label,cls);
  element.type = 'button';
  element.addEventListener('click',action);
  return element;
}
function banner(title, sub) {
  const node = make('header',undefined,'app-banner');
  node.append(make('p','РИТМ СЕРДЦА','eyebrow'),make('h1',title),make('p',sub));
  mount.append(node);
}
function paper(title, parent=mount) {
  const node = make('section',undefined,'paper');
  if (title) node.append(make('h2',title));
  parent.append(node);
  return node;
}
function addTask(item) {
  const onDay = state.days[item.date] ??= {mood:'',tasks:[],light:false};
  onDay.tasks.push({id:id(),title:item.title,time:item.time,type:item.type,done:false});
}
function today() {
  banner('Мой день','Здесь есть место делам и паузам. Начни с того, что тебе важно сейчас.');
  const grid = make('div',undefined,'app-grid');
  mount.append(grid);
  const calendar = paper('Моя неделя',grid);
  const current = new Date(selected+'T12:00');
  const monday = shift(selected,-(current.getDay()+6)%7);
  const controls = make('div',undefined,'row');
  controls.append(
    button('← Предыдущая',()=>{selected=shift(selected,-7);render();}),
    button('Сегодня',()=>{selected=dayKey();render();}),
    button('Следующая →',()=>{selected=shift(selected,7);render();})
  );
  calendar.append(controls);
  const week = make('div',undefined,'week');
  for (let n=0;n<7;n++) {
    const date = shift(monday,n);
    const local = new Date(date+'T12:00');
    const keyButton = button(['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][n],()=>{selected=date;render();},'');
    keyButton.append(make('strong',local.getDate()));
    keyButton.title=shortDate(date);
    keyButton.setAttribute('aria-pressed',date===selected);
    week.append(keyButton);
  }
  const total = day().tasks.length;
  const complete = day().tasks.filter(item=>item.done).length;
  const progress = make('p',total ? `${complete} из ${total} выполнено` : 'План пока свободен.','small');
  calendar.append(week,make('p',shortDate(selected),'date-label'),progress);

  const mood = paper('Как я сейчас?',grid);
  const moodRow = make('div',undefined,'chips');
  for (const item of moods) {
    const b = button(item,()=>{day().mood=item;save();render();},'');
    b.setAttribute('aria-pressed',day().mood===item);
    moodRow.append(b);
  }
  const light = make('label',undefined,'line-item');
  const check = make('input'); check.type='checkbox'; check.checked=day().light;
  check.addEventListener('change',()=>{day().light=check.checked;save();render();});
  light.append(check,make('span','Бережный день · показать первые три незавершённых пункта'));
  mood.append(moodRow,light);
  if (day().mood) {
    const link=make('a','Практика под настроение ↗','text-link');
    link.href='#practices';
    link.addEventListener('click',()=>{practiceIndex=practices.findIndex(p=>p.mode===day().mood);});
    mood.append(link);
  }
  const inputCard = paper('Собрать день одной фразой',grid);
  const form=make('form');
  const input=make('textarea');
  input.rows=4; input.maxLength=700; input.required=true;
  input.value=draft; input.placeholder=examples[0]; input.setAttribute('aria-label','Дела и пожелания на день');
  input.addEventListener('input',()=>{draft=input.value;preview.replaceChildren();});
  const submit=make('button','Разобрать фразу','button'); submit.type='submit';
  const sample=button('Подставить пример',()=>{input.value=examples[0]; draft=input.value; form.requestSubmit();});
  const preview=make('div',undefined,'result'); preview.setAttribute('aria-live','polite');
  form.append(make('p','Введи текст или используй диктовку клавиатуры телефона. Даты «сегодня» и «завтра» считаются от текущего дня.','small'),input,submit,document.createTextNode(' '),sample,preview);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const items=parsePhrase(input.value,dayKey());
    preview.replaceChildren();
    if (!items.length) {preview.append(make('p','Добавь, пожалуйста, дело или пожелание.','small'));return;}
    preview.append(make('p','Проверь и отметь, что добавить','date-label'));
    const boxes=items.map(item=>itemPreview(preview,item,shortDate(item.date),true));
    preview.append(button('Добавить выбранное',()=>{
      const chosen=items.filter((_,n)=>boxes[n].checked);
      if (!chosen.length) { status.textContent='Отметь хотя бы один пункт.'; return; }
      chosen.forEach(addTask); selected=chosen[0].date; draft=''; save(); render();
      mount.querySelector('.day-status').textContent=`Добавлено: ${chosen.length}. Пункты с другими датами видны в календаре.`;
    },'button'));
    const status=make('p','','small'); preview.append(status);
  });
  inputCard.append(form);
  const tasks = paper('Мой план',grid);
  const status=make('p','','status day-status'); status.setAttribute('aria-live','polite'); tasks.append(status);
  const all=[...day().tasks].sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));
  const visible=day().light ? all.filter(item=>!item.done).slice(0,3) : all;
  if (all.length>visible.length) tasks.append(make('p',`Скрыто пунктов: ${all.length-visible.length}. Выключи бережный день, чтобы увидеть их.`,'small'));
  if (!visible.length) tasks.append(make('p',all.length?'На сегодня можно выдохнуть.':'Первые дела появятся здесь.','small'));
  for(const item of visible) {
    const row=make('div',undefined,'task');
    const check=make('input'); check.type='checkbox'; check.id='task-'+item.id; check.checked=item.done;
    check.addEventListener('change',()=>{item.done=check.checked;save();render();});
    const label=make('label',[item.time,item.title].filter(Boolean).join(' · '),item.done?'done':'');
    label.htmlFor=check.id;
    const remove=button('×',()=>{day().tasks=day().tasks.filter(x=>x.id!==item.id);save();render();},'delete');
    remove.setAttribute('aria-label','Удалить '+item.title);
    row.append(check,label,remove);
    tasks.append(row);
  }
  const manual=make('form',undefined,'stack');
  const title=make('input'); title.required=true; title.maxLength=160; title.placeholder='Новое дело'; title.setAttribute('aria-label','Новое дело');
  const add=make('button','Добавить дело','plain'); add.type='submit';
  manual.append(title,add);
  manual.addEventListener('submit',event=>{event.preventDefault();if(!title.value.trim())return;addTask({title:title.value.trim(),type:'task',time:'',date:selected});save();render();});
  tasks.append(manual);
  if (draft) form.requestSubmit();
}
function rituals() {
  banner('Живые практики','Выбери то, что поддерживает тебя сегодня. Можно прочитать текст или поставить таймер.');
  const grid=make('div',undefined,'app-grid'); mount.append(grid);
  const menu=paper('Что поддержит тебя?',grid); const list=make('div',undefined,'chips');
  practices.forEach((item,index)=>{
    const b=button(item.mode,()=>{practiceIndex=index;render();},'');
    b.setAttribute('aria-pressed',index===practiceIndex);
    list.append(b);
  });
  menu.append(list);
  const item=practices[practiceIndex];
  const card=paper(item.name,grid);
  card.append(make('p',`${item.minutes} мин · ${item.mode}`,'small'));
  const steps=make('ol');
  for(const step of item.steps) steps.append(make('li',step));
  card.append(steps);
  const timer=make('div',`0${item.minutes}:00`,'timer');
  timer.setAttribute('aria-label','Оставшееся время');
  let deadline=0;
  const start=button('Начать',()=>{
    clearInterval(timerId);
    deadline=Date.now()+item.minutes*60000;
    start.disabled=true;
    timerId=setInterval(()=>{
      const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
      timer.textContent=`${String(Math.floor(left/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`;
      if (!left) { clearInterval(timerId); start.disabled=false; timer.textContent='Готово'; }
    },200);
  },'button');
  const reset=button('Сбросить',()=>{clearInterval(timerId);start.disabled=false;timer.textContent=`0${item.minutes}:00`;});
  const schedule=button('Добавить в сегодняшний план',()=>{
    addTask({title:item.name,type:'practice',time:'',date:dayKey()});save(); schedule.disabled=true; schedule.textContent='Добавлено в план';
  });
  const actions=make('div',undefined,'row'); actions.append(start,reset,schedule);
  card.append(timer,actions);
}
function entries(kind) {
  const journal=kind==='journal';
  banner(journal?'Дневник сердца':'Древо жизни',journal?'Место для чувств, благодарности и намерений.':'Сохраняй моменты, к которым хочется вернуться.');
  const grid=make('div',undefined,'app-grid'); mount.append(grid);
  const card=paper(journal?'Моя запись':'Мой момент',grid);
  const form=make('form',undefined,journal?'journal-form':'tree-form');
  const date=make('input'); date.type='date'; date.value=dayKey(); date.required=true;
  const title=make('input'); title.required=true; title.maxLength=160;
  title.placeholder=journal?'Намерение, благодарность, чувство':'Заголовок события';
  const note=make('textarea'); note.maxLength=5000; note.rows=5; note.placeholder=journal?'Что мне хочется сохранить об этом дне?':'Что я хочу запомнить?';
  for (const [caption, field] of [['Дата',date],['Заголовок',title],['Подробности',note]]) {
    const label=make('label',caption); label.append(field); form.append(label);
  }
  const submit=make('button','Сохранить','button'); submit.type='submit';
  form.append(submit);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if (!title.value.trim()||!datePattern.test(date.value)) return;
    state[kind].unshift({date:date.value,title:title.value.trim(),note:note.value.trim(),id:id()});
    save();render();
  });
  card.append(form);
  const saved=paper(journal?'Мои записи':'Моя история',grid);
  const items=[...state[kind]].sort((a,b)=>b.date.localeCompare(a.date));
  if(!items.length) saved.append(make('p','Пока здесь тихо. Первая запись появится после сохранения.','small'));
  for(const entry of items) {
    const row=make('article',undefined,'line-item'); const body=make('div');
    body.style.flex='1'; body.style.minWidth='0';
    body.append(make('small',shortDate(entry.date)+' '+entry.date.slice(0,4)), make('strong',entry.title),make('p',entry.note,'note'));
    const remove=button('×',()=>{
      if(!confirm('Удалить эту запись?')) return;
      state[kind]=state[kind].filter(x=>x.id!==entry.id);save();render();
    },'delete');
    remove.setAttribute('aria-label','Удалить '+entry.title); row.append(body,remove); saved.append(row);
  }
}
function lifeMap() {
  banner('Карта жизни','Отметь, сколько внимания сейчас получает каждая сфера. Это снимок момента, к которому можно вернуться.');
  const grid=make('div',undefined,'app-grid');mount.append(grid);
  const form=paper('Восемь сфер',grid); const sliders=make('div',undefined,'sliders');
  const visual=paper('Твой рисунок',grid);
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 240 240');svg.setAttribute('aria-hidden','true');
  const point=(index,radius)=>{
    const a=index*Math.PI/4-Math.PI/2;return [120+radius*Math.cos(a),120+radius*Math.sin(a)].join(',');
  };
  for(const radius of [20,40,60,80,100]){
    const polygon=document.createElementNS(ns,'polygon');
    polygon.setAttribute('points',spheres.map((_,i)=>point(i,radius)).join(' '));svg.append(polygon);
  }
  const shape=document.createElementNS(ns,'polygon'); shape.setAttribute('class','shape');svg.append(shape);
  const figure=make('figure',undefined,'map-figure');figure.append(svg);visual.append(figure);
  const hint=make('p','Меньшее значение может подсказать, чему хочется уделить один небольшой шаг.','small');visual.append(hint);
  const update=()=>shape.setAttribute('points',state.map.map((value,i)=>point(i,value*10)).join(' '));
  spheres.forEach((name,index)=>{
    const label=make('label',name);
    const input=make('input');input.type='range';input.min=0;input.max=10;input.value=state.map[index];input.setAttribute('aria-label',name);
    const output=make('output',input.value);
    input.addEventListener('input',()=>{state.map[index]=Number(input.value);output.textContent=input.value;update();save();});
    label.append(input,output);sliders.append(label);
  });
  form.append(sliders);update();
}
function journey() {
  banner('21 день к себе','Небольшая практика на день. Открывай шаги в удобном порядке и отмечай пройденное.');
  const grid=make('div',undefined,'app-grid');mount.append(grid);
  const progress=paper('Мой путь',grid);
  progress.append(make('p',`Пройдено ${state.path.length} из 21`,'date-label'));
  const list=make('div',undefined,'path-grid');
  path.forEach((_,index)=>{
    const complete=state.path.includes(index);
    const b=button(complete?`✓ ${index+1}`:`${index+1}`,()=>{pathIndex=index;render();},'');
    b.setAttribute('aria-pressed',index===pathIndex);
    b.setAttribute('aria-label',`День ${index+1}${complete?', выполнен':''}`);
    list.append(b);
  });
  progress.append(list);
  const [title,description]=path[pathIndex];
  const card=paper(title,grid);card.append(make('p',`День ${pathIndex+1}`,'eyebrow'),make('p',description));
  const completed=state.path.includes(pathIndex);
  card.append(button(completed?'Снять отметку':'Отметить выполненным',()=>{
    state.path=completed?state.path.filter(n=>n!==pathIndex):[...state.path,pathIndex];save();render();
  },'button'));
}
function data() {
  banner('Мои данные','Записи остаются в этом браузере. Сделай копию, чтобы перенести их на другое устройство.');
  const card=paper('Резервная копия');
  card.append(button('Скачать копию',()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
    const link=make('a');
    link.href=url;link.download=`rhythm-${dayKey()}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  },'button'));
  const info=make('p','Импорт заменит записи в этом браузере. Скачай текущую копию, если хочешь их сохранить.','small'); info.style.marginTop='1rem';card.append(info);
  const file=make('input');file.type='file';file.accept='application/json,.json';file.className='data-file';file.setAttribute('aria-label','Выбрать резервную копию');
  const status=make('p','','status');status.setAttribute('aria-live','polite');
  file.addEventListener('change',async()=>{
    const input=file.files?.[0];if(!input)return;
    try {
      if(input.size>5_000_000)throw Error('size');
      const candidate=JSON.parse(await input.text());
      if(!valid(candidate))throw Error('format');
      if(!confirm('Заменить текущие записи данными из копии?')) {file.value='';return;}
      state=candidate;save(); status.textContent=storageFailed?'Копия открыта. Сохранение в браузере недоступно.':'Копия восстановлена.';
    } catch { status.textContent='Не получилось прочитать копию. Выбери JSON-файл, скачанный из «Ритма сердца».'; }
    file.value='';
  });
  card.append(file,status);
}
const routes={today,practices:rituals,journal:()=>entries('journal'),map:lifeMap,tree:()=>entries('tree'),path:journey,data};
function render() {
  clearInterval(timerId);
  mount.replaceChildren();
  const current=Object.hasOwn(routes,view())?view():'today';
  document.querySelectorAll('[data-view]').forEach(link=>{
    if(link.dataset.view===current) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  routes[current]();
  if(storageFailed) mount.prepend(make('p','Сохранение в браузере недоступно. Можно скачать копию в разделе «Данные».','small storage-warning'));
}
window.addEventListener('hashchange',()=>{render(); window.scrollTo(0,0);});
render();
