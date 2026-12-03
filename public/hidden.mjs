import {N, views, blank, project, projectHiddenEdges} from './geometry.mjs';

export function newAttempt(problem) {
  return {
    cells: blank(),
    edges: Object.fromEntries(Object.keys(views).map(v => [v,new Set()])),
    targetCells: project(problem.blocks),
    targetEdges: projectHiddenEdges(problem.blocks),
    verdicts: {}
  };
}

export function grade(attempt) {
  for (const v of Object.keys(views)) {
    const actual = attempt.edges[v], target = attempt.targetEdges[v];
    attempt.verdicts[v] = attempt.cells[v].every((s,i) => s === attempt.targetCells[v][i])
      && actual.size === target.size && [...actual].every(key => target.has(key));
  }
}

export function heightTable(blocks) {
  const rows = ['앞줄','뒷줄'].map((name,y) => {
    const cells = [0,1].map(x => '<td>'+blocks.filter(b => b.x===x && b.y===y).length+'개</td>');
    return '<tr><th scope="row">'+name+'</th>'+cells.join('')+'</tr>';
  });
  return '<table class="heights"><caption>자리에 쌓은 블록 수</caption><thead><tr><td></td><th>왼쪽</th><th>오른쪽</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>';
}

export function edgeLayer(attempt,view,editable=false,feedback=false) {
  const selected = attempt.edges[view], target = attempt.targetEdges[view];
  const checked = feedback && attempt.verdicts[view] === false;
  const lines = [], hitLayers = [];
  for (const axis of ['h','v']) {
    const horizontal = axis === 'h';
    const buttons = [];
    for (let r=horizontal?1:0; r<N; r++) for (let c=horizontal?0:1; c<N; c++) {
      const key = [axis,r,c].join('/');
      const on = selected.has(key);
      const missing = checked && !on && target.has(key);
      const extra = checked && on && !target.has(key);
      const x = c + (horizontal ? .5 : 0), y = r + (horizontal ? 0 : .5);
      if (on || missing) {
        const d = 'M'+c+' '+r+(horizontal?'h1':'v1');
        const mark = missing ? '+' : extra ? '×' : '';
        lines.push('<g class="'+(mark?'edgeError':'')+'"><path class="edgeHalo" d="'+d+'"/><path class="edgeDash" d="'+d+'"/>'+
          (mark?'<text x="'+(x+.12)+'" y="'+(y-.08)+'">'+mark+'</text>':'')+'</g>');
      }
      if (editable) {
        const label = views[view]+' '+(r+1)+'행 '+(c+1)+'열 '+(horizontal?'위쪽':'왼쪽')+' 선';
        buttons.push('<button class="edgeHit" data-edge="'+key+'" aria-label="'+label+'" aria-pressed="'+on+'"></button>');
      }
    }
    if (editable) hitLayers.push('<div class="edgeHits '+axis+'">'+buttons.join('')+'</div>');
  }
  return '<svg class="edgeLayer" aria-hidden="true" viewBox="0 0 '+N+' '+N+'">'+lines.join('')+'</svg>'+hitLayers.join('');
}
