import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons, faces, project, hiddenProblems, projectHiddenEdges } from '../public/geometry.mjs';
import { newAttempt, grade } from '../public/hidden.mjs';
import { diagnose } from '../lib/hint-diagnosis.mjs';
const expected = [
 {top:'000010110',front:'000000110',right:'000000110'},
 {top:'000001111',front:'000101111',right:'000110110'},
 {top:'001001111',front:'000121111',right:'000101111'}
];
for(const [i,{blocks}] of lessons.entries()){
 test('단계 '+(i+1)+' 독립 기대값과 블록 배치',()=>{
   const projection=project(blocks);
   for(const [view,shape] of Object.entries(expected[i])){
     const rows=['000000','000000',...shape.match(/.{3}/g).map(row=>'0'+row+'00'),'000000'];
     assert.equal(projection[view].join(''),rows.join(''));
   }
   const wedges=blocks.filter(b=>b.kind==='wedge');
   assert.ok(i===2?wedges.length>=1 && wedges.length<=2:wedges.length===0);
   assert.equal(new Set(wedges.map(b=>b.slope[0])).size,i===2?1:0);
   for(const b of blocks){
     if(b.z)assert.ok(blocks.some(c=>c.kind==='cube' && c.x===b.x && c.y===b.y && c.z===b.z-1));
     if(b.kind==='wedge')assert.ok(!blocks.some(c=>c.x===b.x && c.y===b.y && c.z>b.z));
   }
   // Rasterize face interiors in paint order and count pixels owned by each block.
   const pixels=new Map();
   for(const {block,pts} of faces(blocks)){
     const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
     for(let x=Math.floor(Math.min(...xs));x<Math.max(...xs);x++)
       for(let y=Math.floor(Math.min(...ys));y<Math.max(...ys);y++){
         if(pts.every(([a,b],j)=>{const [c,d]=pts[(j+1)%pts.length];return (c-a)*(y+.5-b)-(d-b)*(x+.5-a)>=0;}))
           pixels.set(x+','+y,block);
       }
   }
   for(const b of blocks)assert.ok([...pixels.values()].filter(p=>p===b).length>50,'가려진 블록 '+JSON.stringify(b));
 });
}
test('네 경사 방향과 시선 방향의 합집합',()=>{
 for(const [slope,front,right] of [['x-',2,1],['x+',3,1],['y-',1,2],['y+',1,3]]){
   const b={x:0,y:0,z:0,kind:'wedge',slope};
   const p=project([b]);assert.deepEqual([p.top[25],p.front[25],p.right[25]],[1,front,right]);
   const other={...b,kind:'cube',x:slope[0]==='y'?1:0,y:slope[0]==='x'?1:0};
   for(const blocks of [[b,other],[other,b]])assert.equal(project(blocks)[slope[0]==='x'?'front':'right'][25],1);
 }
});

const noEdges = () => ({front:new Set(),top:new Set(),right:new Set()});
const stepLine = ['h/4/1','h/4/2'];
const expectedHidden = [
  {...noEdges(),front:new Set(stepLine)},
  {...noEdges(),right:new Set(stepLine)},
  {...noEdges(),front:new Set(['h/4/1','v/3/2']),right:new Set(['h/4/2','v/3/2'])}
];
for (const [i,problem] of hiddenProblems.entries()) {
  test(problem.title+' 숨은선 위치와 순서 독립성',()=>{
    assert.ok(problem.blocks.every(b=>b.kind==='cube'));
    assert.deepEqual(projectHiddenEdges(problem.blocks),expectedHidden[i]);
    assert.deepEqual(projectHiddenEdges([...problem.blocks].reverse()),expectedHidden[i]);
  });
}
test('직육면체의 내부 이음매를 제외하고, 겹친 모서리는 보이는 선이 우선',()=>{
  const blocks=[];
  for(let x=0;x<2;x++)for(let y=0;y<3;y++)for(let z=0;z<2;z++)blocks.push({x,y,z,kind:'cube'});
  assert.deepEqual(projectHiddenEdges(blocks),noEdges());
  // Two low shelves flank a tall middle row. The near shelf covers the far edge.
  const shelves=blocks.filter(b=>b.y===1 || b.z===0);
  assert.deepEqual(projectHiddenEdges(shelves).front,new Set());
});
test('외형과 숨은선 공동 채점 및 문제별 답 분리',()=>{
  const a=newAttempt(hiddenProblems[0]), b=newAttempt(hiddenProblems[1]);
  a.cells=project(hiddenProblems[0].blocks);
  grade(a);
  assert.deepEqual(a.verdicts,{top:true,front:false,right:true});
  a.edges.front=new Set(stepLine);
  a.edges.front.add('v/3/2');grade(a);
  assert.equal(a.verdicts.front,false);
  a.edges.front.delete('v/3/2');grade(a);
  assert.equal(a.verdicts.front,true);
  a.cells.front[0]=1;grade(a);
  assert.equal(a.verdicts.front,false);
  assert.deepEqual(b.edges,noEdges());
  assert.deepEqual(b.verdicts,{});
});

test('여섯 문제의 정답과 평면도 칸 누락·초과 진단', () => {
  for (const [index, {blocks}] of [...lessons, ...hiddenProblems].entries()) {
    const cells = project(blocks);
    const edges = projectHiddenEdges(blocks);
    const answer = {problem:index+1, cells, edges};
    assert.deepEqual(diagnose(answer), []);
    cells.top[cells.top.indexOf(1)] = 0;
    assert.deepEqual(diagnose(answer), [{view:'평면도',kind:'칸 누락'}]);
    cells.top[0] = 1;
    assert.deepEqual(new Set(diagnose(answer).map(item => item.kind)), new Set(['칸 초과','칸 누락']));
  }
});

test('낮은 윤곽, 윤곽 아래 빈칸, 빗면 모양과 방향 구분', () => {
  const cells = project(lessons[2].blocks);
  const answer = {problem:3, cells};
  for (const [index, state, kind] of [[19,0,'높이 부족'], [25,0,'칸 누락'], [20,1,'칸 모양'], [20,3,'빗면 방향']]) {
    const original = cells.front[index];
    cells.front[index] = state;
    assert.deepEqual(diagnose(answer), [{view:'정면도',kind}]);
    cells.front[index] = original;
  }
});

test('숨은선 실수는 해당 도면과 실수 종류만 반환', () => {
  for (const [index, {blocks}] of hiddenProblems.entries()) {
    const edges = projectHiddenEdges(blocks);
    const answer = {problem:4+index, cells:project(blocks), edges};
    const view = index === 1 ? 'right' : 'front';
    const name = index === 1 ? '우측면도' : '정면도';
    edges[view].clear();
    edges[view].add('v/0/1');
    assert.deepEqual(diagnose(answer), [{view:name,kind:'숨은선 누락'}, {view:name,kind:'숨은선 초과'}]);
  }
});
