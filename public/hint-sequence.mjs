import {views} from './geometry.mjs';

const viewOrder = [views.top, views.front, views.right];

export function orderedWrongViews(names) {
  return viewOrder.filter(name => names.includes(name));
}

export function newHintState() {
  return {history:[], roundStart:0, message:'', request:null};
}

export function resetHintRound(state) {
  state.request?.abort();
  state.request = null;
  state.roundStart = state.history.length;
  state.message = '';
}

export function hintProgress(state) {
  return {turn:state.history.length - state.roundStart, shown:state.history.map(entry => entry.id)};
}

export function acceptHint(state, expectedViews, reply) {
  const {turn, shown} = hintProgress(state);
  const target = expectedViews[turn % expectedViews.length];
  const prefix = target+'를 다시 살펴봐요. ';
  if (!target || shown.length >= 3 || reply.turn !== turn || reply.view !== target
      || !Array.isArray(reply.wrongViews) || reply.wrongViews.length !== expectedViews.length
      || !expectedViews.every((view, i) => reply.wrongViews[i] === view)
      || !Number.isInteger(reply.id) || reply.id < 0 || shown.includes(reply.id)
      || typeof reply.hint !== 'string' || !reply.hint.startsWith(prefix)) return false;

  const question = reply.hint.slice(prefix.length).trim();
  if (!question || state.history.some(entry => entry.question === question)) return false;
  state.history.push({id:reply.id, question});
  state.message = '틀린 도면: '+expectedViews.join(', ')+' · '+reply.hint;
  return true;
}
