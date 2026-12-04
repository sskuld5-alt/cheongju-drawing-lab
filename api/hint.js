import { diagnose, validAnswer } from '../lib/hint-diagnosis.mjs';
import { orderedWrongViews } from '../public/hint-sequence.mjs';

const limit = 8192;
const questions = {
  '칸 초과': ['그 방향에서 볼 때 블록이 없는 곳까지 칠하지 않았는지 살펴볼까요?', '입체의 테두리를 눈으로 따라가며 칠한 부분과 비교해 볼까요?', '그 방향에서 블록이 겹쳐 보이는 부분을 여러 번 세지는 않았나요?'],
  '칸 누락': ['그 방향에서 보이는 바깥 테두리를 따라가며 빠뜨린 부분이 있는지 살펴볼까요?', '그 방향에서 보이는 블록이 도면에 모두 담겼는지 살펴볼까요?', '입체를 눈높이에 맞춰 바라본다고 생각하고, 칠한 모양에 빈틈이 있는지 찾아볼까요?'],
  '높이 부족': ['겹쳐 보이는 블록 중 가장 높은 블록과 내가 그린 높이를 비교해 볼까요?', '앞쪽 블록 너머로 더 높이 쌓인 블록이 보이는지 살펴볼까요?', '같은 방향으로 겹친 블록들을 눈으로 따라가며 꼭대기의 높이를 비교해 볼까요?'],
  '빗면 방향': ['그 방향에서 바라보면 빗면은 어느 쪽으로 기울어 보일까요?', '빗면의 높은 끝에서 낮은 끝으로 눈을 움직여 볼까요?', '빗면의 양 끝을 눈으로 짚어 보면 어느 쪽이 더 높아 보이나요?'],
  '칸 모양': ['빗면을 그 방향에서 보면 네모와 세모 중 어떤 모양으로 보일까요?', '바라보는 방향을 바꾸면 빗면의 테두리가 어떻게 달라질까요?', '빗면이 보이는 쪽에서 바깥 테두리만 따라 그리면 어떤 모양이 될까요?'],
  '숨은선 누락': ['시선 가까이에 있는 블록 뒤로 가려진 모서리가 있는지 찾아볼까요?', '입체를 돌려 보면 어느 모서리가 나타나거나 사라지나요?', '블록의 높이가 달라지는 곳의 경계가 다른 블록 뒤에 숨었는지 찾아볼까요?'],
  '숨은선 초과': ['점선으로 그린 곳이 정말 다른 블록에 가려진 모서리인지 살펴볼까요?', '블록이 맞닿은 자리와 가려진 모서리는 어떻게 다를까요?', '블록을 바라볼 때 바로 보이는 모서리까지 점선으로 그리지는 않았나요?']
};

// Share sentence IDs across views so switching views cannot repeat the same advice.
const catalog = Object.entries(questions).flatMap(([kind, variants]) =>
  variants.map(question => ({kind, question}))
).map((entry, id) => ({...entry, id}));

function reply(status, data = {}) {
  return Response.json(data, {status, headers: {'Cache-Control':'no-store'}});
}

async function readAnswer(request) {
  if (Number(request.headers.get('content-length')) > limit) return 413;
  const reader = request.body?.getReader();
  if (!reader) return 400;
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return 413;
      }
      chunks.push(value);
    }
    const answer = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(Buffer.concat(chunks)));
    return validAnswer(answer) ? answer : 400;
  } catch {
    return 400;
  } finally {
    reader.releaseLock();
  }
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return new Response(null, {status:405, headers:{Allow:'POST'}});
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return reply(415);
    const answer = await readAnswer(request);
    if (typeof answer === 'number') return reply(answer);
    const mistakes = diagnose(answer);
    if (!mistakes.length) return reply(422);
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) return reply(503, {error:'api_key_missing'});

    const wrongViews = orderedWrongViews(mistakes.map(mistake => mistake.view));
    const progress = answer.progress ?? {turn:0, shown:[]};
    const target = wrongViews[progress.turn % wrongViews.length];
    const targetMistakes = mistakes.filter(mistake => mistake.view === target);
    const candidates = catalog.filter(candidate =>
      targetMistakes.some(mistake => mistake.kind === candidate.kind)
      && !progress.shown.includes(candidate.id))
      .map(({id, question}) => ({id, text:target+'를 다시 살펴봐요. '+question}));
    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method:'POST',
        headers:{'content-type':'application/json', 'x-api-key':key, 'anthropic-version':'2023-06-01'},
        signal:AbortSignal.timeout(12000),
        body:JSON.stringify({
          model:process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5', max_tokens:200,
          system:'중학교 2학년 제도 수업입니다. 실수를 살펴보고 학생이 먼저 생각해 보면 좋을 힌트를 골라 주세요.',
          tools:[{
            name:'select_hint', description:'학생에게 보여 줄 후보의 번호를 고릅니다.',
            input_schema:{type:'object', properties:{number:{type:'integer', minimum:1, maximum:candidates.length}},
              required:['number'], additionalProperties:false}
          }],
          tool_choice:{type:'tool', name:'select_hint'},
          messages:[{role:'user', content:JSON.stringify({mistakes:targetMistakes,
            candidates:candidates.map(({text}, index) => ({number:index+1, text}))})}]
        })
      });
      if (!response.ok) return reply(502, {error:'claude_http_error', upstreamStatus:response.status});
      const result = await response.json();
      const choices = result.content?.filter(block => block.type === 'tool_use' && block.name === 'select_hint');
      const number = choices?.length === 1 && choices[0].input?.number;
      if (result.stop_reason !== 'tool_use' || !Number.isInteger(number) || number < 1 || number > candidates.length) {
        return reply(502, {error:'invalid_hint_selection'});
      }
      const selected = candidates[number-1];
      return reply(200, {hint:selected.text, id:selected.id, wrongViews, view:target, turn:progress.turn});
    } catch (error) {
      return reply(502, {error:error.name === 'TimeoutError' ? 'claude_timeout' : 'claude_response_error'});
    }
  }
};
