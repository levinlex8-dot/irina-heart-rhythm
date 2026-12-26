import {parsePhrase,dayKey,shortDate,itemPreview,examples,make} from './core.js';
const form = document.querySelector('#demo');
const input = document.querySelector('#phrase');
const output = document.querySelector('#result');
const carry = document.querySelector('#carry');
document.querySelectorAll('#examples button').forEach((button,index) => button.addEventListener('click',()=>{
  input.value = examples[index];
  form.requestSubmit();
}));
input.addEventListener('input',()=>{output.replaceChildren();carry.hidden=true;});
form.addEventListener('submit',event=>{
  event.preventDefault();
  const items = parsePhrase(input.value,dayKey());
  output.replaceChildren();
  if (!items.length) { output.append(make('p','Добавь чуть больше деталей о своём дне.','small')); carry.hidden=true; return; }
  output.append(make('p','Так может выглядеть твой план','date-label'));
  items.forEach(item=>itemPreview(output,item,shortDate(item.date)));
  carry.hidden=false;
});
carry.addEventListener('click',()=>{
  try { sessionStorage.setItem('heart-demo-draft',input.value); } catch {}
});
