const tokenKey = 'combine_tokens'
type Tokens = {access_token: string; refresh_token?: string; expires_in: number; expires_at: number; provider?: 'keycloak'|'local'}
const endpoint = `${import.meta.env.VITE_KEYCLOAK_URL ?? '/auth'}/realms/${import.meta.env.VITE_KEYCLOAK_REALM ?? 'electro-test'}/protocol/openid-connect/token`
const client = import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? 'electro-fe'
let refreshing: Promise<string> | null = null
function stored(): Tokens | null {try {return JSON.parse(sessionStorage.getItem(tokenKey) ?? 'null')} catch {return null}}
async function exchange(values: Record<string,string>) {
  const config=await authConfiguration()
  if(config.mode!=='keycloak') throw new Error('La modalità di accesso è cambiata: accedi nuovamente.')
  const response = await fetch(config.token_endpoint??endpoint, {method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:config.client_id??client,...values})})
  if (!response.ok) throw new Error(response.status === 400 || response.status === 401 ? 'Credenziali non valide o sessione scaduta.' : 'Servizio di accesso non disponibile.')
  const data = await response.json() as Tokens
  data.expires_at = Date.now() + data.expires_in * 1000
  sessionStorage.setItem(tokenKey,JSON.stringify(data))
  return data.access_token
}
async function authConfiguration(): Promise<{mode:'keycloak'|'local';token_endpoint?:string;client_id?:string}> {
  const response = await fetch('/api/v1/auth/config')
  if (!response.ok) throw new Error('Servizio di accesso non disponibile.')
  return response.json()
}
export async function authMode(): Promise<'keycloak'|'local'> {return (await authConfiguration()).mode}
export async function login(username: string,password: string) {
  if (await authMode() === 'keycloak') return exchange({grant_type:'password',username,password,scope:'openid profile email'})
  const response = await fetch('/api/v1/auth/login', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})})
  if (!response.ok) throw new Error(response.status===401?'Credenziali non valide.':'Servizio di accesso non disponibile.')
  const data = await response.json() as Tokens
  data.expires_at = Date.now() + data.expires_in * 1000
  sessionStorage.setItem(tokenKey,JSON.stringify(data))
  return data.access_token
}
export function logout() {sessionStorage.removeItem(tokenKey); window.location.assign('/login')}
export function hasSession() {return stored() !== null}
export async function accessToken(): Promise<string> {
  const current = stored()
  if (!current) throw new Error('Accesso richiesto')
  if (current.expires_at > Date.now()+30_000) return current.access_token
  if (current.provider==='local'||!current.refresh_token) throw new Error('Sessione scaduta')
  if (!refreshing) refreshing = exchange({grant_type:'refresh_token',refresh_token:current.refresh_token}).finally(()=>{refreshing=null})
  return refreshing
}
