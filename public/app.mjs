import {N,start,standard,views,states,paths,blank,lessons,drawing,project} from './geometry.mjs';
const $=s=>document.querySelector(s);
const answers=lessons.map(()=>blank()), keys=lessons.map(l=>project(l.blocks));
const verdicts=lessons.map(()=>({}));
let stage=0, finished=false;
function tile(state){
  return '<svg aria-hidden="true" viewBox="0 0 1 1"><path fill="currentColor" d="'+paths[state]+'"/></svg>';
}
function cycle(){
  return [...states,states[0]].map((s,i)=>'<span><i>'+tile(i%6)+'</i>'+['빈칸','전체','왼쪽 아래','오른쪽 아래','왼쪽 위','오른쪽 위','빈칸'][i]+'</span>').join('<b aria-hidden="true">›</b>');
}
const startIndex=start.row*N+start.col;
function cellLabel(name,i,state){
  return name+' '+(1+Math.floor(i/N))+'행 '+(1+i%N)+'열 '+(i===startIndex?'시작 ':'')+states[state];
}
function boards(data,interactive=false){
  return '<div class="boards">'+Object.entries(views).map(([v,name])=>{
    const cells=data[v].map((s,i)=>{
      const marker=i===startIndex?'<span class="startMark" aria-hidden="true">시작</span>':'';
      const content=tile(s)+marker;
      if(!interactive)return '<i>'+content+'</i>';
      return '<button type="button" data-view="'+v+'" data-cell="'+i+'" aria-label="'+cellLabel(name,i,s)+'">'+content+'</button>';
    }).join('');
    return '<div class="board '+v+'"><strong>'+name+'</strong><div class="grid">'+cells+'</div><small data-status="'+v+'"></small></div>';
  }).join('')+'</div>';
}
function status(){
  for(const v of Object.keys(views)){
    const el=$('[data-status="'+v+'"]'), val=verdicts[stage][v];
    el.textContent=val===true?'✓ 맞음':val===false?'다시 확인':'';
    el.className=val===false?'wrong':'';
  }
  $('#next').disabled=!Object.keys(views).every(v=>verdicts[stage][v]===true);
}
function showActivity(){
  const l=lessons[stage];
  $('#progress').innerHTML=lessons.map((l,i)=>'<div class="step '+(i===stage?'current':i<stage?'done':'')+'" '+(i===stage?'aria-current="step"':'')+'><b>'+String(i+1).padStart(2,'0')+'</b><span>'+l.title+'</span></div>').join('');
  $('#activity').innerHTML='<article class="model card"><div class="cardTitle"><span class="tag">단계 '+(stage+1)+'</span><h2>'+l.title+'</h2></div><div class="modelArt">'+drawing(l.blocks,l.title)+'</div><h3>입체 관찰</h3><p>화살표 쪽에서 바라본 모양이 정면도예요. 모눈 한 칸은 블록 한 개의 폭(5mm)이에요.</p></article><article class="draft card"><h2>정투상도 작성</h2><p>‘시작’ 칸에 도형의 왼쪽 아래 칸을 맞춰 칠하세요. 면 사이의 선은 생략해요.</p>'+boards(answers[stage],true)+'<div class="actions"><button class="primary" id="check">정답 확인</button><button class="secondary" id="next" disabled>'+(stage===2?'결과지 작성':'다음 단계')+'</button></div><div class="sr" aria-live="polite" id="feedback"></div></article>';
  status();
}
$('#activity').onclick=e=>{
  const cell=e.target.closest('button[data-cell]');
  if(cell){
    const v=cell.dataset.view,i=Number(cell.dataset.cell),row=answers[stage][v];
    row[i]=(row[i]+1)%(stage===2?6:2);
    cell.querySelector('path').setAttribute('d',paths[row[i]]);
    cell.setAttribute('aria-label',cellLabel(views[v],i,row[i]));
    delete verdicts[stage][v]; status();
  }else if(e.target.id==='check'){
    for(const v of Object.keys(views))verdicts[stage][v]=answers[stage][v].every((s,i)=>s===keys[stage][v][i]);
    status();
    $('#feedback').textContent=Object.keys(views).map(v=>views[v]+' '+(verdicts[stage][v]?'맞음':'다시 확인')).join(', ');
  }else if(e.target.id==='next' && !$('#next').disabled){
    if(stage===1){$('#tutorial').showModal();}
    else if(stage===0){stage++; showActivity();$('#progress').scrollIntoView();}
    else{finished=true;tab(false);$('#student input').focus();}
  }
};
$('#tutorial .cycle').innerHTML=cycle();
$('#start3').onclick=()=>{$('#tutorial').close();stage=2;showActivity();$('#progress').scrollIntoView();};
function tab(guide){
  $('#guide').hidden=!guide; $('#workspace').hidden=guide||finished; $('#finish').hidden=guide||!finished;
  $('#workTab').setAttribute('aria-pressed',String(!guide));$('#guideTab').setAttribute('aria-pressed',String(guide));
}
$('#workTab').onclick=()=>tab(false);$('#guideTab').onclick=()=>tab(true);
function materials(){
  return '<h2>제3각법으로 입체 읽기</h2><h3>학습 목표</h3><p>'+standard+'</p><h3>왜 세 방향에서 볼까요?</h3><div class="examples">'+[lessons[0].blocks.slice(0,2),lessons[0].blocks].map((b,i)=>'<figure>'+drawing(b,'비교 입체 '+(i+1))+'<figcaption>입체 '+(i+1)+'</figcaption></figure>').join('')+'</div><p>두 입체의 정면은 모두 가로 두 칸입니다. 뒤에 블록이 있는지 알려 주려면 어느 방향에서 본 도면이 더 필요할까요?</p><h3>도면의 위치와 칠하는 법</h3><ol><li>화살표 방향에서 본 정면도를 왼쪽 아래에 그립니다.</li><li>위에서 본 평면도는 정면도 위에 둡니다. 앞쪽 줄이 평면도의 맨 아래 줄입니다.</li><li>오른쪽에서 본 우측면도는 정면도 오른쪽에 둡니다. 앞쪽이 우측면도의 왼쪽입니다.</li><li>각 모눈의 ‘시작’ 칸에 도형의 왼쪽 아래 칸을 맞춥니다. 한 칸은 5mm입니다. 겹친 부분은 한 번만 칠하고, 빗면은 그 방향에서 보이는 외형만 칠합니다.</li></ol><h3>45분 수업 순서</h3><p>입체 비교 5분 · 작성법 7분 · ㄴ자 블록 7분 · 두 층 계단 9분 · 빗면 지붕 12분 · 정리와 제출 5분</p><h3>마무리 질문</h3><p>빗면이 삼각형으로 보인 도면은 무엇인가요? 같은 빗면을 위에서 보면 어떤 모양인가요?</p>';
}
$('#guide').innerHTML=materials();
function page(title,body){
  return '<section class="sheet"><div class="printSchool">청주여자중학교 · 2학년 기술·가정</div><h1>'+title+'</h1>'+body+'</section>';
}
function worksheet(l,i){
  return page('활동지 '+(i+1)+' · '+l.title,'<p>'+standard+'</p><p>이름 __________________　학번 __________________</p><p>정면 화살표를 보고 각 도면의 ‘시작’ 칸에 도형의 왼쪽 아래 칸을 맞춰 칠하세요. 모눈 한 칸은 5mm입니다.</p>'+drawing(l.blocks,l.title)+(i===2?'<div class="cycle">'+cycle()+'</div>':'')+boards(blank()));
}
async function printPages(html){
  $('#printout').innerHTML=html;
  await document.fonts.ready;window.print();
}
$('#teacher').onclick=()=>printPages(page('세 방향에서 본 입체',materials())+lessons.map(worksheet).join(''));
$('#student').onsubmit=e=>{
  e.preventDefault();
  const form=e.currentTarget;
  for(const input of form.querySelectorAll('input')){if(!input.value.trim()){input.value='';input.reportValidity();return;}}
  const result=lessons.map((l,i)=>'<article class="printRow"><div><h3>단계 '+(i+1)+' · '+l.title+'</h3>'+drawing(l.blocks,l.title)+'</div>'+boards(answers[i])+'</article>').join('');
  const html=page('세 방향에서 본 입체 · 결과지','<p>'+standard+'</p><p class="identity"></p>'+result);
  const tmp=document.createElement('div');tmp.innerHTML=html;
  tmp.querySelector('.identity').textContent='이름　'+form.elements.studentName.value.trim()+'　　 학번　'+form.elements.studentId.value.trim();
  printPages(tmp.innerHTML);
};
showActivity();
