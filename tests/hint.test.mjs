import assert from 'node:assert/strict';
import test from 'node:test';
import handler from '../api/hint.js';
import {blank, lessons, project} from '../public/geometry.mjs';

const send = (body, headers = {}) => handler.fetch(new Request('https://school.example/api/hint', {
  method:'POST', headers:{'content-type':'application/json', ...headers}, body
}));
const post = answer => send(JSON.stringify(answer));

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
  let selection = 3;
  let stopReason = 'tool_use';
  let upstreamStatus = 200;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url,'https://api.anthropic.com/v1/messages');
    const {messages, model, max_tokens, tool_choice} = JSON.parse(options.body);
    assert.equal(model, process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5');
    assert.equal(max_tokens,200);
    const data = JSON.parse(messages[0].content);
    assert.deepEqual(Object.keys(data).sort(),['candidates','mistakes']);
    assert.deepEqual(data.mistakes,[{view:'정면도',kind:'칸 누락'}, {view:'우측면도',kind:'칸 초과'}]);
    assert.deepEqual(tool_choice,{type:'tool',name:'select_hint'});
    assert.deepEqual(data.candidates.map(candidate => candidate.number),[1,2,3,4]);
    return Response.json({stop_reason:stopReason,content:[
      {type:'text',text:'첫 줄 왼쪽 칸을 지워요.'},
      {type:'tool_use',name:'select_hint',input:{number:selection}}
    ]}, {status:upstreamStatus});
  });
  const ok = await post(answer);
  assert.equal(ok.status,200);
  assert.deepEqual(await ok.json(),{hint:'우측면도를 다시 살펴봐요. 그 방향에서 볼 때 블록이 없는 곳까지 칠하지 않았는지 살펴볼까요?'});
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
