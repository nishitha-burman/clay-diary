import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  day, suggest, evening, attention, notifyTonight, calendar, createPiece, validPiece,
  validDay, validCheck, group, hero, photoIds, advance, archive, event, uid
} from '../public/diary.js'

process.env.TZ='America/Los_Angeles'
const start='2027-01-15'
const piece=(fields={})=>createPiece({
  title:'First bowl', start, stage:0, date:start, note:'Speckled clay', photos:[uid()],
  cover:1, check:'2027-01-17T11:00', ...fields
})

test('Local start, cover choices and calendar-day arithmetic across daylight saving',()=>{
  assert.equal(day(new Date('2027-01-16T07:15Z')),start)
  assert.deepEqual([0,1,2].map(i=>suggest('2027-03-13',i)),
    ['2027-03-14T10:00','2027-03-15T10:00','2027-03-17T10:00'])
  assert.equal(evening('2027-03-14T11:00').toISOString(),'2027-03-14T02:00:00.000Z')
  assert.equal(validCheck('2027-03-14T02:15',start),false)
  assert.equal(validDay('2027-02-29'),false)
  assert.equal(validDay('2028-02-29'),true)
})
test('The reminder window ends at midnight but missed checks do not expire',()=>{
  const p=piece()
  for (const [date,show,alert] of [
    ['2027-01-16T17:59',false,false],['2027-01-16T18:00',true,true],
    ['2027-01-16T23:59',true,true],['2027-01-17T00:00',true,false],
    ['2029-02-15T16:00',true,false]
  ]) {
    assert.equal(attention(p,new Date(date)),show)
    assert.equal(notifyTonight(p,new Date(date)),alert)
  }
  const later={...p,check:'2027-01-20T15:00'}
  assert(!attention(later,new Date('2027-01-17T13:30')))
})
test('A single trim update removes the check and records only the actual milestones',()=>{
  const p=piece()
  const trimmed=advance(p,1,'2027-01-17')
  assert.equal(trimmed.history[1].date,'2027-01-17')
  assert.equal(trimmed.check,null)
  assert(!attention(trimmed,new Date('2027-01-18T10:00')))
  const returned=advance(trimmed,3,'2027-01-31')
  assert.deepEqual(Object.keys(returned.history),['0','1','3'])
  assert.equal(hero(returned),hero(p))
  assert(validPiece(returned))
  assert.equal(group(advance(returned,5,'2027-02-04')),1)
  assert.throws(()=>advance(returned,2))
  assert(!validPiece(advance(trimmed,3,'2026-01-01')))
})
test('Catch-up does not backfill guessed dates',()=>{
  const r=piece({stage:5,date:'2027-03-01'})
  assert.deepEqual(Object.keys(r.history),['0','5'])
  assert.equal(r.history[0].date,start)
  assert.equal(r.history[5].date,'2027-03-01')
  assert.equal(r.check,null)
  assert(validPiece(r))
})
test('Breaking a piece at every stage preserves the story and suppresses alerts',()=>{
  for (let i=0;i<6;i++) {
    const original=piece({stage:i})
    const b=archive(original)
    b.broken=event('2027-01-17','Dry more slowly.',[uid()])
    assert.equal(group(b),2)
    assert.equal(b.stage,i)
    assert.deepEqual(b.history,original.history)
    assert.equal(photoIds(b).length,2)
    assert(!attention(b,new Date('2027-01-18T18:00')))
    assert(validPiece(b))
    assert.throws(()=>advance(b))
  }
})
test('Backup entries reject unknown stages, misplaced dates, photo paths and bad recipes',()=>{
  assert(!validPiece(piece({title:'  '})))
  assert(!validPiece(piece({photos:['image.jpg']})))
  assert(!validPiece(piece({check:'2027-01-12T16:00'})))
  assert(!validPiece({...piece(),stage:6}))
  assert(!validPiece({...piece(),favorite:true}))
  assert(!validPiece({...piece(),recipe:[{name:'Honey',surface:'Side',area:'Whole'}]}))
})
test('Calendar has a single previous-evening alert and folded, escaped lines',()=>{
  const p=piece({title:'Bowl, bowl; '+ '🌿'.repeat(30)+'\r\nLine'})
  const file=calendar(p)
  assert(file.includes('TRIGGER;VALUE=DATE-TIME:20270117T020000Z'))
  assert(file.includes('DTSTART:20270117T190000Z'))
  assert.equal(file.match(/BEGIN:VALARM/g).length,1)
  assert(!file.includes('RRULE'))
  assert(file.includes('Bowl\\, bowl\\;'))
  assert(file.split('\r\n').every(l=>Buffer.byteLength(l)<=75))
})
