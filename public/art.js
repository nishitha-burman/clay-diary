const lines = {
  plus:'M12 4v16M4 12h16', close:'M5 5l14 14M19 5 5 19', back:'M20 12H4m7-7-7 7 7 7',
  next:'m9 6 6 6-6 6', down:'m6 9 6 6 6-6', up:'m6 15 6-6 6 6', check:'m4 12 5 5L20 6',
  camera:'M8 6l2-3h5l2 3h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0M18 9h.1',
  gallery:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Zm-2 14 6-6 5 5 3-3 4 4M16 8h.1',
  filter:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  pencil:'m15 5 4 4M4 16 17 3q3-1 4 4L8 20l-5 1Z', trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 10h18M8 3v4m8-4v4',
  book:'M4 18V5q0-2 3-2h13v14H7q-5 0-2 4h15M8 3v14m6-10q-5 6 0 6t0-6Z',
  heart:'M12 21C-8 10 6-3 12 7 19-3 31 10 12 21Z',
  download:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
  upload:'M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5',
  undo:'M4 11q7-9 14-3c5 5 0 13-8 11M4 4v7h7',
  settings:'m10 2 4 0 .6 2.6 2.2 1.3 2.6-.7 2 3.6-1.9 2v2.5l1.9 2-2 3.5-2.6-.7-2.2 1.3L14 22h-4l-.6-2.6-2.2-1.3-2.6.7-2-3.5 1.9-2v-2.5l-1.9-2 2-3.6 2.6.7 2.2-1.3ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  arrow:'M3 12h17m-6-6 6 6-6 6', copy:'M9 9h12v12H9ZM15 6V3H3v12h3',
  spark:'M12 2q1 9 9 10-8 1-9 10-1-9-9-10 8-1 9-10Z',
  curl:'M1 19q24 3 19-9C15-1 3 8 8 13q5 4 6-2'
}
export function icon(name,size=21) {
  return '<svg class="icon ico-'+name+'" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+lines[name]+'"/></svg>'
}
const pots = [
  '<path fill="#ffa576" d="M14 6Q9 7 14 12L13 17Q-1 25 10 35q11 4 21 0 10-11-4-19l-1-5q6-6-3-6Z"/><path d="M14 11q7 2 13-1M9 23q10 5 22 0M10 29q11 5 20 0"/><path stroke="#fff6cd" stroke-width="3" d="m17 16-4 4"/>',
  '<path fill="#83d5c0" d="M6 13C4 2 36 3 34 14Q33 36 26 36H14Q8 35 6 13Z"/><path fill="#a2e8d8" d="M34 14q8-2 4 8l-6 3Z"/><ellipse cx="20" cy="11" rx="14" ry="5" fill="#52aaa4"/><path fill="#fff6cb" d="M21 17q1 7 7 8-6 1-7 7-2-6-8-7 7-2 8-8Z"/>',
  '<g class="shard"><path fill="#ffbc94" d="M5 16l13 3-4 6 6 1-6 8Q4 29 5 16Z"/><path d="M6 21l6 2"/></g><g class="shard"><path fill="#ff9b76" d="m24 19 12-5q2 16-15 21l5-10-5-1Z"/><path d="m28 22 6-3"/></g><path d="m15 12-4-4m10 2 1-6m5 8 4-4"/>',
  '<path fill="#f88789" d="M5 15Q-1 5 10 3q7 0 6 5M24 7q3-8 11-2t0 11"/><circle cx="20" cy="21" r="14" fill="#ffa28a"/><circle cx="20" cy="21" r="10.6" fill="#fff7df"/><path d="M20 14v7l5 2M9 35l-2 2m23-3 3 3"/>'
]
export function doodle(i) {
  return '<svg class="doodle pot'+i+'" viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="#43263b" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round">'+pots[i]+'</svg>'
}
