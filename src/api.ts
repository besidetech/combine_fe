import { accessToken, logout } from './auth'
export type Dataset = {sets:Record<string,string[]>;aliases:Record<string,string>;dimensions:Record<string,string[]>;parameters:Record<string,Record<string,number>>;scalars:Record<string,number>}
export type Aggregation = {id:string;name:string;role:string}
export type Input = {id:string;name:string;model:string;dataset?:Dataset;metadata?:Record<string,unknown>}
export type Row = Record<string, unknown>
export type Run = {id:string;name?:string;owner?:string;input_id?:string|null;aggregation_id:string;model:string;state:string;created_at:string;started_at?:string|null;finished_at:string|null;objective?:number;error:string|null;result:Record<string,unknown>|null;snapshot:{name?:string;source_run_id?:string;dataset:Dataset;params:Record<string,unknown>}}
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
    throw new Error(readableError(error.detail))
  }
  return response.json()
}
export const post = <T>(path:string,body:unknown={}) => api<T>(path,{method:'POST',body:JSON.stringify(body)})
export async function download(path:string,name:string) {
  const response=await fetch(`/api/v1${path}`,{headers:{Authorization:`Bearer ${await accessToken()}`}})
  if (!response.ok) throw new Error('Download non disponibile')
  const url=URL.createObjectURL(await response.blob()),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)
}

export function readableError(detail:unknown):string {
  if(typeof detail==='string')return detail
  const labels:Record<string,string>={name:'Nome',minimum:'Quantità minima',maximum:'Quantità massima',price:'Prezzo',offers:'Offerte',energy:'Profili',prices:'Prezzi',scenarios:'Scenari',probabilities:'Probabilità',start_at:'Inizio orizzonte',capacity:'Capacità',initial:'Energia iniziale',earliest:'Primo periodo',latest:'Ultimo periodo',time_limit:'Tempo massimo',seed:'Seed',count:'Numero scenari',storage:'Accumulo',pv_size:'Taglia fotovoltaico'}
  if(Array.isArray(detail))return detail.map(item=>{const field=(item.loc??[]).filter((p:unknown)=>!['body','query'].includes(String(p))).map((p:string|number)=>typeof p==='number'?`riga ${p+1}`:labels[p]??p).join(' · ');const message=String(item.msg??'Valore non valido').replace(/^Value error, /,'').replace('Field required','Campo obbligatorio').replace(/Input should be greater than or equal to (.+)/,'Inserisci un valore maggiore o uguale a $1').replace(/Input should be less than or equal to (.+)/,'Inserisci un valore minore o uguale a $1').replace('Input should be a finite number','Inserisci un numero finito').replace('Input should be a valid number, unable to parse string as a number','Inserisci un numero valido');return `${field?field+': ':''}${message}`}).join('\n')
  return 'Impossibile completare la richiesta. Verifica i dati e riprova.'
}
