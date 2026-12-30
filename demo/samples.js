import * as db from './storage.js'
import {createPiece,day,event,uid} from './diary.js'

// Fictional entries with generated pottery photos. Dates follow the visitor's local day.
const samples = [
  {title:'Peach bud vase', image:'peach', stage:0, start:-2,
    notes:['Pinched the flutes while the clay was still soft.']},
  {title:'Daisy mug', image:'daisy', stage:3, start:-17,
    notes:['Pulled a chunky handle to fit two fingers.', 'Added tiny daisies with a wooden stamp.',
      '', 'The daisies held their shape nicely!']},
  {title:'Sunday pasta bowl', image:'pasta', stage:1, start:-4},
  {title:'Berry mug', image:'berry', stage:5, start:-37,
    glazes:['Strawberry milk','Cherry blossom','Honey clear'], favorite:true},
  {title:'Forget-me-not bowl', image:'blue', stage:5, start:-27,
    glazes:['Cornflower blue','Oat milk','Snow drop']},
  {title:'Olive bud vase', image:'olive', stage:4, start:-30,
    glazes:['Olive ash','Oat milk','Snow drop'],
    lesson:'A crack opened at the base. Next time I’ll compress the floor and let it dry more slowly.'}
]

function date(offset) {
  const d = new Date()
  d.setDate(d.getDate()+offset)
  return day(d)
}

async function loadImage({image}) {
  const response = await fetch('./photos/'+image+'.jpg')
  if (!response.ok) throw Error('Missing sample photo '+image)
  const full = await response.blob()
  // The bundled JPEGs are already thumbnail-sized (500 × 500).
  return {id:uid(),full,thumb:full}
}

export async function prepareSamples(mode) {
  if (mode!=='tour' && mode!=='explore') throw Error('Choose a sample mode.')
  await db.openDiary(mode)
  if (db.sampleMode!==mode) throw Error('Expected a dedicated sample diary.')
  if (mode==='explore' && (await db.list()).length) return
  const assets = await Promise.all(samples.map(loadImage))
  const now = Date.now()
  const pieces = samples.map(({title,stage,start,notes=[],glazes,lesson,favorite},i)=>{
    const p = createPiece({title,stage,start:date(start),date:date(-1),note:notes[stage]||'',
      photos:[assets[i].id],cover:1,check:date(0)+'T16:00'})
    p.created=now-i
    for (let j=0; j<stage; j++) p.history[j]=event(date(start+[0,2,6,13,17][j]),notes[j]||'')
    if (glazes) p.recipe=glazes.map((name,j)=>({name,surface:['Outside','Inside','Rim'][j],area:'Whole'}))
    if (favorite) p.favorite=true
    if (lesson) p.broken=event(date(0),lesson)
    return p
  })
  // Only the disposable tour database is reset on every visit.
  await db.save(pieces,assets,null,mode==='tour')
}
