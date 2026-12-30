// Supabase Auth REST and PostgREST. Keep each page bound to one sign-in,
// including during token rotation and when another tab changes accounts.
export function session(url, key, leave) {
  const name = 'clay-auth-'+url
  const pending = name+'-verifier'
  const load = () => JSON.parse(localStorage.getItem(name))
  const expired = 'Your session ended. Sign in again.'
  let stamp = load()?.stamp

  const current = () => {
    const state = load()
    if (!stamp || state?.stamp!==stamp) {
      leave()
      throw Error(expired)
    }
    return state
  }
  window.addEventListener('storage', e=>{
    if ((!e.key || e.key===name) && load()?.stamp!==stamp) leave()
  })
  window.addEventListener('pageshow',e=>{ if (e.persisted) leave() })
  window.addEventListener('pagehide',()=>{ if (stamp) document.body.replaceChildren() })

  async function request(path, body, token, timeout=45000) {
    let response
    try {
      const headers = {apikey:key,'Content-Type':'application/json'}
      if (token) headers.Authorization='Bearer '+token
      response = await fetch(url+path,{
        headers, method:body?'POST':'GET', body:JSON.stringify(body),
        cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
        signal:AbortSignal.timeout(timeout)
      })
    } catch {
      throw Error('Connection lost. Reconnect and refresh to check your last save.')
    }
    if (response.ok) return response.status===204 ? null : response.json()
    const status = response.status
    const messages = {
      401:expired, 403:'Access denied. Check account and email settings.',
      404:'The private diary is unavailable. Check the database setup.',
      413:'Photo limit reached. Keep images and previews under 24 MiB per diary.',
      422:'Check for missing or repeated photos.',
      429:'Too many requests. Wait before trying again.'
    }
    let message = messages[status] || 'Couldn’t sync. Check the connection and diary limits.'
    if (status!==429) {
      if (path.startsWith('/auth/v1/otp')) message='Couldn’t send email. Check the address and pilot email limits.'
      if (path.includes('/verify') || path.includes('grant_type=pkce'))
        message='Invalid or expired code or link. Use the latest email in the browser that requested it.'
    }
    throw Object.assign(Error(message),{status})
  }

  async function send(email) {
    const verifier = crypto.randomUUID()+crypto.randomUUID()
    const hash = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))
    const challenge = btoa(String.fromCharCode(...new Uint8Array(hash)))
      .replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
    await request('/auth/v1/otp?redirect_to='+encodeURIComponent(location.origin+'/'),{
      email,create_user:true,code_challenge:challenge,code_challenge_method:'s256'
    })
    localStorage.setItem(pending,verifier)
  }

  function store(data) {
    if (!data?.access_token || !data.refresh_token || !data.user?.id || data.user.is_anonymous)
      throw Error(expired)
    const state = {stamp, owner:data.user.id, access:data.access_token, refresh:data.refresh_token,
      expires:Date.now()+1000*data.expires_in}
    localStorage.setItem(name,JSON.stringify(state))
    return state
  }
  async function signIn(email, token, code) {
    const verifier = localStorage.getItem(pending)
    if (code && !verifier) throw Error('Open the link in the browser where you requested it, or request a new email.')
    const data = code ?
      await request('/auth/v1/token?grant_type=pkce',{auth_code:code,code_verifier:verifier}) :
      await request('/auth/v1/verify',{type:'email',email,token})
    if (load()?.stamp) return leave()
    stamp = crypto.randomUUID()
    store(data)
    localStorage.removeItem(pending)
  }

  async function access(stale) {
    const state = current()
    if (state.access!==stale && state.expires>Date.now()+60000) return state.access
    // Re-read under a cross-tab lock so only one request rotates a refresh token.
    return navigator.locks.request(name,async()=>{
      const before = current()
      if (before.access!==stale && before.expires>Date.now()+60000) return before.access
      let data
      try {
        data = await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:before.refresh})
      } catch (err) {
        if ([400,401,403].includes(err.status)) end()
        throw err
      }
      current()
      if (data.user?.id!==before.owner) { end(); throw Error(expired) }
      return store(data).access
    })
  }
  async function authorized(path, body) {
    const token = await access()
    let result
    try { result=await request(path,body,token) }
    catch (err) {
      if (err.status!==401) throw err
      result=await request(path,body,await access(token))
    }
    current()
    return result
  }

  function end() {
    if (stamp && load()?.stamp===stamp) {
      localStorage.removeItem(name)
      localStorage.removeItem(pending)
    }
    stamp=undefined
    leave()
  }
  async function signOut() {
    const state=current()
    localStorage.removeItem(name)
    localStorage.removeItem(pending)
    stamp=undefined
    document.body.textContent='Signing out…'
    try {
      await request('/auth/v1/logout?scope=local',{},state.access,3000)
    } catch { /* Offline sign-out still removes this browser’s session. */ }
    leave()
  }
  async function user() {
    const profile=await authorized('/auth/v1/user')
    if (profile.id!==current().owner || !profile.email || profile.is_anonymous) { end(); throw Error(expired) }
    return profile
  }
  return {send, signIn, signOut, user, active:()=>!!stamp,
    rpc:(name,body)=>authorized('/rest/v1/rpc/'+name,body)}
}
