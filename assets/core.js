export const examples = [
  'Сегодня в 11 созвон, купить цветы, а вечером хочу десять минут тишины.',
  'Нет сил, в 13:30 встреча, а вечером хочу немного покоя.',
  'Завтра в 10 встреча, купить чай, в 18 хочу выйти на прогулку.'
];
export const moods = ['Тишина', 'Ясность', 'Опора', 'Энергия', 'Радость'];
export const types = {task:'Дело', purchase:'Покупки', pause:'Пауза', practice:'Практика'};
export function dayKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
export function shift(key, days) {
  const d = new Date(key+'T12:00:00');
  d.setDate(d.getDate()+days);
  return dayKey(d);
}
export function parsePhrase(phrase, base) {
  const raw = phrase.replace(/\s+/gu,' ').trim();
  const parts = raw.split(/[,;.!?]+\s*|\s+(?:а\s+)?(?:и\s+)?(?=(?:завтра|послезавтра|сегодня)\s+(?:в\s+\d|купить)|купить\s|в\s+\d)|\s+(?:а\s+)?и\s+(?=хочу|нужно|потом|вечером)/iu);
  let date = base;
  return parts.map(part => {
    let item = part.trim().replace(/^(?:а|и)\s+/iu,'');
    const dateMatch = item.match(/^(послезавтра|завтра|сегодня)\b(.*)/iu) || item.match(/^(послезавтра|завтра|сегодня)(?:\s+|$)(.*)/iu);
    if(dateMatch) {
      const offsets = {сегодня:0, завтра:1, послезавтра:2};
      date = shift(base,offsets[dateMatch[1].toLowerCase()]);
      item = dateMatch[2].trim();
    }
    const clock = item.match(/(?:^|\s)в\s+(2[0-3]|[01]?\d)(?:[:. ]([0-5]\d))?(?=\s|$)/iu);
    let time = '';
    if(clock) {
      time = clock[1].padStart(2,'0')+':'+(clock[2]||'00');
      item = (item.slice(0,clock.index)+' '+item.slice(clock.index+clock[0].length)).trim();
    }
    if(!item) return null;
    let type = 'task';
    let title = item;
    if(/тишин|поко[яй]|без сил|нет сил|устал|отдох|пауз|выдох/iu.test(item)) {
      type = 'pause';
      title = /десять|10/u.test(item) ? 'Десять минут тишины' : 'Сделать бережную паузу';
    } else if(/прогул|пройтис|практик|медитац|потянут|движен/iu.test(item)) {
      type = 'practice';
      title = /прогул|пройтис/iu.test(item) ? 'Прогулка в своём ритме' : item.replace(/^хочу\s+/iu,'');
    } else if(/^(купить|заказать|покупки)/iu.test(item)) { type = 'purchase'; }
    title = title[0].toLocaleUpperCase('ru-RU')+title.slice(1);
    return {title, time, type, date};
  }).filter(Boolean);
}
export function make(tag, value, cls) {
  const element = document.createElement(tag);
  if (value !== undefined) element.textContent = value;
  if (cls) element.className = cls;
  return element;
}
export function itemPreview(parent, item, dateLabel, checked=false) {
  const row = make('label',undefined,'line-item');
  const icon = make(checked ? 'input' : 'span',checked ? undefined : {task:'☼',purchase:'◇',pause:'☾',practice:'❋'}[item.type],'symbol');
  if (checked) { icon.type='checkbox'; icon.checked=true; }
  const body = make('span',item.title);
  body.append(make('small',[item.time,dateLabel,types[item.type]].filter(Boolean).join(' · ')));
  row.append(icon,body);
  parent.append(row);
  return icon;
}
export const shortDate = key => new Date(key+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
