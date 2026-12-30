import {copyFile, mkdir, readFile, readdir, writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('.',import.meta.url))
const assets={
  public:['app.js','art.js','diary.js','storage.js','style.css','mug.svg','shelf.svg',
    'fonts/dynapuff.woff2','fonts/nunito.woff2','fonts/dynapuff-LICENSE.txt','fonts/nunito-LICENSE.txt'],
  demo:['tour.js','tour.css','samples.js',...['peach','olive','pasta','blue','berry','daisy'].map(n=>'photos/'+n+'.jpg')],
  web:['start.js','session.js','cloud.js','welcome.css']
}

export function samplePage(html,route='') {
  return html.replace('<title>Clay Diary</title>', '<title>Clay Diary · Sample diary</title>')
    .replace('<link rel="manifest" href="diary.webmanifest">', '<link rel="stylesheet" href="tour.css">')
    .replace('src="app.js"', 'src="tour.js"')
    .replace('<body>',route ? '<body data-sample="'+route+'">' : '<body>')
}

// Emit only known assets. No local service worker, manifest, env files or source tree.
export async function build(out,env) {
  const url=env.SUPABASE_URL || '', key=env.SUPABASE_PUBLISHABLE_KEY || ''
  if (url || key || env.VERCEL_ENV==='production') {
    if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url) || !/^sb_publishable_[a-zA-Z0-9_-]{20,}$/.test(key))
      throw Error('Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to a project URL and public publishable key.')
  }
  const allowed=new Set([...Object.values(assets).flat(),'config.js','index.html','tour.html','explore.html','fonts','photos'])
  await mkdir(out,{recursive:true})
  for (const entry of await readdir(out,{recursive:true,withFileTypes:true})) {
    const file=join(entry.parentPath || entry.path,entry.name).slice(out.length+1)
    if (entry.isSymbolicLink() || !allowed.has(file)) throw Error('Unexpected file. Use a clean output directory.')
  }
  for (const dir of ['fonts','photos']) await mkdir(join(out,dir),{recursive:true})
  for (const [dir,files] of Object.entries(assets)) {
    for (const file of files) await copyFile(join(root,dir,file),join(out,file))
  }
  const write=(file,body)=>writeFile(join(out,file),body)
  const src=await readFile(join(root,'public/index.html'),'utf8')
  const html=src.replace('this local diary','Clay Diary')
  const page=(markup,origin='')=>markup.replace('<body','<body data-hosted')
    .replace('<head>',`<head>\n  <meta http-equiv="Content-Security-Policy" content="connect-src 'self' ${origin}">`)
  const welcome=await readFile(join(root,'web/welcome.html'),'utf8')
  await write('index.html',page(html.replace('rel="manifest" href="diary.webmanifest"','rel="stylesheet" href="welcome.css"')
    .replace('src="app.js"','src="start.js"')
    .replace('<body>','<body class="cover">')
    .replace('<button class="brand"', '<button disabled class="brand"')
    .replace('</header>','</header>\n'+welcome),url))
  for (const route of ['tour','explore']) await write(route+'.html',page(samplePage(html,route)))
  await write('config.js',`export const url=${JSON.stringify(url)}, key=${JSON.stringify(key)}\n`)
  console.log('Static diary built. '+(url?'Public configuration included.':'Sample only. Sign-in is disabled.'))
}
if (process.argv[1]===fileURLToPath(import.meta.url)) await build(join(root,'dist'),process.env)
