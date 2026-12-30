import { uid, photoIds, validPiece } from './diary.js'

let db
export let sampleMode = ''
export let account
export function connect(driver) {
  if (db || account) throw Error('This diary is already open.')
  account = driver
}
export async function openDiary(mode = '') {
  // The demo bootstrap selects a separate database before loading the app.
  if (db || account) return
  if (!mode && document.body.hasAttribute('data-hosted')) throw Error('Sign in to open a diary.')
  if (!['','tour','explore'].includes(mode)) throw Error('Unknown diary mode.')
  sampleMode = mode
  const name = mode ? 'clay-diary-sample-' + mode : 'clay-diary'
  const r = indexedDB.open(name,1)
  r.onupgradeneeded = () => {
    for (const key of ['pieces','photos','thumbs','alerts']) r.result.createObjectStore(key)
  }
  db = await result(r)
  db.onversionchange = () => db.close()
}
function result(request) {
  return new Promise((resolve,reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
function complete(t) {
  return new Promise((resolve,reject) => {
    t.oncomplete = resolve
    t.onabort = () => reject(t.error || Error('This piece changed in another tab. Reload the diary before editing.'))
  })
}
export const list = () => account ? account.list() : result(db.transaction('pieces').objectStore('pieces').getAll())
export const image = (id, full) => {
  if (account) return account.image(id,full)
  const store = full ? 'photos' : 'thumbs'
  return result(db.transaction(store).objectStore(store).get(id))
}

// Update metadata and only changed images in one transaction, even for a batch.
export async function save(pieces, assets = [], previous = null, replace = false) {
  if (!pieces.every(validPiece)) throw Error('Check the dates, title and glaze layers before saving.')
  if (account) return account.save(pieces,assets,previous,replace)
  const t = db.transaction(['pieces','photos','thumbs','alerts'],'readwrite')
  const done = complete(t)
  const entries = t.objectStore('pieces')
  if (previous) {
    const check = entries.get(previous.id)
    check.onsuccess = () => {
      if (check.result?.revision !== previous.revision) t.abort()
    }
    const kept = new Set(pieces.flatMap(photoIds))
    for (const id of photoIds(previous)) {
      if (!kept.has(id)) {
        t.objectStore('photos').delete(id)
        t.objectStore('thumbs').delete(id)
      }
    }
    if (!pieces.length) entries.delete(previous.id)
  }
  if (replace) {
    for (const key of ['pieces','photos','thumbs']) t.objectStore(key).clear()
  }
  for (const p of pieces) {
    p.revision = uid()
    entries.put(p,p.id)
  }
  for (const a of assets) {
    t.objectStore('photos').put(a.full,a.id)
    t.objectStore('thumbs').put(a.thumb,a.id)
  }
  await done
}

export async function claimAlert(p) {
  const t = db.transaction(['pieces','alerts'],'readwrite')
  const alerts = t.objectStore('alerts')
  const key = p.id + '/' + p.check.slice(0,10)
  const done = complete(t)
  let claimed = false
  const current = t.objectStore('pieces').get(p.id)
  current.onsuccess = () => {
    if (current.result?.revision !== p.revision) return
    const read = alerts.get(key)
    read.onsuccess = () => {
      if (!read.result) { alerts.put(true,key); claimed = true }
    }
  }
  await done
  return claimed
}

async function decode(file) {
  const url = URL.createObjectURL(file)
  try {
    const im = new Image()
    im.src = url
    await im.decode()
    return im
  } catch { throw Error('Can’t read this photo. Try a JPEG or PNG.') }
  finally { URL.revokeObjectURL(url) }
}
function resize(im, max, quality) {
  const canvas = document.createElement('canvas')
  const scale = Math.min(1,max/Math.max(im.width,im.height))
  canvas.width = Math.max(1,Math.round(im.width*scale))
  canvas.height = Math.max(1,Math.round(im.height*scale))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fffaf0'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(im,0,0,canvas.width,canvas.height)
  return new Promise((resolve,reject) => canvas.toBlob(blob => {
    canvas.width = canvas.height = 1
    if (blob) resolve(blob)
    else reject(Error('Could not resize this photo.'))
  },'image/jpeg',quality))
}
export async function processPhoto(file) {
  const im = await decode(file)
  const full = await resize(im,1600,.85)
  const thumb = await resize(im,500,.77)
  im.src = ''
  return {id:uid(),full,thumb}
}

// The file is a short header, a UTF-8 index and raw JPEGs. Blob slices keep
// large libraries out of base64 strings. Thumbnails are regenerated on restore.
const magic = 'CLAY01\n'
async function localSnapshot() {
  const t = db.transaction(['pieces','photos'])
  return Promise.all([
    result(t.objectStore('pieces').getAll()), result(t.objectStore('photos').getAllKeys()),
    result(t.objectStore('photos').getAll())
  ])
}
export async function backup() {
  const [pieces,keys,photos] = await (account ? account.snapshot() : localSnapshot())
  const files = keys.map((id,i) => [id,photos[i].size])
  const index = new Blob([JSON.stringify({pieces,files})])
  return new Blob([magic,String(index.size).padStart(10,'0'),index,...photos],{type:'application/octet-stream'})
}
export async function readBackup(file, progress) {
  const invalid = Error('Invalid or incomplete Clay Diary backup. Nothing was changed.')
  try {
    const header = await file.slice(0,17).text()
    let offset = 17 + Number(header.slice(7))
    if (!header.startsWith(magic) || !Number.isSafeInteger(offset) || offset > file.size || offset > 50000000) throw invalid
    const {pieces,files} = JSON.parse(await file.slice(17,offset).text())
    if (!Array.isArray(pieces) || !pieces.length || !pieces.every(validPiece) ||
        new Set(pieces.map(p => p.id)).size !== pieces.length || !Array.isArray(files)) throw invalid
    const ids = new Set(pieces.flatMap(photoIds))
    if (ids.size !== files.length || ids.size !== pieces.flatMap(photoIds).length) throw invalid
    const assets = []
    for (const [id,size] of files) {
      if (!ids.delete(id) || !Number.isSafeInteger(size) || size < 2 || offset+size > file.size) throw invalid
      const full = file.slice(offset,offset+size,'image/jpeg')
      if (new DataView(await full.slice(0,2).arrayBuffer()).getUint16(0) !== 65496) throw invalid
      const im = await decode(full)
      if (im.width > 1600 || im.height > 1600) throw invalid
      assets.push({id,full,thumb:await resize(im,500,.77)})
      im.src = ''
      offset += size
      progress(assets.length,files.length)
    }
    if (offset !== file.size) throw invalid
    return {pieces,assets}
  } catch { throw invalid }
}
