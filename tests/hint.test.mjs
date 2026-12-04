import assert from 'node:assert/strict';
import test from 'node:test';
import handler from '../api/hint.js';
import {blank, lessons, project} from '../public/geometry.mjs';
import {acceptHint, hintProgress, newHintState, orderedWrongViews, resetHintRound} from '../public/hint-sequence.mjs';

const send = (body, headers = {}) => handler.fetch(new Request('https://school.example/api/hint', {
  method:'POST', headers:{'content-type':'application/json', ...headers}, body
}));
const post = answer => send(JSON.stringify(answer));

function reportedDrawing() {
  const cells = blank();
  for (const [view, indices] of Object.entries({top:[20,25,26], front:[19,25], right:[25,26,27]})) {
    for (const index of indices) cells[view][index] = 1;
  }
  return cells;
}

async function nextHint(cells, state, expectedViews) {
  const response = await post({problem:1, cells, progress:hintProgress(state)});
  assert.equal(response.status,200);
  const reply = await response.json();
  assert.equal(acceptHint(state, expectedViews, reply),true);
  return reply;
}

test('1단계 세로 두 칸·가로 세 칸: 정면, 우측, 정면 순으로 새 힌트 표시', async t => {
  firstCandidate(t);
  const cells = reportedDrawing(), state = newHintState();
  const wrong = ['정면도','우측면도'];
  const ids = [];
  for (const view of ['정면도','우측면도','정면도']) {
    assert.deepEqual(hintProgress(state),{turn:ids.length,shown:ids});
    const reply = await nextHint(cells,state,wrong);
    assert.equal(reply.view,view);
    assert.equal(reply.turn,ids.length);
    assert.equal(state.message,'틀린 도면: 정면도, 우측면도 · '+reply.hint);
    ids.push(reply.id);
  }
  assert.equal(new Set(state.history.map(entry => entry.question)).size,3);
});

test('같은 답안에서 힌트 후 수정·재채점하면 첫 오답 도면으로 돌아가고 전체 이력 유지', async t => {
  firstCandidate(t);
  const cells = reportedDrawing(), state = newHintState();
  const first = await nextHint(cells,state,['정면도','우측면도']);
  cells.top[20] = 0;
  resetHintRound(state);
  assert.deepEqual(hintProgress(state),{turn:0,shown:[first.id]});
  const wrong = orderedWrongViews(['우측면도','정면도','평면도']);
  assert.deepEqual(wrong,['평면도','정면도','우측면도']);
  assert.equal((await nextHint(cells,state,wrong)).view,'평면도');
  assert.equal((await nextHint(cells,state,wrong)).view,'정면도');
  assert.equal(new Set(hintProgress(state).shown).size,3);
});

test('다른 차례·다른 도면·새 번호로 온 중복 문장은 화면과 사용 횟수를 변경하지 않음', () => {
  const state = newHintState(), wrongViews = ['정면도','우측면도'];
  const reply = {turn:0,view:'정면도',wrongViews,id:0,hint:'정면도를 다시 살펴봐요. 테두리를 따라가 볼까요?'};
  assert.equal(acceptHint(state,wrongViews,{...reply,view:'우측면도'}),false);
  assert.equal(acceptHint(state,wrongViews,{...reply,hint:reply.hint.replace('정면도','우측면도')}),false);
  assert.equal(acceptHint(state,wrongViews,reply),true);
  assert.equal(acceptHint(state,wrongViews,reply),false);
  const next = {...reply,turn:1,view:'우측면도',id:1,hint:reply.hint.replace('정면도','우측면도')};
  assert.equal(acceptHint(state,wrongViews,next),false);
  assert.deepEqual(hintProgress(state),{turn:1,shown:[0]});
});

test('잘못된 요청, 용량 초과, 정답은 Claude 호출 전에 처리', async t => {
  const external = t.mock.method(globalThis,'fetch', () => { throw new Error(); });
  const cells = blank();
  const edges = {top:[], front:[], right:[]};
  assert.equal((await handler.fetch(new Request('https://school.example/api/hint'))).status,405);
  assert.equal((await send('{}', {'content-type':'text/plain'})).status,415);
  assert.equal((await send('가'.repeat(3000))).status,413);
  assert.equal((await send('{')).status,400);
  for (const answer of [
    {problem:7,cells}, {problem:1,cells,name:'학생'}, {problem:1,cells,edges},
    {problem:4,cells}, {problem:4,cells,edges:{...edges,top:['h/0/0']}},
    {problem:4,cells,edges:{...edges,right:['v/0/1','v/0/1']}},
    {problem:1,cells:{...cells,top:[1]}}, {problem:2,cells:{...cells,right:Array(36).fill(2)}}
  ]) assert.equal((await post(answer)).status,400);
  assert.equal((await post({problem:1,cells:project(lessons[0].blocks)})).status,422);
  assert.equal(external.mock.callCount(),0);
});

test('Claude에는 진단만 전달하고 검증한 힌트만 반환', async t => {
  const key = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = crypto.randomUUID();
  t.after(() => {
    if (key === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = key;
  });
  const answer = {problem:1,cells:project(lessons[0].blocks)};
  answer.cells.front[26] = 0;
  answer.cells.right[27] = 1;
  let selection = 1;
  let stopReason = 'tool_use';
  let upstreamStatus = 200;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url,'https://api.anthropic.com/v1/messages');
    const {messages, model, max_tokens, tool_choice} = JSON.parse(options.body);
    assert.equal(model, process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5');
    assert.equal(max_tokens,200);
    const data = JSON.parse(messages[0].content);
    assert.deepEqual(Object.keys(data).sort(),['candidates','mistakes']);
    assert.deepEqual(data.mistakes,[{view:'정면도',kind:'칸 누락'}]);
    assert.deepEqual(tool_choice,{type:'tool',name:'select_hint'});
    assert.deepEqual(data.candidates.map(candidate => candidate.number),[1,2,3]);
    return Response.json({stop_reason:stopReason,content:[
      {type:'text',text:'첫 줄 왼쪽 칸을 지워요.'},
      {type:'tool_use',name:'select_hint',input:{number:selection}}
    ]}, {status:upstreamStatus});
  });
  const ok = await post(answer);
  assert.equal(ok.status,200);
  const result = await ok.json();
  assert.deepEqual(result.wrongViews,['정면도','우측면도']);
  assert.equal(result.hint,'정면도를 다시 살펴봐요. 그 방향에서 보이는 바깥 테두리를 따라가며 빠뜨린 부분이 있는지 살펴볼까요?');
  for (selection of [0,5,'1']) {
    const response = await post(answer);
    assert.equal(response.status,502);
    assert.deepEqual(await response.json(),{error:'invalid_hint_selection'});
  }
  selection = 1;
  stopReason = 'max_tokens';
  assert.deepEqual(await (await post(answer)).json(),{error:'invalid_hint_selection'});
  upstreamStatus = 401;
  assert.deepEqual(await (await post(answer)).json(),{error:'claude_http_error',upstreamStatus:401});
});

function firstCandidate(t) {
  const key = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = crypto.randomUUID();
  t.after(() => {
    if (key === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = key;
  });
  t.mock.method(globalThis,'fetch', async () => Response.json({
    stop_reason:'tool_use', content:[{type:'tool_use',name:'select_hint',input:{number:1}}]
  }));
}

test('두 오답 도면을 순환하고 같은 도면으로 돌아와도 새 문장을 표시', async t => {
  firstCandidate(t);
  const cells = project(lessons[0].blocks);
  cells.front[26] = 0;
  cells.right[27] = 1;
  const shown = [], hints = new Set();
  for (const view of ['정면도','우측면도','정면도']) {
    const response = await post({problem:1,cells,progress:{turn:shown.length,shown}});
    assert.equal(response.status,200);
    const {wrongViews,id,hint} = await response.json();
    assert.deepEqual(wrongViews,['정면도','우측면도']);
    assert.ok(hint.startsWith(view));
    shown.push(id);
    hints.add(hint);
  }
  assert.equal(hints.size,3);
  assert.equal((await post({problem:1,cells,progress:{turn:0,shown}})).status,400);
});

test('한 도면에 세 문장 제공, 수정 후 순서만 초기화하고 본 문장은 제외', async t => {
  firstCandidate(t);
  const cells = project(lessons[0].blocks);
  cells.right[27] = 1;
  const shown = [], hints = new Set();
  for (let i=0; i<3; i++) {
    const response = await post({problem:1,cells,progress:{turn:i,shown}});
    const {wrongViews,id,hint} = await response.json();
    assert.deepEqual(wrongViews,['우측면도']);
    shown.push(id);
    hints.add(hint);
  }
  assert.equal(hints.size,3);

  cells.front[26] = 0;
  const first = await (await post({problem:1,cells})).json();
  cells.front[25] = 0;
  const afterEdit = await (await post({problem:1,cells,progress:{turn:0,shown:[first.id]}})).json();
  assert.ok(afterEdit.hint.startsWith('정면도'));
  assert.notEqual(afterEdit.hint,first.hint);
});

test('두 도면의 실수 종류가 같아도 관찰 질문을 반복하지 않음', async t => {
  firstCandidate(t);
  const cells = project(lessons[0].blocks);
  cells.front[0] = cells.right[0] = 1;
  const shown = [], questions = new Set();
  for (let turn=0; turn<3; turn++) {
    const {id,hint} = await (await post({problem:1,cells,progress:{turn,shown}})).json();
    shown.push(id);
    questions.add(hint.split('다시 살펴봐요. ')[1]);
  }
  assert.equal(questions.size,3);
});
