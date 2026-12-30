import { uid, photoIds, validPiece } from './diary.js'

const conflict = () => Object.assign(Error('This shelf changed. Copy any unsaved notes, then close the panel to refresh before editing again.'), {status:409})
const uuid = value => typeof value==='string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value)

async function encode(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let data = ''
  for (let i=0; i<bytes.length; i+=8192) data += String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(data)
}

function check(entries) {
  const ids = entries.flatMap(photoIds)
  if (entries.length>500 || new Blob([JSON.stringify(entries)]).size>1048576)
    throw Error('Diary limit reached. Keep up to 500 pieces and 1 MiB of notes and details.')
  if (!entries.every(validPiece) || !ids.every(uuid) || new Set(ids).size!==ids.length ||
      new Set(entries.map(p=>p.id)).size!==entries.length) throw Error('Invalid pieces or duplicate photos.')
}

// A new instance belongs to one verified session. No disk mirror or upload queue.
// Reads are installed only if the UI is still showing the snapshot we started with.
export function createShelf(rpc) {
  let revision, pieces = [], saving = false, reading = 0
  const cache = new Map()

  async function refresh(canApply = ()=>true) {
    const request = ++reading
    const shelf = await rpc('clay_read', {})
    if (request!==reading) return
    if (shelf!==null && (!uuid(shelf?.revision) || !Array.isArray(shelf.pieces)))
      throw Error('Couldn’t read the private diary. Check the database setup.')
    const next = shelf?.revision ?? null
    if (saving || !canApply()) return 'later'
    if (next===revision) return 'same'
    const entries = shelf?.pieces ?? []
    check(entries)
    pieces = entries
    revision = next
    cache.clear()
    return 'changed'
  }

  async function save(changes, assets, previous, replace) {
    if (revision===undefined || saving) throw Error('Wait for the diary to finish syncing.')
    if (previous && pieces.find(p=>p.id===previous.id)?.revision!==previous.revision) throw conflict()
    const entries = replace ? [] : pieces.filter(p=>p.id!==previous?.id)
    const updated = changes.map(p=>({...p, revision:uid()}))
    entries.push(...updated)
    check(entries)
    let size = 0
    for (const a of assets) {
      if (a.full.size>3145728 || a.thumb.size>358400) throw Error('Photo too large. Try a smaller image.')
      size += a.full.size + a.thumb.size
    }
    if (size>25165824) throw Error('Keep photos and previews within 24 MiB per diary.')
    saving = true
    ++reading
    try {
      const additions = []
      for (const a of assets) additions.push({id:a.id, image:await encode(a.full), thumb:await encode(a.thumb)})
      const next = await rpc('clay_write',{expected:revision,entries,additions})
      if (!uuid(next)) throw Error('Save not confirmed. Refresh to check your diary.')
      revision = next
      pieces = entries
      // Undo uses the new piece revision as its precondition.
      changes.forEach((p,i)=>p.revision=updated[i].revision)
      if (replace) cache.clear()
      const keep = new Set(entries.flatMap(photoIds))
      for (const id of cache.keys()) if (!keep.has(id)) cache.delete(id)
      for (const a of assets) cache.set(a.id,{thumb:a.thumb,full:a.full})
    } catch (err) {
      if (err.status===409) throw conflict()
      throw err
    } finally { saving = false; ++reading }
  }

  async function image(id, full=false) {
    const key = full?'full':'thumb'
    const expected = revision
    if (!expected || !uuid(id)) throw conflict()
    if (!cache.has(id)) cache.set(id,{})
    const item = cache.get(id)
    if (item[key]) return item[key]
    const data = await rpc('clay_image',{photo:id,large:full,expected})
    if (revision!==expected) return
    if (!data) throw conflict()
    // PostgreSQL inserts newlines in base64 text.
    const bytes = Uint8Array.from(atob(data),c=>c.charCodeAt(0))
    return item[key] = new Blob([bytes],{type:'image/jpeg'})
  }

  async function snapshot() {
    const expected = revision
    const keys = pieces.flatMap(photoIds)
    const photos = []
    for (const id of keys) {
      const blob = await image(id,true)
      if (!blob || revision!==expected) throw conflict()
      photos.push(blob)
    }
    return [pieces,keys,photos]
  }
  return {refresh, save, image, snapshot, list:()=>pieces.slice()}
}
