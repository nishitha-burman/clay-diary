// A piece has one event per recorded milestone. Catch-up never invents dates for skipped stages.
export const stages = [
  ['Thrown', 'Drying for Trim & Carve', 'Trim & Carve', 'Trim & Carve done'],
  ['Trimmed', 'Drying for bisque', 'Wait for bone dry', 'Mark bone dry'],
  ['Bone dry', 'Awaiting bisque', 'Wait for bisque return', 'Bisque returned'],
  ['Bisque fired', 'Ready to glaze', 'Apply glaze', 'Mark glazed'],
  ['Glazed', 'Awaiting final firing', 'Wait for final return', 'Mark completed'],
  ['Completed', 'Home from the kiln']
]
export const covers = ['Uncovered', 'Half covered', 'Fully covered']
export const surfaces = ['Inside', 'Outside', 'Rim']
export const areas = ['Whole', 'Top half', 'Bottom half']
export const uid = () => crypto.randomUUID()
const pad = n => String(n).padStart(2, '0')
export function day(d = new Date()) {
  return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate())
}
export function suggest(start, cover) {
  const d = new Date(start + 'T12:00')
  d.setDate(d.getDate() + [1, 2, 4][cover])
  return day(d) + 'T10:00'
}
export function evening(check) {
  const d = new Date(check)
  d.setDate(d.getDate() - 1)
  d.setHours(18, 0, 0, 0)
  return d
}
export function group(p) { return p.broken ? 2 : p.stage === 5 ? 1 : 0 }
export function attention(p, now = new Date()) {
  return !p.broken && p.stage === 0 && now >= evening(p.check)
}
export const notifyTonight = (p, now = new Date()) => attention(p,now) && day(now) === day(evening(p.check))
export const event = (date = day(), note = '', photos = []) => ({date,note,photos})
export function createPiece({title, start, stage, date, note, photos, cover, check}) {
  const history = {0:event(start)}
  history[stage] = event(stage ? date : start, note, photos)
  return {id:uid(), revision:uid(), created:Date.now(), title, stage, history,
    cover, check:stage ? null : check, recipe:[], favorite:false, broken:null}
}
export function advance(piece, target = piece.stage+1, date = day()) {
  if (piece.broken || target <= piece.stage || target > 5) throw Error('This stage is unavailable.')
  const p = structuredClone(piece)
  p.history[target] = event(date)
  p.stage = target
  p.check = null
  return p
}
export function archive(piece) {
  return {...piece, broken:event()}
}
export const events = p => Object.values(p.history).concat(p.broken || [])
export const photoIds = p => events(p).flatMap(e => e.photos)
export const hero = p => photoIds(p).at(-1)
export function ordered(p) {
  return events(p).every((e,i,a) => !i || a[i-1].date <= e.date)
}
const validId = id => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id)
export function validDay(d) {
  return typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && day(new Date(d + 'T12:00')) === d
}
export function validCheck(value,start) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return false
  const d = new Date(value)
  return value >= start && value === day(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes())
}
export function validPiece(p) {
  return validId(p.id) && validId(p.revision) && Number.isFinite(p.created) &&
    typeof p.title === 'string' && p.title.trim() && p.title.length <= 100 &&
    Number.isInteger(p.stage) && !!stages[p.stage] && Number.isInteger(p.cover) && !!covers[p.cover] &&
    !Array.isArray(p.history) && !!p.history[0] && !!p.history[p.stage] && Object.keys(p.history).every(k => /^[0-5]$/.test(k) && +k <= p.stage) &&
    (p.broken === null || (typeof p.broken === 'object' && !Array.isArray(p.broken))) && (p.stage ? p.check === null : validCheck(p.check,p.history[0].date)) &&
    events(p).every(e => validDay(e.date) && typeof e.note === 'string' && Array.isArray(e.photos) && e.photos.every(validId)) &&
    ordered(p) && Array.isArray(p.recipe) && p.recipe.every(l => typeof l.name === 'string' && l.name.trim() &&
    surfaces.includes(l.surface) && areas.includes(l.area)) && typeof p.favorite === 'boolean' &&
    (!p.favorite || (p.stage === 5 && p.recipe.length > 0))
}
function utc(value) { return value.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z' }
function fold(line) {
  let bytes = 0, out = ''
  for (const c of line) {
    const length = new TextEncoder().encode(c).length
    if (bytes + length > 75) { out += '\r\n '; bytes = 1 }
    out += c
    bytes += length
  }
  return out
}
export function calendar(p, now = new Date()) {
  const title = p.title.replace(/[\\,;]/g,'\\$&').replace(/[\r\n]+/g,' ')
  const when = new Date(p.check)
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Clay Diary//Studio check//EN','BEGIN:VEVENT',
    'UID:'+p.id+'@clay-diary.local','DTSTAMP:'+utc(now),'DTSTART:'+utc(when),
    'DTEND:'+utc(new Date(+when+900000)), 'SUMMARY:Trim & Carve check – '+title,
    'DESCRIPTION:Check the clay before trimming. '+covers[p.cover]+'.',
    'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER;VALUE=DATE-TIME:'+utc(evening(p.check)),
    'DESCRIPTION:Studio tomorrow – '+title,'END:VALARM','END:VEVENT','END:VCALENDAR',''
  ].map(fold).join('\r\n')
}
