import { stages, covers, surfaces, areas, day, suggest, evening, attention, notifyTonight, group,
  createPiece, advance, archive, event as milestone, photoIds, hero, ordered, validCheck, calendar } from './diary.js'
import * as db from './storage.js'
import {icon, doodle} from './art.js'

const $ = (selector, root = document) => root.querySelector(selector)
const all = (selector, root = document) => [...root.querySelectorAll(selector)]
const main = $('main'), modal = $('dialog'), notices = $('#notices')
const tabs = ['In Progress','Completed','Broken Beauties']
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const dateText = (date, year = false) => new Date(date+'T12:00').toLocaleDateString('en-US',
  {day:'numeric',month:'short',year:year?'numeric':undefined})
const when = check => {
  const d = new Date(check), now = new Date()
  const next = new Date(now)
  next.setDate(next.getDate()+1)
  const label = day(d)===day(now)?'Today':day(d)===day(next)?'Tomorrow':dateText(day(d),d.getFullYear()!==now.getFullYear())
  return label+' · '+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}).replace(' AM',' am').replace(' PM',' pm')
}
const opts = (items, selected, offset=0) => items.map((name,i)=>
  `<option value="${i+offset}" ${selected===i+offset?'selected':''}>${esc(name)}</option>`).join('')
const button = (action,text,ico='',cls='',attr='') =>
  `<button type="button" class="btn ${cls}" data-act="${action}" ${attr}>${ico?icon(ico):''}${text}</button>`
const tool = (action,label,ico,cls='') => button(action,'',ico,'tool '+cls,`aria-label="${esc(label)}" title="${esc(label)}"`)
const note = text => text?`<p class="note">${esc(text)}</p>`:''
const photo = (id,alt='',full=false) => id ?
  `<img data-photo="${id}" ${full?'data-full':''} alt="${esc(alt)}" decoding="async" loading="lazy">`:
  '<span class="no-photo"><img src="mug.svg" alt="No photo yet"></span>'
const lookup = id => pieces.find(p=>p.id===id)
let pieces=[], view=0, filter=-1, search='', searchOpen=false, busy=false, timer, undo, draft
let recipeFrom='', favoritesOnly=false, current='', currentScreen=''
const cloud=db.account
const sync = 'BroadcastChannel' in window ? new BroadcastChannel('clay-diary'+(cloud?.id || db.sampleMode)) : null
let writing=false
const images = new Map()
const observer = new IntersectionObserver(entries=>{
  for (const {target:img,isIntersecting} of entries) {
    if (!isIntersecting) continue
    observer.unobserve(img)
    db.image(img.dataset.photo,img.hasAttribute('data-full')).then(blob=>{
      if (!blob || !img.isConnected || img.hasAttribute('src')) return
      img.src = URL.createObjectURL(blob)
      images.set(img,img.src)
    }).catch(report)
  }
},{rootMargin:'260px'})
function hydrate() {
  observer.disconnect()
  for (const [img,url] of images) {
    if (!img.isConnected) { URL.revokeObjectURL(url); images.delete(img) }
  }
  for (const img of all('img[data-photo]:not([src])')) observer.observe(img)
}
function dismiss() { clearTimeout(timer); notices.replaceChildren(); undo=null }
function toast(text,action='',label='',art='') {
  dismiss()
  ;(modal.open?modal:document.body).append(notices)
  notices.innerHTML = `<div class="toast ${art}">${art==='crack'?doodle(2):art==='trim'?icon('curl',32):icon('check')}<span>${esc(text)}</span>${action?button(action,label):''}${tool('dismiss','Dismiss','close')}</div>`
  timer = setTimeout(dismiss,action?11000:4500)
}
function report(err) {
  if (!cloud) console.error(err)
  if (cloud && err.status===409) {
    if (modal.open) pendingReload=true
    else {
      refresh(false).then(()=>toast('This shelf changed. Review the latest version before editing.'))
        .catch(()=>toast('This shelf changed. Reconnect and refresh before editing.'))
      return
    }
  }
  const message = err?.name==='QuotaExceededError'?'Storage full. Back up and free space before retrying.':err.message || 'Could not save changes.'
  if (modal.open) {
    $('#error').textContent = message
    $('#error').scrollIntoView({block:'nearest'})
  } else toast(message)
}
function sheet(title,contents,back='',kind='') {
  dismiss()
  document.body.append(notices)
  currentScreen = kind
  modal.className = kind
  modal.innerHTML = `<div class="sheethead">${back?tool(back,'Back','back'):''}<h2 id="heading">${esc(title)}</h2>${tool('close','Close','close')}</div>
    <div id="error" role="alert"></div><div class="sheetbody">${contents}</div>`
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
  $('.sheethead button').focus({preventScroll:true})
  hydrate()
}
function close() {
  if (busy || writing) return
  clearDraft()
  currentScreen=''
  modal.close()
  document.body.append(notices)
  modal.replaceChildren()
  if (pendingReload) {
    pendingReload=false
    refresh().catch(report)
  }
  hydrate()
}
modal.addEventListener('cancel',e=>{ e.preventDefault(); close() })
function progress(p) {
  return `<div class="progress" role="progressbar" aria-label="${stages[p.stage][0]}" aria-valuemin="0" aria-valuemax="6" aria-valuenow="${p.stage+1}">${stages.map((_,i)=>`<i class="${i<=p.stage?'on':''}"></i>`).join('')}</div>`
}
function dueRow(p) {
  return `<article class="due">
    <button class="dueLink" data-act="detail:${p.id}">${photo(hero(p))}<span><strong>${esc(p.title)}</strong><small>${p.check.slice(0,10)<day()?'Overdue · '+dateText(p.check.slice(0,10)):when(p.check)}</small></span></button>
    <div class="dueActions">${tool('dry:'+p.id,'Still soft? Change check for '+p.title,'clock')}
    <label class="tick"><input type="checkbox" data-trim="${p.id}" aria-label="Trim &amp; Carve done for ${esc(p.title)}">${icon('check',17)}<span>Trim &amp; Carve</span></label></div>
  </article>`
}
function card(p) {
  const id = p.id, stage = stages[p.stage]
  const info = !view ? `<div class="status s${p.stage}"><span>${stage[0]}</span>${progress(p)}</div>
      <p class="next">${p.stage?stage[2]:`Trim &amp; Carve<br><small>${when(p.check)}</small>`}</p>` :
    view===1?`<p class="next">${p.recipe.length?esc(p.recipe.map(l=>l.name).join(' + ')):'Add a glaze recipe'}</p>`:
    `<p class="next">${esc(p.broken.note || 'Last stage · '+stage[0])}</p>`
  const date = !view?p.history[0].date:view===1?p.history[5].date:p.broken.date
  return `<button class="tile" data-act="detail:${id}">
    <span class="snapshot">${photo(hero(p),p.title)}${p.favorite?`<span class="favPin">${icon('heart')}</span>`:''}</span>
    <div class="caption"><h3>${esc(p.title)}</h3><small>${!view?'Started ':''}${dateText(date,view>0 || date.slice(0,4)!==day().slice(0,4))}</small>${info}</div>
  </button>`
}
function empty() {
  const first = !pieces.length
  const headline = [first?'Let’s get muddy!':'Your shelf is clear','Waiting for the kiln','No broken beauties yet'][view]
  const copy = [first?'Snap a photo of your first piece to start its story.':'Add a new piece when you’re back at the wheel.',
  'Your finished pieces will live here, along with their photos and glazes.',
  'If a piece breaks, keep its photos and what you learned here.'][view]
  return `<section class="empty">${view?doodle(view):'<img src="shelf.svg" alt="A smiling mug, flower vase and bowl" class="friends">'}
    <h2>${headline}</h2><p>${copy}</p>
    ${view?button('view:0','Back to In Progress','back','plain'):button('new',first?'Add your first piece':'Add a piece','camera','primary big')}</section>`
}
function render() {
  const list = pieces.filter(p=>group(p)===view)
  const due = !view ? list.filter(p=>attention(p)).sort((a,b)=>a.check.localeCompare(b.check)) : []
  $('.tools').innerHTML = button('book','<span>Glaze book</span>','book','bookButton','aria-label="Glaze book"')+
    tool('settings','Settings & backups','settings','settingsBtn')+
    (list.length || view?button('new','Add piece','plus','primary add'):'')
  $('nav').innerHTML = tabs.map((label,i)=>`<button data-act="view:${i}" aria-current="${view===i?'page':'false'}">${doodle(i)}<span>${label}</span></button>`).join('')
  main.innerHTML = (due.length?`<section class="attention"><div class="titleRow">${doodle(3)}<h2>Needs Attention</h2><b class="count">${due.length}</b></div>${due.map(dueRow).join('')}</section>`:'')+
    (list.length?`<section><div class="collectionBar"><div class="titleRow"><h2>${['My pieces','My gallery','Lessons learned'][view]}</h2><b class="count">${list.length}</b></div>
    <div class="row actions">${tool('search',searchOpen?'Hide search':'Search','search','plain')}
    ${!view?`<label class="filter">${icon('filter',18)}<span>${filter===-1?'All stages':stages[filter][0]}</span>${icon('down',16)}<select aria-label="Filter by stage" id="filter"><option value="-1">All stages</option>${opts(stages.slice(0,5).map(s=>s[0]),filter)}</select></label>`:''}</div></div>
    ${searchOpen?`<input type="search" id="search" placeholder="Search pieces, notes or glazes" aria-label="Search pieces, notes or glazes" value="${esc(search)}">`:''}
    <div class="grid"></div></section>`:empty())
  renderGrid()
}
function renderGrid() {
  if ($('.grid')) {
    const shown = pieces.filter(p=>group(p)===view && (filter<0||p.stage===filter) &&
      [p.title,p.broken?.note,...Object.values(p.history).map(e=>e.note),...p.recipe.map(l=>l.name)]
        .join(' ').toLowerCase().includes(search.trim().toLowerCase()))
    $('.grid').innerHTML = shown.map(card).join('') || `<p>No matches. ${button('clear','Clear filters','','plain')}</p>`
  }
  hydrate()
}
function resetFilter() { filter=-1; search=''; searchOpen=false }
function go(target) { close(); view=target; resetFilter(); render(); window.scrollTo(0,0) }
async function reload() {
  pieces = (await db.list()).sort((a,b)=>b.created-a.created)
  render()
}
async function refresh(retryPhotos=true) {
  if (modal.open || busy || writing) { pendingReload=true; return }
  if (!cloud) return reload()
  const result=await cloud.refresh(()=>!modal.open && !busy && !writing)
  if (result==='later') { pendingReload=true; return }
  if (!result) return
  if (result==='changed') {
    dismiss()
    await reload()
  } else if (retryPhotos) hydrate()
}
async function save(...args) {
  writing=true
  try {
    await db.save(...args)
    await reload()
    sync?.postMessage('changed')
  } finally { writing=false }
}
async function persist(next, old, assets=[]) {
  await save(next?[next]:[],assets,old)
}
function timelineRow(p,key) {
  const e=p.history[key]
  const name=stages[key][0]
  if (!e) return `<li class="missing">${button('log:'+key,'Add '+name+' entry','plus','link')}</li>`
  return `<li><div class="split"><div><strong>${name}</strong><small>${dateText(e.date,true)}</small></div>${tool('log:'+key,'Edit '+name+' date, notes and photos','pencil','plain')}</div>
    ${note(e.note)}${e.photos.length?`<div class="photos">${e.photos.map(id=>`<button data-act="photo:${id}">${photo(id,name)}</button>`).join('')}</div>`:''}</li>`
}
function recipeList(p) {
  return `<ol class="layers">${p.recipe.map(l=>`<li><strong>${esc(l.name)}</strong><small>${l.surface}${l.surface==='Rim'?'':' · '+l.area}</small></li>`).join('')}</ol>`
}
function heart(p) {
  return p.stage===5 && p.recipe.length?tool('favorite:'+p.id,p.favorite?'Remove from favorites':'Add to favorites','heart',p.favorite?'loved':''):''
}
function detail(id) {
  clearDraft()
  const p=lookup(id)
  if (!p) { close(); return }
  current=id
  const s=stages[p.stage], h=hero(p)
  sheet(p.title,`<div class="detailhero">${h?`<button data-act="photo:${h}">${photo(h,p.title,true)}</button>`:photo(null)}
    ${tool('log:'+(p.broken?'broken':p.stage),'Edit latest stage','pencil','photoedit')}</div>
    <div class="split"><h3>${p.broken?'Broken Beauties':s[0]}</h3>${button('title','Rename','pencil','link')}</div>
    <p class="sub">${p.broken?'Last stage · '+s[0]+' · '+dateText(p.broken.date,true):s[1]}</p>
    <div class="s${p.stage}">${progress(p)}</div>
    ${p.broken?`<div class="block"><h3>What I learned</h3>${note(p.broken.note)}<div class="photos">${p.broken.photos.map(id=>`<button data-act="photo:${id}">${photo(id,'Broken piece')}</button>`).join('')}</div>${button('log:broken','Edit date, notes & photos','pencil','plain')}${button('restore','Restore piece','undo','soft')}</div>`:
    `${!p.stage?`<div class="split softrow"><div><strong>${when(p.check)}</strong><small>${covers[p.cover]} · Check the clay</small></div>${button('dry:'+id,'Reschedule','clock','link')}</div>`:''}
    ${p.stage<5?`<div class="advance">${button('next',s[3],'check','primary wide')}${tool('catchup','Catch up to a later stage','down')}</div>`:''}`}
    ${!p.broken?button('break',doodle(2)+'Move to Broken Beauties','','plain danger wide'):''}
    <section class="block"><div class="split"><h3>Glaze recipe</h3>${heart(p)}</div>${p.recipe.length?recipeList(p):''}
    <div class="row">${button('recipe:'+id,p.recipe.length?'Edit recipe':'Add glaze',p.recipe.length?'pencil':'plus','soft')}${button('reuse','Reuse recipe','copy','plain')}</div></section>
    <section class="block"><h3>Stage history</h3><p class="sub">Tap a pencil to edit dates, notes and photos.</p><ol class="timeline">${Array.from({length:p.stage+1},(_,i)=>timelineRow(p,p.stage-i)).join('')}</ol></section>
    ${button('delete','Delete piece','trash','link muted wide')}`,'','detail')
}
function book() {
  const entries = pieces.filter(p=>p.recipe.length && (!favoritesOnly||p.favorite))
  sheet('Glaze book',`<div class="segments">${['All recipes','Favorites'].map((label,i)=>
    button('books:'+i,label,i?'heart':'',+favoritesOnly===i?'chosen':'plain')).join('')}</div>
    ${entries.map(p=>`<article class="recipeCard">
    <div class="split"><button class="linked" data-act="detail:${p.id}">${photo(hero(p))}<span><strong>${esc(p.title)}</strong><small>${p.broken?'Broken Beauties':stages[p.stage][0]}</small></span></button>${heart(p)}</div>
    ${recipeList(p)}<div class="row">${button('copy:'+p.id,'Use on piece','copy','soft')}${button('editrecipe:'+p.id,'Edit','pencil','plain')}</div></article>`).join('') ||
    `<p class="hint">${favoritesOnly?'Heart a completed piece’s glaze recipe to save it here.':'Add a glaze recipe from a piece. Each layer will appear here in the order you applied it.'}</p>`}`,'','book')
}

async function action(cmd) {
  const [a,id] = cmd.split(':')
  const p=lookup(current)
  switch(a) {
    case 'dismiss': return dismiss()
    case 'home': return go(0)
    case 'view': return go(+id)
    case 'detail': return detail(id||current)
    case 'close': return close()
    case 'clear': resetFilter(); return render()
    case 'search': searchOpen=!searchOpen; search=''; render(); return $('#search')?.focus()
    case 'books': favoritesOnly=!!+id; return book()
    case 'book': favoritesOnly=false; return book()
    case 'photo': return sheet(p.title,`<img data-photo="${id}" data-full class="largephoto" alt="${esc(p.title)}">`,'detail','lightbox')
    case 'favorite': {
      const old=lookup(id), next={...old,favorite:!old.favorite}
      const y=modal.scrollTop
      await persist(next,old)
      if (currentScreen==='book') book()
      else detail(id)
      modal.scrollTop=y
      if (next.favorite) $('[data-act="favorite:'+id+'"]',modal)?.classList.add('shine')
      return
    }
    case 'next': return move(p)
    case 'undo': if (undo) await undo(); return
    case 'break': return breakPiece(p)
    case 'restore': return restorePiece(p)
    case 'new': return newPiece()
    case 'settings': return settings()
    case 'dry': return dry(lookup(id),modal.open)
    case 'recipe': return editRecipe(lookup(id))
    case 'editrecipe': return editRecipe(lookup(id),'book')
    case 'reuse': return chooseRecipe(p)
    case 'copy': return chooseTarget(lookup(id))
    case 'log': return editLog(p,id)
    case 'title': return rename(p)
    case 'catchup': return catchUp(p)
    case 'delete': return deletePiece(p)
    default: return extra(a,id,p)
  }
}
document.addEventListener('click', e=>{
  const b=e.target.closest('[data-act]')
  if (!b || busy || writing) return
  action(b.dataset.act).catch(report)
})
document.addEventListener('change', e=>{
  const el=e.target
  if (el.id==='filter') { filter=+el.value; render() }
  if (el.dataset.trim) {
    if (writing) { el.checked=false; return }
    el.disabled=true
    move(lookup(el.dataset.trim)).catch(err=>{render();report(err)})
  }
})
document.addEventListener('input',e=>{
  if (e.target.id==='search') { search=e.target.value; renderGrid() }
})
async function move(old,target=old.stage+1,date=day()) {
  const next=advance(old,target,date)
  await persist(next,old)
  if (modal.open) detail(next.id)
  toast(next.title+' · '+stages[target][0],'undo','Undo',target===1?'trim':'')
  undo=async()=>{
    await persist(old,next)
    dismiss()
    if (modal.open) detail(old.id)
  }
}
async function breakPiece(p) {
  const broken=archive(p)
  await persist(broken,p)
  close()
  toast('Moved to Broken Beauties','undo','Undo','crack')
  undo=()=>restorePiece(broken)
}
async function restorePiece(p) {
  const original={...p,broken:null}
  if (p.broken.note || p.broken.photos.length) {
    const last=structuredClone(p.history)
    const entry=last[p.stage]
    entry.note=[entry.note,p.broken.note].filter(Boolean).join('\n')
    entry.photos.push(...p.broken.photos)
    original.history=last
  }
  await persist(original,p)
  go(group(original))
  toast('Restored '+p.title)
}
async function checkReminders() {
  if (db.sampleMode || cloud) return
  if (localStorage.getItem('alerts')!=='yes' || !('Notification' in window) || Notification.permission!=='granted') return
  for (const p of pieces.filter(p=>notifyTonight(p))) {
    if (!await db.claimAlert(p)) continue
    const options={body:p.title+' · '+when(p.check)+' · Check the clay before trimming.',icon:'mug.svg',tag:p.id}
    const registration = await navigator.serviceWorker?.getRegistration()
    if (registration?.active) await registration.showNotification('Trim & Carve tomorrow',options)
    else new Notification('Trim & Carve tomorrow',options)
  }
}
let lastMinute, lastPeriod, pendingReload=false
function tick() {
  const now = new Date()
  const minute = Math.floor(+now/60000)
  if (lastMinute!==minute) {
    const period=day(now)+(now.getHours()>=18?'pm':'am')
    if (lastPeriod && lastPeriod!==period) {
      if (modal.open) pendingReload=true
      else render()
    }
    lastPeriod=period
    lastMinute=minute
    checkReminders().catch(()=>{})
  }
}
async function start() {
  $('.binding').innerHTML='<i></i>'.repeat(18)
  await db.openDiary()
  await reload()
  tick()
  setInterval(tick,20000)
  document.addEventListener('visibilitychange',()=>{
    if (!document.hidden && (cloud || (!modal.open && !searchOpen))) refresh().then(tick).catch(report)
  })
  if (sync) sync.onmessage=()=>{ if (!modal.open) refresh().catch(report); else {
    pendingReload=true
    toast('Diary changed in another tab. Close this panel to refresh.')
  } }
  if (db.sampleMode) return
  if (cloud) {
    const update=()=>refresh().catch(report)
    $('#refresh').onclick=update
    window.addEventListener('online',update)
    window.addEventListener('focus',update)
    return
  }
  if ('serviceWorker' in navigator) {
    try { await navigator.serviceWorker?.register('./sw.js') }
    catch { /* The diary still works when the browser disables offline caching. */ }
  }
}
export const ready=start()
ready.catch(err=>{if (!cloud) {main.textContent='Can’t open local storage. Check your browser’s site data permissions.';console.error(err)}})

function field(label,control) { return `<label class="field"><span>${label}</span>${control}</label>` }
const textField = (value='',placeholder='e.g. Daisy mug')=>`<input name="title" autocomplete="off" maxlength="100" placeholder="${placeholder}" value="${esc(value)}" required pattern=".*\\S.*">`
const dateField = (name,date=day(),min='')=>`<input name="${name}" type="date" required value="${date}" min="${min}" max="${day()}">`
const notes = (value='',name='notes')=>field(name,`<textarea name="note" rows="2" placeholder="Anything worth remembering?">${esc(value)}</textarea>`)
const saveButton = label=>`<div class="savebar"><button class="btn primary wide" type="submit">${icon('check')}<span>${label}</span></button></div>`
function submit(handler) {
  $('form',modal).onsubmit=async e=>{
    e.preventDefault()
    if (busy) return
    const form=e.currentTarget
    $('#error').textContent=''
    const submitter=$('[type=submit]',form)
    submitter.disabled=true
    busy=true
    try {
      const done=await handler(form,new FormData(form))
      busy=false
      if (done) done()
    } catch (err) { report(err) }
    finally { submitter.disabled=false; busy=false }
  }
}
function pickers() {
  return `<div class="pickers">
    ${button('camera','Take photo','camera','soft')}${button('choose','Choose photos','gallery')}
    <input id="camera" type="file" accept="image/*" capture="environment" hidden>
    <input id="choose" type="file" accept="image/*" multiple hidden>
    </div><div id="files" role="status"></div>`
}
function dryingFields(cover=1,check=suggest(day(),cover)) {
  return `<fieldset class="drying"><legend>Trim &amp; Carve check</legend>
    <div class="covers">${covers.map((name,i)=>`<label><input type="radio" name="cover" value="${i}" ${i===cover?'checked':''}><span>${name}</span></label>`).join('')}</div>
    ${field('Check date & time',`<input type="datetime-local" name="check" value="${check}" required>`)}
    <small>Allow about 1, 2 or 4 days. Check the clay first. Studio conditions change how fast it dries.</small>
    <small id="reminder"></small></fieldset>`
}
function attachDrying(reschedule=false) {
  const form=$('form',modal)
  const reminder=()=>{
    const d=evening(form.elements.check.value)
    $('#reminder').textContent = !isNaN(+d) && d > new Date() ?
      'On your shelf from 6 pm on '+dateText(day(d))+'.' : 'This check will appear in Needs Attention.'
  }
  const refresh=()=>{
    const start=reschedule?day():form.elements.start.value
    if (start) form.elements.check.value=suggest(start,+form.elements.cover.value)
    form.elements.check.dispatchEvent(new Event('input',{bubbles:true}))
  }
  all('[name=cover]').forEach(r=>r.onclick=refresh)
  form.elements.check.oninput=reminder
  if (!reschedule) form.elements.start.onchange=refresh
  reminder()
}
function clearDraft() {
  draft?.urls?.forEach(url=>URL.revokeObjectURL(url))
  draft=null
}
function attachPhotoInputs(batch,existing=[]) {
  clearDraft()
  draft={urls:[],items:existing.map(id=>({id}))}
  const draw=()=>{
    const items=draft.items
    const blank=items.length===0
    const firstTitle=$('[name=title]',modal)?.value||''
    if (batch) {
      all('[name=title]',modal).forEach((el,i)=>{
        const item=items.find(x=>x.id===el.dataset.key)
        if (item) item.title=el.value
        else if (!i && items[0] && !items[0].title) items[0].title=el.value
      })
      $('#batch').innerHTML=blank?field('Piece title',textField(firstTitle)):
        items.map((item,i)=>`<div class="newrow"><img src="${item.url}" alt="Photo ${i+1}">${field(items.length>1?'Piece '+(i+1):'Piece title',textField(item.title).replace('name="title"',`data-key="${item.id}" name="title"`))}${tool('remove:'+item.id,'Remove photo '+(i+1),'close','plain')}</div>`).join('')
      $('.savebar span').textContent=items.length>1?'Add '+items.length+' pieces':'Add piece'
      $('#shared').hidden=items.length<2
    } else {
      $('#batch').innerHTML=items.map((item,i)=>`<span class="thumb">${item.url?`<img src="${item.url}" alt="New photo ${i+1}">`:photo(item.id,'Stage photo '+(i+1))}${tool('remove:'+item.id,'Remove photo '+(i+1),'close')}</span>`).join('')
      hydrate()
    }
  }
  draft.remove=id=>{draft.items=draft.items.filter(i=>i.id!==id); draw()}
  draw()
  for(const input of all('.pickers input')) input.onchange=async()=>{
    if (!input.files.length || busy) return
    busy=true
    const files=[...input.files]
    const status=$('#files')
    const form=$('form',modal)
    const errors=[]
    $('#error').textContent=''
    form.inert=true
    try {
      for (const [index,file] of files.entries()) {
        status.textContent='Preparing photo '+(index+1)+' of '+files.length+'…'
        try{
          const asset=await db.processPhoto(file)
          const url=URL.createObjectURL(asset.thumb)
          draft.urls.push(url)
          draft.items.push({id:asset.id,asset,url})
        }catch(err){ errors.push(err.message) }
      }
      draw()
      if (errors.length) report(Error(errors.length+' skipped. '+errors[0]))
    }finally{
      input.value=''
      form.inert=false
      status.textContent=''
      busy=false
    }
  }
}
function newPiece() {
  sheet('Add a piece',`<form>${pickers()}<small class="intro">Select several photos for a batch. Each starts a separate piece.</small>
    <div id="batch"></div><p id="shared" class="hint" hidden>These dates, drying settings and notes apply to the batch. Edit each piece later.</p>
    ${field('Started',dateField('start'))}
    ${field('Current stage',`<select name="stage">${opts(stages.map(s=>s[0]),0)}</select>`)}
    <small id="stageHint">${stages[0][1]}</small>
    <div id="caught" hidden>${field('Stage date',dateField('date'))}</div>
    ${dryingFields()}${notes('','Notes (optional)')}${saveButton('Add piece')}</form>`,'','addpiece')
  attachPhotoInputs(true)
  attachDrying()
  $('[name=stage]').onchange=e=>{
    const s=+e.target.value
    $('#stageHint').textContent=stages[s][1]
    $('#caught').hidden=!s
    $('#caught span').textContent=s===3?'Bisque return date':s===5?'Final return date':'Stage date'
    $('.drying').disabled=$('.drying').hidden=!!s
  }
  submit(async (form,f)=>{
    const stage=+f.get('stage'), start=f.get('start'), date=f.get('date')
    if (stage && date<start) throw Error('Choose a stage date on or after the start date.')
    if (!stage && !validCheck(f.get('check'),start)) throw Error('Choose a local check time on or after the start date.')
    const entries=f.getAll('title').map((title,i)=>createPiece({title:title.trim(),start,stage,date,note:f.get('note').trim(),
      photos:draft.items[i]?[draft.items[i].id]:[],cover:+f.get('cover'),check:f.get('check')}))
    const now=Date.now()
    entries.forEach((p,i)=>p.created=now-i)
    await save(entries,draft.items.map(item=>item.asset))
    return ()=>{
      go(group(entries[0]))
      toast(entries.length>1?entries.length+' pieces added':entries[0].title+' added','new','Add another')
      checkReminders().catch(()=>{})
    }
  })
}
function dry(p,back) {
  current=p.id
  sheet('Trim & Carve',`<form><div class="linked">${photo(hero(p))}<strong>${esc(p.title)}</strong></div>
    <p class="hint">Still too soft? Choose a cover to suggest a new check from today, or set your own time.</p>
    ${dryingFields(p.cover,p.check)}
    <div class="calendarOption">${button('calendar','Download calendar alert','calendar','wide')}
    <small id="calendarInfo">Import the file into your calendar for one 6 pm alert the evening before. Save your changes here too. Replace old calendar events manually.</small></div>
    ${saveButton('Save check')}</form>`,back?'detail':'','reschedule')
  attachDrying(true)
  const calendarState=()=>{
    const disabled=evening($('[name=check]').value)<=new Date()
    $('[data-act=calendar]').disabled=disabled
    $('#calendarInfo').textContent=disabled?'The evening before has passed. Pick a later check for a calendar alert.':
      'Import this file into your calendar for one 6 pm alert the evening before. Save changes here too. Remove old calendar events manually.'
  }
  $('form').addEventListener('input',calendarState)
  $('form').addEventListener('change',calendarState)
  calendarState()
  submit(async(form,f)=>{
    if (!validCheck(f.get('check'),p.history[0].date)) throw Error('Choose a local check time on or after the start date.')
    const next={...p,cover:+f.get('cover'),check:f.get('check')}
    await persist(next,p)
    return ()=>{
      if (back) detail(p.id); else close()
      toast('Check saved · '+when(next.check))
      checkReminders().catch(()=>{})
    }
  })
}
function rename(p) {
  sheet('Rename piece',`<form>${field('Piece title',textField(p.title))}${saveButton('Save title')}</form>`,'detail')
  submit(async(form,f)=>{
    await persist({...p,title:f.get('title').trim()},p)
    return ()=>detail(p.id)
  })
}
function editLog(p,key) {
  const broken=key==='broken', e=broken?p.broken:p.history[key]||milestone('')
  sheet(broken?'What I learned':stages[key][0],`<form>
    ${field(({'0':'Started','3':'Bisque return date','5':'Final return date',broken:'Date broken'})[key]||'Stage date',dateField('date',e.date))}
    ${notes(e.note,broken?'What I learned (optional)':'Stage notes (optional)')}
    <h3>Photos</h3><div class="photos" id="batch"></div>${pickers()}
    <small class="intro">The last photo in the latest photographed stage goes on your shelf.</small>${saveButton('Save changes')}</form>`,'detail')
  attachPhotoInputs(false,e.photos)
  submit(async(form,f)=>{
    const next=structuredClone(p)
    const log=milestone(f.get('date'),f.get('note').trim(),draft.items.map(i=>i.id))
    if (broken) next.broken=log
    else next.history[key]=log
    if (!ordered(next)) throw Error('Keep dates in order, from throwing to the last recorded stage.')
    if (!next.stage && !validCheck(next.check,next.history[0].date)) next.check=suggest(next.history[0].date,next.cover)
    await persist(next,p,draft.items.flatMap(i=>i.asset?[i.asset]:[]))
    return ()=>{clearDraft();detail(p.id)}
  })
}
function catchUp(p) {
  sheet('Catch up',`<form>${field('Move ahead to',`<select name="stage">${opts(stages.slice(p.stage+1).map(s=>s[0]),p.stage+1,p.stage+1)}</select>`)}
    ${field('Date reached or returned',dateField('date',day(),p.history[p.stage].date))}
    <p class="sub">Skipped stages will be left blank.</p>${saveButton('Update stage')}</form>`,'detail')
  submit(async(form,f)=>{await move(p,+f.get('stage'),f.get('date'))})
}
function deletePiece(p) {
  sheet('Delete piece?',`<form><p>This permanently removes <strong>${esc(p.title)}</strong> and all of its photos, notes and glaze layers from this diary.</p>
    ${saveButton('Delete permanently')}</form>`,'detail')
  submit(async()=>{
    await persist(null,p)
    return ()=>{close();toast('Piece deleted')}
  })
}

function readLayers() {
  return all('.layer').map(el=>({
    name:$('[name=glaze]',el).value.trim(),
    surface:surfaces[+$('[name=surface]',el).value],
    area:areas[+$('[name=area]',el).value]
  }))
}
const blankLayer=()=>({name:'',surface:'Outside',area:'Whole'})
function drawLayers(layers) {
  $('#layers').innerHTML=layers.map((l,i)=>`<fieldset class="box layer"><legend>Layer ${i+1}</legend>
    <div class="split">${field('Glaze name',`<input name="glaze" list="glazes" value="${esc(l.name)}" maxlength="120" placeholder="e.g. Sea mist" required>`)}
    ${tool('drop:'+i,'Remove layer '+(i+1),'trash','plain')}</div>
    <div class="row">
    ${field('Surface',`<select name="surface">${opts(surfaces,surfaces.indexOf(l.surface))}</select>`)}
    ${field('Coverage',`<select name="area" ${l.surface==='Rim'?'disabled':''}>${opts(areas,areas.indexOf(l.area))}</select>`)}
    </div>
    ${layers.length>1?`<div class="row">${i?button('up:'+i,'Earlier','up','link'):''}${i<layers.length-1?button('down:'+i,'Later','down','link'):''}</div>`:''}</fieldset>`).join('') || '<p class="hint">Saving an empty recipe will remove these layers and the favorite marker.</p>'
  all('[name=surface]').forEach(el=>el.onchange=()=>{
    const area=$('[name=area]',el.closest('.layer'))
    area.disabled=surfaces[+el.value]==='Rim'
    if (area.disabled) area.value='0'
  })
}
function editRecipe(p,from='detail',source=null) {
  current=p.id
  recipeFrom=from
  const names=[...new Set(pieces.flatMap(piece=>piece.recipe.map(l=>l.name)))]
  sheet('Glaze recipe',`<form>
    <div class="linked">${photo(hero(p))}<strong>${esc(p.title)}</strong></div>
    ${source?`<p class="hint">Copy from <strong>${esc(source.title)}</strong>. ${p.recipe.length?'Save to replace the current layers on this piece. ':''}The original stays unchanged.</p>`:''}
    <p class="sub intro">List layers in the order you applied them.</p>
    <datalist id="glazes">${names.map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist>
    <div id="layers"></div>${button('layer','Add layer','plus','soft wide')}
    ${p.stage===5?`<label class="checkline"><input type="checkbox" name="favorite" ${p.favorite?'checked':''}> Favorite this glaze result ${icon('heart')}</label>`:''}
    ${saveButton('Save recipe')}</form>`,from,'recipe')
  drawLayers(source?structuredClone(source.recipe):p.recipe.length?p.recipe:[blankLayer()])
  submit(async(form,f)=>{
    const recipe=readLayers()
    if (recipe.some(l=>!l.name)) throw Error('Name each layer, or remove unused layers.')
    const next={...p,recipe,favorite:!!recipe.length && f.has('favorite')}
    await persist(next,p)
    return ()=>{if (recipeFrom==='book') book();else detail(p.id);toast('Recipe saved')}
  })
}
function chooseRecipe(p) {
  const items=pieces.filter(item=>item.id!==p.id && item.recipe.length).sort((a,b)=>Number(b.favorite)-Number(a.favorite))
  sheet('Reuse a recipe',`<p>Choose a recipe to copy to <strong>${esc(p.title)}</strong>.</p>${items.map(r=>`<button class="recipeCard wide choice" data-act="from:${r.id}"><span class="linked">${photo(hero(r))}<strong>${esc(r.title)}</strong>${r.favorite?icon('heart'):''}</span>${recipeList(r)}</button>`).join('')||'<p class="hint">Save a glaze recipe on another piece first.</p>'}`,'detail')
}
function chooseTarget(source) {
  current=source.id
  const items=pieces.filter(p=>!p.broken && p.id!==source.id)
  sheet('Use on a piece',`<p>Copy layers from <strong>${esc(source.title)}</strong> to…</p>
    ${items.map(p=>`<button class="linked choice box wide" data-act="to:${p.id}">${photo(hero(p))}<span><strong>${esc(p.title)}</strong><small>${stages[p.stage][0]}</small></span></button>`).join('')||'<p class="hint">Add another piece to use this recipe.</p>'}`,'book')
}

function download(blob,name) {
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download=name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
function settings() {
  if (db.sampleMode) {
    const life = db.sampleMode==='tour' ? 'Replaying or reloading the tour starts fresh.' : 'Your practice edits stay in Explore in this browser.'
    return sheet('Sample diary',`<h3>Just for practice</h3><p class="intro">${life}</p>
      <p class="hint">Your personal diary is separate. Save real photos, backups and browser alerts there.</p>`,'','settings')
  }
  const enabled=!cloud && localStorage.getItem('alerts')==='yes' && 'Notification' in window && Notification.permission==='granted'
  sheet('Settings & backups',`<h3>My diary</h3>
    ${cloud?`<p>Signed in as <strong>${esc(cloud.email)}</strong></p>`:''}
    <p class="intro">${count(pieces,'piece')} · ${count(pieces.flatMap(photoIds),'photo')}</p>
    <p class="sub">${cloud?'Saved to your private account while online. Refresh to see edits from another device. Keep a backup before restoring. Limit of 500 pieces and 24 MiB of photos including previews.':'Saved only in this browser on this device. Clearing site data can erase your diary. Keep regular backups somewhere safe.'}</p>
    <div class="stack">
    ${button('export','Download backup','download','primary wide',pieces.length?'':'disabled')}
    ${button('import','Restore from file','upload','wide')}
    <input type="file" id="backupFile" hidden><small id="reading" role="status"></small>
    </div>
    ${cloud?`<p class="sub">Use Reschedule on a piece to download a calendar alert. Browser alerts are available in the local app.</p>
    ${button('signout','Sign out of this browser','','link wide')}`:`<p id="storage" class="sub"></p>
    <section class="block"><h3>Trim &amp; Carve reminders</h3>
    <p class="intro">Needs Attention starts at 6 pm local time the evening before your check. Missed checks stay until you act.</p>
    <p class="sub">Optional browser alerts run once that evening while the diary is open and awake. For a closed app, open a piece and choose Reschedule to download a calendar alert instead.</p>
    <div class="stack">${button('notify',enabled?'Turn alerts off':'Turn on browser alerts','clock','soft wide',!('Notification' in window)?'disabled':'')}
    <small id="permission">${!('Notification' in window)?'This browser doesn’t support notifications.':Notification.permission==='denied'?'Notifications are blocked in your browser settings.':enabled?'Browser alerts are on.':''}</small></div></section>`}`,'','settings')
  $('#backupFile').onchange=e=>restoreBackup(e.target.files[0]).catch(report)
  if (cloud) return
  const status=$('#storage')
  navigator.storage?.persisted?.().then(yes=>{
    status.textContent=yes?'The browser has granted persistent storage. Backups are still important.':'This browser may remove local data under storage pressure.'
    if(!yes && navigator.storage?.persist) status.insertAdjacentHTML('beforeend',button('persist','Request persistent storage','','link'))
  }).catch(()=>{})
}
const count=(items,unit)=>items.length+' '+unit+(items.length===1?'':'s')
async function restoreBackup(file) {
  if (!file) return
  busy=true
  $('#reading').textContent='Checking backup…'
  try {
    const backup=await db.readBackup(file,(n,total)=>$('#reading').textContent='Checking photo '+n+' of '+total+'…')
    sheet('Replace this diary?',`<form><p>Restore <strong>${count(backup.pieces,'piece')} and ${count(backup.assets,'photo')}</strong> from ${esc(file.name)}?</p>
      <p class="hint">This ${cloud?'uploads the backup and replaces the diary for '+esc(cloud.email)+' on every device':'replaces the current diary in this browser'}. ${pieces.length?'Download your current diary first if you want to keep it.':''}</p>
      ${pieces.length?button('export','Download current diary','download','wide'):''}
      ${saveButton('Replace and restore')}</form>`,'settings')
    submit(async()=>{
      await save(backup.pieces,backup.assets,null,true)
      return ()=>{go(0);toast('Diary restored')}
    })
  } finally {
    busy=false
    if ($('#backupFile')) {$('#backupFile').value='';$('#reading').textContent=''}
  }
}
async function extra(action,id,p) {
  switch(action) {
    case 'camera':case 'choose':return $('#'+action).click()
    case 'remove':return draft.remove(id)
    case 'from':return editRecipe(p,'detail',lookup(id))
    case 'to':return editRecipe(lookup(id),'book',p)
    case 'up':case 'down':case 'drop':case 'layer': {
      const layers=readLayers()
      if (action==='layer') layers.push(blankLayer())
      else if (action==='drop') layers.splice(+id,1)
      else {
        const index=+id+(action==='up'?-1:1)
        ;[layers[index],layers[id]]=[layers[id],layers[index]]
      }
      drawLayers(layers)
      if (action==='layer') all('[name=glaze]').at(-1).focus()
      return
    }
    case 'calendar': {
      const f=new FormData($('form'))
      const next={...p,check:f.get('check'),cover:+f.get('cover')}
      if (!validCheck(next.check,p.history[0].date) || evening(next.check)<=new Date()) throw Error('Select a check with a future reminder.')
      return download(new Blob([calendar(next)],{type:'text/calendar;charset=utf-8'}),'trim-'+next.check.slice(0,10)+'.ics')
    }
    case 'signout':return cloud.signOut()
    case 'export':{
      busy=true
      const el=$('[data-act=export]')
      el.disabled=true
      el.textContent='Preparing backup…'
      try { download(await db.backup(),'clay-diary-'+day()+'.clay') }
      finally {
        busy=false
        el.disabled=false
        el.textContent=$('#backupFile')?'Download backup':'Download current diary'
      }
      return
    }
    case 'import':return $('#backupFile').click()
    case 'persist': {
      const granted=await navigator.storage.persist()
      $('#storage').textContent=granted?'Persistent storage granted. Keep making backups.':'Storage protection wasn’t granted. Keep regular backups.'
      return
    }
    case 'notify':{
      if (db.sampleMode) return
      if (localStorage.getItem('alerts')==='yes' && Notification.permission==='granted') localStorage.removeItem('alerts')
      else if (await Notification.requestPermission()==='granted') {
        localStorage.setItem('alerts','yes')
        await checkReminders()
      }
      return settings()
    }
  }
}
