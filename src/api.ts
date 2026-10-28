import { accessToken, logout } from './auth'
export type Dataset = {sets:Record<string,string[]>;aliases:Record<string,string>;dimensions:Record<string,string[]>;parameters:Record<string,Record<string,number>>;scalars:Record<string,number>}
export type Aggregation = {id:string;name:string;role:string}
export type Input = {id:string;name:string;model:string;dataset?:Dataset;metadata?:Record<string,unknown>}
export type Row = Record<string, unknown>
export type Run = {id:string;aggregation_id:string;model:string;state:string;created_at:string;finished_at:string|null;objective?:number;error:string|null;result:Record<string,unknown>|null;snapshot:{source_run_id?:string;dataset:Dataset;params:Record<string,unknown>}}
export type Proposal = {id:string;slot:string;direction:string;quantity:number;price:number;confirmed_at:string|null}
export async function api<T>(path:string,options:RequestInit={}):Promise<T> {
  let token:string
  try {token=await accessToken()} catch {logout(); throw new Error('Sessione scaduta')}
  const headers:Record<string,string> = {Authorization:`Bearer ${token}`}
  if (!(options.body instanceof FormData)) headers['Content-Type']='application/json'
  const response = await fetch(`/api/v1${path}`,{...options,headers:{...headers,...options.headers}})
  if (response.status===401) logout()
  if (!response.ok) {
    const error=await response.json().catch(()=>({detail:'Servizio non disponibile'}))
    throw new Error(typeof error.detail==='string'?error.detail:JSON.stringify(error.detail))
  }
  return response.json()
}
export const post = <T>(path:string,body:unknown={}) => api<T>(path,{method:'POST',body:JSON.stringify(body)})
export async function download(path:string,name:string) {
  const response=await fetch(`/api/v1${path}`,{headers:{Authorization:`Bearer ${await accessToken()}`}})
  if (!response.ok) throw new Error('Download non disponibile')
  const url=URL.createObjectURL(await response.blob()),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)
}
