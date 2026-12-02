export const standard = '[9기가03-08] 설계의 가치와 필요성을 인식하고, 제도의 기본 통칙에 따라 도면을 작성한다.';
export const N = 6;
export const start = {row: N - 2, col: 1};
export const views = { top: '평면도', front: '정면도', right: '우측면도' };
export const states = ['빈칸','전체','왼쪽 아래 삼각형','오른쪽 아래 삼각형','왼쪽 위 삼각형','오른쪽 위 삼각형'];
export const paths = ['', 'M0 0H1V1H0Z','M0 0V1H1Z','M1 0V1H0Z','M0 0H1L0 1Z','M0 0H1V1Z'];
const cube = (x,y,z=0) => ({x,y,z,kind:'cube'});
export const lessons = [
  {title:'ㄴ자 블록', blocks:[cube(0,0),cube(1,0),cube(1,1)]},
  {title:'두 층 계단', blocks:[cube(0,0),cube(0,0,1),cube(1,0),cube(2,0),cube(2,1),cube(2,1,1)]},
  {title:'빗면 지붕', blocks:[cube(0,0),cube(0,0,1),cube(1,0),{x:1,y:0,z:1,kind:'wedge',slope:'x-'},cube(2,0),cube(2,1),cube(2,2),cube(2,2,1)]}
];
export const blank = () => Object.fromEntries(Object.keys(views).map(v=>[v,Array(N*N).fill(0)]));
export function height(b,x,y) {
  if(b.kind==='cube') return 1;
  return {'x+':x,'x-':1-x,'y+':y,'y-':1-y}[b.slope];
}
// Orthographic occupancy of a unit footprint with a linear top.
// Along the viewing ray the maximum of the two endpoint heights is exact.
export function project(blocks) {
  const result=blank();
  for(const b of blocks) {
    for(const view of Object.keys(views)) {
      const col=start.col+(view==='right'?b.y:b.x);
      const row=start.row-(view==='top'?b.y:b.z);
      let state=1;
      if(view!=='top'){
        const edge=h=>view==='front'?Math.max(height(b,h,0),height(b,h,1)):Math.max(height(b,0,h),height(b,1,h));
        state=edge(0)===edge(1)?1:edge(0)>edge(1)?2:3;
      }
      const i=row*N+col, prev=result[view][i];
      result[view][i]=prev && prev!==state?1:state;
    }
  }
  return result;
}
const run = 32;
const edge = 2 * run / Math.sqrt(3);
const blockMM = 5;
const iso = ([x,y,z]) => [(x+y)*run, ((x-y)/2-z)*edge];
export function faces(blocks) {
  const out=[];
  for(const b of [...blocks].sort((a,b)=>(a.x-a.y+a.z)-(b.x-b.y+b.z))){
    const point=(u,v,top)=>iso([b.x+u,b.y+v,b.z+(top?height(b,u,v):0)]);
    const face=(type,vertices)=>{
      const pts=vertices.map(([u,v,t])=>point(u,v,t));
      const area=pts.reduce((s,[x,y],i)=>{const [a,c]=pts[(i+1)%pts.length];return s+x*c-a*y},0);
      if(area>0.01)out.push({block:b,type,pts});
    };
    face('front',[[0,0,1],[1,0,1],[1,0,0],[0,0,0]]);
    face('right',[[1,0,1],[1,1,1],[1,1,0],[1,0,0]]);
    face('top',[[0,0,1],[0,1,1],[1,1,1],[1,0,1]]);
  }
  return out;
}
// Each drawing can appear more than once on the same screen or printed page.
let drawingId = 0;
function dimension(from, to, offset, angle, length, labelY, arrowId) {
  const move = ([x,y]) => [x+offset[0], y+offset[1]];
  const a = move(from), b = move(to);
  const middle = [(a[0]+b[0])/2, (a[1]+b[1])/2];
  return `<g stroke="#193953" fill="none">
    <path d="M${from}L${a} M${to}L${b}" stroke-width="1"/>
    <path d="M${a}L${b}" stroke-width="1.6" marker-start="url(#${arrowId})" marker-end="url(#${arrowId})"/>
    <text transform="translate(${middle}) rotate(${angle})" y="${labelY}" text-anchor="middle"
      font-size="20" fill="#193953" stroke="white" stroke-width="4" paint-order="stroke">${length*blockMM}mm</text>
  </g>`;
}
export function drawing(blocks,label){
  const polygons = faces(blocks);
  const bounds = axis => [
    Math.min(...blocks.map(b=>b[axis])),
    Math.max(...blocks.map(b=>b[axis]+1))
  ];
  const [left,right] = bounds('x'), [front,back] = bounds('y'), [bottom,top] = bounds('z');
  const width = right-left, depth = back-front, height = top-bottom;
  const nearLeft = iso([left,front,bottom]), nearRight = iso([right,front,bottom]);
  const farRight = iso([right,back,bottom]), upperRight = iso([right,back,top]);
  const id = ++drawingId, gridId = 'iso-grid-'+id, arrowId = 'iso-arrow-'+id;
  const dimensions = [
    dimension(nearLeft,nearRight,[0,25],30,width,20,arrowId),
    dimension(nearRight,farRight,[0,25],-30,depth,20,arrowId),
    dimension(farRight,upperRight,[22,0],-90,height,20,arrowId)
  ].join('');
  const colors={front:'#83a6c0',right:'#486d8a',top:'#d8e6ef'};
  const shape = polygons.map(f=>`<polygon points="${f.pts.map(p=>p.join(',')).join(' ')}" fill="${colors[f.type]}" stroke="#193953" stroke-width="1.3" stroke-linejoin="round"/>`).join('');
  const centerX = (Math.min(-42,nearLeft[0])+farRight[0]+48)/2;
  const centerY = (Math.min(...polygons.flatMap(f=>f.pts.map(p=>p[1])))+Math.max(45,nearRight[1]+55))/2;
  return `<svg class="iso" role="img" aria-label="${label} 등각투상도. 가로 ${width*blockMM}mm, 깊이 ${depth*blockMM}mm, 높이 ${height*blockMM}mm. 정면 화살표는 왼쪽 아래에서 오른쪽 위를 향합니다.">
    <defs>
      <pattern id="${gridId}" patternUnits="userSpaceOnUse" width="${2*run}" height="${edge}">
        <path d="M0 0L${2*run} ${edge} M0 ${edge}L${2*run} 0 M0 0V${edge} M${run} 0V${edge} M${2*run} 0V${edge}" fill="none" stroke="var(--grid-line)" stroke-width="1.6"/>
      </pattern>
      <marker id="${arrowId}" viewBox="0 0 7 6" refX="7" refY="3" markerWidth="7" markerHeight="6" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
        <path d="M0 0L7 3L0 6Z" fill="#193953"/>
      </marker>
    </defs>
    <svg x="50%" y="50%" width="${blockMM}mm" height="${blockMM}mm" viewBox="0 0 ${edge} ${edge}" overflow="visible">
      <g transform="translate(${-centerX} ${-centerY})">
        <rect x="-2000" y="-2000" width="4000" height="4000" fill="url(#${gridId})"/>
        ${shape}${dimensions}
        <path d="M-25 29L4 12 M-6 13L4 12L0 22" fill="none" stroke="#193953" stroke-width="3"/><text x="-36" y="44" font-size="10" font-weight="700" fill="#193953">정면</text>
      </g>
    </svg>
  </svg>`;
}
