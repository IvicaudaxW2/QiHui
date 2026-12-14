// Original SVG chess set, drawn on a 48-unit grid.
const shapes = {
  r: '<path d="M10 8h7v7h4V8h6v7h4V8h7v12l-5 4 2 13H13l2-13-5-4Z"/><path d="M12 21h24M16 25h16"/>',
  p: '<path d="M13 37q1-6 7-11v-3a9 9 0 1 1 8 0v3q6 5 7 11Z"/><path d="M17 25h14" stroke-width="3"/>',
  b: '<path d="M14 37q6-5 5-9Q6 21 24 7q18 14 5 21-1 4 5 9Z"/><path d="M17 28h14M28 11l-6 9"/><circle cx="24" cy="6" r="2.6"/>',
  k: '<path d="M24 3v11m-5-7h10" stroke-width="3.3"/><path d="M15 38v-9C-1 12 15 10 20 17Q24 6 28 17C35 9 49 14 33 29v9Z"/><path d="M15 29q9-4 18 0M15 33q9-4 18 0M24 26v-5"/>',
  q: '<path d="M14 37 8 14l10 9 6-14 6 14 10-9-6 23Z"/><path d="M13 30q11-4 22 0M14 34q10-4 20 0"/><circle cx="8" cy="12" r="3"/><circle cx="24" cy="7" r="3"/><circle cx="40" cy="12" r="3"/>',
  n: '<path d="M12 38q0-5 8-11l4-7-10 7-6-4 6-10 5-3 1-6 6 5q15 2 12 29Z"/><circle cx="18" cy="16" r="1.7" fill="currentColor" stroke="none"/><path d="M29 15q6 6 4 17"/>',
}
export function piece(t, w) {
  return (
    '<i class="pieceGround" aria-hidden="true"></i><svg aria-hidden="true" viewBox="0 0 48 48" fill="' +
    (w ? '#fffef7' : '#24354a') +
    '" color="' +
    (w ? '#182a36' : '#fff') +
    '" stroke="#162536" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' +
    shapes[t] +
    '<path d="M12 37h24l3 4v1.4q0 .9-1 .9H10q-1 0-1-.9V41Z" fill="' +
    (w ? '#bdc9c8' : '#122338') +
    '" stroke-width="1.65"/><path d="M12 36.5h24l3 4.25H9Z" stroke-width="1.65"/><path d="M13.6 38.3h19.8" stroke="' +
    (w ? '#fff' : '#61768d') +
    '" stroke-width="1.18"/></svg>'
  )
}
