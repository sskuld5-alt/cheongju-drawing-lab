import { N, lessons, hiddenProblems, project, projectHiddenEdges, views } from '../public/geometry.mjs';

const problems = [...lessons, ...hiddenProblems];
const viewNames = Object.keys(views);

function hasFields(value, fields) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === fields.length && fields.every(key => Object.hasOwn(value, key));
}

function validEdge(key) {
  if (typeof key !== 'string' || !/^[hv]\/\d\/\d$/.test(key) || key.length !== 5) return false;
  const [axis, row, col] = key.split('/');
  return row < N && col < N && (axis === 'h' ? row > 0 : col > 0);
}

export function validAnswer(answer) {
  const id = answer?.problem;
  if (!Number.isInteger(id) || id < 1 || id > problems.length) return false;
  const hidden = id > lessons.length;
  const fields = hidden ? ['problem','cells','edges'] : ['problem','cells'];
  if (Object.hasOwn(answer, 'progress')) {
    fields.push('progress');
    const progress = answer.progress;
    if (!hasFields(progress, ['turn','shown'])) return false;
    const {turn, shown} = progress;
    if (!Array.isArray(shown) || shown.length > 2 || !shown.every(Number.isSafeInteger)
      || shown.some(id => id < 0 || id >= 21) || new Set(shown).size !== shown.length
      || !Number.isInteger(turn) || turn < 0 || turn > shown.length) return false;
  }
  if (!hasFields(answer, fields)) return false;
  if (!hasFields(answer.cells, viewNames) || (hidden && !hasFields(answer.edges, viewNames))) return false;
  return viewNames.every(view => {
    const cells = answer.cells[view];
    if (!Array.isArray(cells) || cells.length !== N*N || !cells.every(state =>
      Number.isInteger(state) && state >= 0 && state <= (id === 3 ? 5 : 1))) return false;
    if (!hidden) return true;
    const edges = answer.edges[view];
    return Array.isArray(edges) && edges.length <= 2*N*(N-1)
      && edges.every(validEdge) && new Set(edges).size === edges.length;
  });
}

export function diagnose({problem, cells, edges}) {
  const blocks = problems[problem-1].blocks;
  const target = project(blocks);
  const lines = problem > lessons.length ? projectHiddenEdges(blocks) : null;
  const mistakes = [];
  for (const view of viewNames) {
    const kinds = new Set();
    for (let col = 0; col < N; col++) {
      let seenFill = false;
      const occupiedColumn = cells[view].some((value, i) => i % N === col && value !== 0);
      for (let i = col; i < N*N; i += N) {
        const actual = cells[view][i], wanted = target[view][i];
        if (actual !== wanted) {
          if (!wanted) kinds.add('칸 초과');
          else if (!actual) kinds.add(view !== 'top' && occupiedColumn && !seenFill ? '높이 부족' : '칸 누락');
          else kinds.add(actual > 1 && wanted > 1 ? '빗면 방향' : '칸 모양');
        }
        if (actual) seenFill = true;
      }
    }
    if (lines) {
      const actual = new Set(edges[view]);
      if ([...lines[view]].some(line => !actual.has(line))) kinds.add('숨은선 누락');
      if ([...actual].some(line => !lines[view].has(line))) kinds.add('숨은선 초과');
    }
    for (const kind of kinds) mistakes.push({view: views[view], kind});
  }
  return mistakes;
}
