import {session} from './session.js'
import {url,key} from './config.js'

const $ = selector=>document.querySelector(selector)
const query = new URLSearchParams(location.search)
const code = query.get('code')
const badLink = query.has('error') || !!location.hash
if (location.search || location.hash) history.replaceState(null,'','/')
$('.binding').innerHTML='<i></i>'.repeat(18)
const form=$('#login')
const [email,token,send,change]=form.elements
const feedback=$('#feedback'), hint=$('#hint'), intro=hint.textContent
const status=$('#account span')
let auth

function notice(text, warning=false) {
  status.textContent=text
  status.classList.toggle('warn',warning)
}
function leave() {
  document.body.replaceChildren()
  location.replace('/')
}

async function open() {
  form.hidden=true
  feedback.textContent='Opening your diary…'
  const [profile,{createShelf},db] = await Promise.all([auth.user(),import('./cloud.js'),import('./storage.js')])
  const shelf=createShelf(auth.rpc)
  await shelf.refresh()
  db.connect({...shelf,id:profile.id,email:profile.email,signOut:auth.signOut,
    async refresh(canApply) {
      notice('Refreshing…')
      try {
        const result=await shelf.refresh(canApply)
        if (result) notice(result==='later'?'Refresh after editing':'Private diary · Up to date')
        return result
      } catch (err) { notice('Refresh failed',true); throw err }
    },
    async save(...args) {
      notice('Saving…')
      try {
        await shelf.save(...args)
        notice('Private diary · Saved')
      } catch (err) { notice('Check your last save',true); throw err }
    }
  })
  $('#signout').onclick=auth.signOut
  window.addEventListener('offline',()=>notice('Offline · Reconnect to save',true))
  const app=await import('./app.js')
  await app.ready
  $('.welcome').remove()
  $('.brand').disabled=false
  document.body.classList.remove('cover')
  $('#account').hidden=false
}
function fail(err) {
  feedback.textContent=err.message
  if (auth?.active()) {
    form.hidden=true
    $('#help').hidden=false
    $('#help button').onclick=auth.signOut
    hint.textContent='Your session is saved. We couldn’t open the diary.'
  }
}
function mode(verify) {
  email.disabled=verify
  email.parentElement.hidden=verify
  change.hidden=token.parentElement.hidden=token.disabled=!verify
  token.value=''
  hint.textContent=verify?'Check '+email.value+'. Open the link in this browser or enter the code if your email includes one.':intro
  send.textContent=verify?'Open my diary':'Send sign-in email'
  feedback.textContent=''
}
change.onclick=()=>{mode(false);email.focus()}
form.onsubmit=async e=>{
  e.preventDefault()
  if (send.disabled) return
  change.disabled=send.disabled=true
  try {
    if (token.disabled) {
      feedback.textContent='Sending…'
      await auth.send(email.value.trim())
      mode(true)
      token.focus()
    } else {
      feedback.textContent='Checking code…'
      await auth.signIn(email.value.trim(),token.value.trim())
      await open()
    }
  } catch (err) { fail(err) }
  finally { change.disabled=send.disabled=false }
}
async function start() {
  if (!url || !key) throw Error('Sign-in isn’t configured yet. Try either sample below.')
  if (!navigator.locks || !crypto.subtle || !AbortSignal.timeout) throw Error('Use a current browser with a secure connection for sign-in.')
  auth=session(url,key,leave)
  if (auth.active()) return open()
  form.hidden=false
  mode(false)
  if (badLink) throw Error('That link couldn’t be verified. Request a new email.')
  if (code) {
    send.disabled=true
    feedback.textContent='Checking your link…'
    try {
      await auth.signIn(null,null,code)
      await open()
    } finally { send.disabled=false }
  }
}
start().catch(fail)
