import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons, faces, project } from '../public/geometry.mjs';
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
