import {test, after} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, readFile, readdir, writeFile, rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {gzipSync} from 'node:zlib'
import {build} from '../build.js'
import {createPiece,uid} from '../public/diary.js'

const dir=await mkdtemp(join(tmpdir(),'clay-build-'))
after(()=>rm(dir,{recursive:true,force:true}))
await writeFile(join(dir,'package.json'),'{"type":"module"}')
const out=join(dir,'dist')
const env={SUPABASE_URL:'https://'+'x'.repeat(20)+'.supabase.co',
  SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'x'.repeat(24),VERCEL_ENV:'production'}
await build(out,env)
const {createShelf}=await import(pathToFileURL(join(out,'cloud.js')))
const read=file=>readFile(join(out,file),'utf8')

test('static routes, strict client configuration and a small initial download',async()=>{
  await assert.rejects(build(out,{VERCEL_ENV:'production'}),/publishable key/)
  await assert.rejects(build(out,{...env,SUPABASE_PUBLISHABLE_KEY:'private'}),/publishable key/)
  await assert.rejects(build(out,{...env,SUPABASE_URL:'https://invalid.test'}),/project URL/)
  const files=await readdir(out,{recursive:true})
  assert.ok(!files.some(f=>/^(sw\.js|server\.js|test|supabase|diary\.webmanifest|\.)|\.clay$/.test(f)))
  const page=await read('index.html')
  assert.match(page,/href="\/tour"/)
  assert.match(page,/href="\/explore"/)
  assert.match(page,/src="start.js"/)
  assert.ok(page.includes("connect-src 'self' "+env.SUPABASE_URL))
  for (const mode of ['explore','tour']) {
    const sample=await read(mode+'.html')
    assert.ok(sample.includes('data-hosted data-sample="'+mode+'"'))
    assert.match(sample,/src="tour.js"/)
    assert.doesNotMatch(sample,/start\.js|manifest|config\.js|supabase/)
  }
  let total=0, js=0
  const initial=['index.html','start.js','session.js','config.js','style.css','welcome.css','mug.svg','shelf.svg','fonts/nunito.woff2','fonts/dynapuff.woff2']
  for (const f of initial) {
    const raw=await readFile(join(out,f))
    const size=raw.length>600 && !f.endsWith('woff2')?gzipSync(raw).length:raw.length
    total+=size
    if (f.endsWith('.js')) js+=size
  }
  console.log('Welcome page bytes with gzip',total,'including JS',js)
  assert.ok(total<110*1024 && js<6*1024)
  await writeFile(join(out,'unexpected.txt'),'')
  await assert.rejects(build(out,env),/clean output/)
})

function piece(photos=[]) {
  return createPiece({title:'Mug',start:'2026-03-08',stage:0,check:'2026-03-09T15:00',cover:1,note:'',photos})
}

// These fixtures exercise the client contract without making network calls.
function fixture() {
  let data=null
  const photos=new Map()
  async function rpc(name,body) {
    if (name==='clay_read') return structuredClone(data)
    if (name==='clay_image') {
      if (body.expected!==data.revision) return null
      return photos.get(body.photo)[body.large?'image':'thumb']
    }
    assert.equal(name,'clay_write')
    if (body.expected!==(data?.revision??null)) throw Object.assign(Error(),{status:409})
    for (const a of body.additions) photos.set(a.id,a)
    data={pieces:structuredClone(body.entries),revision:uid()}
    return data.revision
  }
  return rpc
}

test('two devices, one owner, revision-bound photos and a stale first write',async()=>{
  const rpc=fixture()
  const phone=createShelf(rpc), desktop=createShelf(rpc), other=createShelf(fixture())
  for (const device of [phone,desktop,other]) await device.refresh()
  const photo={id:uid(),full:new Blob(['image']),thumb:new Blob(['thumb'])}
  const original=piece([photo.id])
  await phone.save([original],[photo])
  await assert.rejects(desktop.save([piece()],[]),{status:409})
  assert.deepEqual(desktop.list(),[])
  assert.equal(await desktop.refresh(()=>false),'later')
  assert.equal(await desktop.refresh(),'changed')
  assert.equal(await (await desktop.image(photo.id)).text(),'thumb')
  assert.equal(await (await desktop.snapshot())[2][0].text(),'image')
  assert.equal(await other.refresh(),'same')
  assert.deepEqual(other.list(),[])
  await phone.save([{...original,title:'Renamed'}],[],original)
  await assert.rejects(desktop.save([],[],original),{status:409})
  await assert.rejects(desktop.save([piece()],[],null,true),{status:409})
  await desktop.refresh()
  await assert.rejects(desktop.save([],[],original),{status:409})
  assert.equal(desktop.list()[0].title,'Renamed')
  await desktop.save([],[],desktop.list()[0])
  await phone.refresh()
  assert.deepEqual(phone.list(),[])
})

test('old reads, failed writes and invalid snapshots cannot replace saved data',async()=>{
  const rpc=fixture()
  let release, delay=false, offline=false
  const shelf=createShelf(async(name,args)=>{
    if (offline) throw Error('offline')
    const result=await rpc(name,args)
    if (delay && name==='clay_read') await new Promise(resolve=>release=resolve)
    return result
  })
  const p=piece()
  await assert.rejects(shelf.save([p],[]))
  await shelf.refresh()
  delay=true
  const old=shelf.refresh()
  await shelf.save([p],[])
  release()
  await old
  assert.deepEqual(shelf.list(),[p])
  offline=true
  await assert.rejects(shelf.save([],[],p),/offline/)
  await assert.rejects(shelf.refresh(),/offline/)
  assert.deepEqual(shelf.list(),[p])
  await assert.rejects(shelf.save([p,p],[]),/duplicate/)
  await assert.rejects(shelf.save(Array.from({length:501},()=>piece()),[]),/500/)
  await assert.rejects(shelf.save([piece()],[{full:{size:3145729}}]),/too large/)
  const invalid=createShelf(async()=>({revision:uid(),pieces:[{...piece(),stage:9}]}))
  await assert.rejects(invalid.refresh(),/Invalid/)
})

test('auth binds a page to its session, uses PKCE and drops tokens on sign-out',async t=>{
  const {session}=await import(pathToFileURL(join(out,'session.js')))
  const data=new Map(), calls=[]
  const globals={window:new EventTarget(),location:{origin:'https://example.invalid'},
    navigator:{locks:{request:(_,cb)=>cb()}},
    localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},
    document:{body:{}},
    fetch:async (address,options)=>{
      const path=new URL(address).pathname
      assert.equal(options.cache,'no-store')
      assert.equal(options.credentials,'omit')
      calls.push(path)
      const body=options.body && JSON.parse(options.body)
      if (path.endsWith('/otp')) {
        assert.equal(body.code_challenge_method,'s256')
        assert.ok(body.create_user)
        return Response.json({})
      }
      if (path.endsWith('/logout')) return new Response(null,{status:204})
      if (path.endsWith('/user')) return Response.json({id:'owner',email:'fixture'})
      if (path.endsWith('/verify')) assert.equal(body.type,'email')
      else if (body.auth_code) assert.ok(body.code_verifier)
      else assert.ok(body.refresh_token)
      return Response.json({access_token:uid(),refresh_token:uid(),expires_in:body.refresh_token?3600:5,user:{id:'owner'}})
    }}
  for (const [k,v] of Object.entries(globals)) {
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,k)
    Object.defineProperty(globalThis,k,{configurable:true,value:v})
    t.after(()=>descriptor ? Object.defineProperty(globalThis,k,descriptor) : delete globalThis[k])
  }
  const client=()=>session(env.SUPABASE_URL,env.SUPABASE_PUBLISHABLE_KEY,()=>{})
  const first=client()
  await assert.rejects(first.signIn(null,null,'code'),/browser/)
  await first.send('fixture')
  await first.signIn(null,null,'code')
  assert.equal((await first.user()).id,'owner')
  const oldTab=client()
  await first.signOut()
  assert.equal(data.size,0)
  const next=client()
  await next.send('fixture')
  await next.signIn('fixture','123456')
  await assert.rejects(oldTab.rpc('clay_write',{}),/session/)
  assert.ok(!calls.includes('/rest/v1/rpc/clay_write'))
  assert.equal(calls.filter(path=>path.endsWith('/token')).length,2)
})
