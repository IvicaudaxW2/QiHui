// Original QiHui pieces. Keep the 48-unit viewBox and shared footing for movement and mate animation.
const shapes = {
  r: '<path d="M10 19v-8q0-3 3-3h2q2.5 0 2.5 2.5v3a1.5 1.5 0 0 0 3 0v-3Q20.5 8 23 8h2q2.5 0 2.5 2.5v3a1.5 1.5 0 0 0 3 0v-3Q30.5 8 33 8h2q3 0 3 3v8c0 3-5 4-5 8q0 5 2.5 10h-23Q15 32 15 27c0-4-5-5-5-8Z"/><path d="M11 21h26M16 25h16"/>',
  p: '<path d="M12.5 37c0-6 7-7.5 7-12v-1a9.5 9.5 0 1 1 9 0v1c0 4.5 7 6 7 12Z"/><path d="M17.5 25.5h13" stroke-width="3"/>',
  b: '<path d="M13.5 37c0-3.5 5.5-5.5 5.5-9C9 23 13 14 21 8.5q3-2 6 0C35 14 39 23 29 28c0 3.5 5.5 5.5 5.5 9Z"/><path d="M17 28h14M29 11l-6 9" stroke-width="2.5"/><circle cx="24" cy="6.5" r="3.1"/>',
  k: '<path d="M24 3.5V14m-5-6.5h10" stroke-width="3.6"/><path d="M13 37c4-8-4-10-4-17 0-7.5 8-9 11-3.5 1.5-5 6.5-5 8 0C31 11 39 12.5 39 20c0 7-8 9-4 17Z"/><path d="M14.4 29Q24 25 33.6 29M14.5 33Q24 30 33.5 33M24 26v-5"/>',
  q: '<path d="M13 37q.7-5-1.6-11L8 13l8.4 7.7q2 1.9 3.1-.8L24 8l4.5 11.9q1.1 2.7 3.1.8L40 13l-3.4 13Q34.3 32 35 37Z"/><path d="M13.5 30q10.5-4 21 0M14 34q10-3.7 20 0"/><circle cx="9" cy="12.5" r="3.5"/><circle cx="24" cy="8" r="3.7"/><circle cx="39" cy="12.5" r="3.5"/>',
  n: '<path d="M11.5 37c.5-5.5 5.5-7.6 9-10.7q2.3-2 3.2-5.7l-7.4 5a5.1 5.1 0 0 1-7.4-6.7l4-6q1.9-2.7 5.3-3.5l.8-3.7q.5-2.1 2.6-.9l5.2 4C36 10.3 40.2 20.7 37 37Z"/><circle cx="18" cy="15.7" r="1.8" fill="currentColor" stroke="none"/><path d="M29.5 15.5q6.3 6.2 3.1 16" fill="none"/>',
}

export function piece(t, w) {
  return (
    '<i class="pieceGround" aria-hidden="true"></i><svg aria-hidden="true" viewBox="0 0 48 48" fill="' +
    (w ? '#fffef7' : '#24354a') +
    '" color="' +
    (w ? '#182a36' : '#fff') +
    '" stroke="#162536" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' +
    shapes[t] +
    '<rect x="9" y="36.5" width="30" height="7" rx="3.5" fill="' +
    (w ? '#bdc9c8' : '#122338') +
    '" stroke-width="1.7"/><rect x="9.5" y="36" width="29" height="5.6" rx="2.8" stroke-width="1.6"/>' +
    '<path d="M13.6 38.3h19.8" stroke="' +
    (w ? '#fff' : '#61768d') +
    '" stroke-width="1.18"/></svg>'
  )
}
