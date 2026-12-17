// A program's source label is often only a different name for the same assignment.
// A catalog default is not evidence that the coach specified that condition.
import {condText,paramsOfText,resolve,sameExerciseName} from './exercises.js';

const norm = value => String(value || '').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const EQUIPMENT_OR_POSE = /гантел|штанг|смит|тренаж|блок|кроссовер|гир|рычажн|хаммер|45|резин|гравитрон|\bsmith\b|\bdumbbells?\b|л[её]жа|сидя|стоя/iu;

/** Describe only differences that can be established from the stored assignment. */
export function exerciseAssignment(it, previous = null) {
  const source = it.was || it.src;
  if (!source) return null;
  if (source!==it.ex && sameExerciseName(source,it.ex)) return null;
  const planned = resolve({ex:source}), actual = resolve(it);
  if (planned.fid !== actual.fid) {
    return it.was || (planned.known && actual.known) ? {kind:'replacement',source} : null;
  }
  if (!planned.known) return null;
  const required = paramsOfText(source);
  const changed = Object.entries(required).some(([key,value]) => {
    const plain = key === 'sp' || key === 'st' ? 0 : key === 'rom' || key === 'grip' ? 'norm' : null;
    const current = actual.p[key] ?? plain;
    return current !== null && current !== value;
  });
  // A stored prior segment with the same program row and name can also
  // establish a condition change when the source name alone cannot.
  const prior = previous && it.pi && previous.pi === it.pi && norm(previous.ex) === norm(source);
  const changedSincePrior = prior && ['nd','sp','st','rom','grip','band'].some(
    key => previous[key] != null && it[key] != null && previous[key] !== it[key]);
  if (changed || changedSincePrior || (EQUIPMENT_OR_POSE.test(source) && planned.vid !== actual.vid && actual.vid !== 'any')) {
    return {kind:'variant',source};
  }
  return null;
}

/** Do not repeat conditions already printed in the exercise title. */
export function exerciseConditionLabels(it) {
  const title = norm(it.ex);
  const equipment = norm(resolve({ex:it.ex}).vn);
  let conditions = [...(it.v || '').split(', '), ...condText({...it,v:''}).split(', ')];
  conditions = conditions.filter(value => {
    const label = norm(value);
    if (!label || title.includes(label)) return false;
    if (label === equipment && /гантел/.test(title) && /гантел/.test(label) && !/одна|две/.test(label)) return false;
    if (label === 'полная амплитуда' && /глубок/.test(title)) return false;
    if (label === 'с опорой рукой' && /(?:опор|поддержк).*рук/.test(title)) return false;
    return true;
  });
  return [...new Map(conditions.map(value => [norm(value), value])).values()];
}
