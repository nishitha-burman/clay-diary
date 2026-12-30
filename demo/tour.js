import { prepareSamples } from './samples.js'

const params = new URLSearchParams(location.search)
const guided = params.has('tour') && !params.has('explore')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const modal = document.querySelector('dialog')
const bar = document.createElement('div')
bar.id = 'tour'
bar.innerHTML = '<strong>Sample diary</strong><span role="status">Setting up…</span><button type="button" disabled>Stop</button>'
const label = bar.querySelector('span')
const control = bar.querySelector('button')
let running = guided
let ready = false

// A modal dialog makes the rest of the page inert. Keep Stop accessible inside it.
function host() {
  const parent = modal.open ? modal : document.body
  if (bar.parentNode !== parent) parent.prepend(bar)
  bar.classList.toggle('inside',modal.open)
}
host()
new MutationObserver(host).observe(modal,{childList:true,attributes:true,attributeFilter:['open']})

function stop(done=false) {
  running=false
  document.querySelectorAll('.tapped').forEach(el=>el.classList.remove('tapped'))
  host()
  label.textContent = done ? 'Your turn!' : 'Explore freely'
  control.textContent = guided ? 'Replay' : 'Play tour'
  control.disabled = !ready
}

for (const name of ['pointerdown','keydown','wheel','touchstart']) {
  window.addEventListener(name,e=>{
    if (running && e.isTrusted && !bar.contains(e.target)) stop()
  },{passive:true,capture:true})
}
control.onclick = () => {
  if (running) stop()
  else location.assign('./?tour')
}

const delay = ms => new Promise(resolve=>setTimeout(resolve,ms))
function center(el) {
  el?.scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'})
}
function tile(name) {
  return [...document.querySelectorAll('.tile')].find(el=>el.querySelector('h3').textContent===name)
}
async function tap(target,text) {
  if (!running) return false
  const el = typeof target==='string' ? document.querySelector(target) : target
  if (!el) { stop(); return false }
  center(el)
  await delay(430)
  if (!running) return false
  el.classList.add('tapped')
  await delay(720)
  el.classList.remove('tapped')
  if (!running) return false
  el.click()
  host()
  label.textContent=text
  return true
}

async function run() {
  if (!running) return stop()
  label.textContent='1 / 5 · Trim check'
  await delay(3300)
  if (!await tap(tile('Daisy mug'),'2 / 5 · Piece history')) return
  await delay(2400)
  if (!running) return
  center(modal.querySelector('.timeline'))
  await delay(4300)
  if (!await tap('dialog [data-act="close"]','3 / 5 · Finished pieces')) return
  if (!await tap('[data-act="view:1"]','3 / 5 · Finished pieces')) return
  await delay(2300)
  if (!await tap(tile('Berry mug'),'4 / 5 · Glaze layers')) return
  await delay(1800)
  if (!running) return
  center(modal.querySelector('.layers'))
  await delay(4000)
  if (!await tap('dialog [data-act="close"]','5 / 5 · What I learned')) return
  if (!await tap('[data-act="view:2"]','5 / 5 · What I learned')) return
  await delay(1800)
  if (!await tap(tile('Olive bud vase'),'5 / 5 · What I learned')) return
  await delay(4100)
  if (!await tap('dialog [data-act="close"]','Back to the shelf')) return
  if (!await tap('[data-act="view:0"]','Your turn!')) return
  stop(true)
}

try {
  await prepareSamples(guided?'tour':'explore')
  const app = await import('./app.js')
  await app.ready
  await document.fonts.ready
  ready=true
  control.disabled=false
  await run()
} catch (err) {
  console.error(err)
  label.textContent='Couldn’t open the sample diary.'
  control.textContent='Retry'
  control.disabled=false
  control.onclick=()=>location.reload()
}
