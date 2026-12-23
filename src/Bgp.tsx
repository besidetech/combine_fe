import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api, post } from './api'
import type { Row, Run } from './api'
import { Card, ErrorBox, Heading, Table, n } from './ui'
import { loadTimeLabels, periodLabel } from './forms'

export const bgpLabel = (model:string) => ({bgp1:'BGP-Q',bgp2:'BGP-P',bgp:'BGP · Q → P'}[model]??model.toUpperCase())

export function BgpTabs({mode}:{mode:string}) {
  return <div className="bgp-paths" role="navigation" aria-label="Percorsi BGP">
    {[
      ['bgp1','quantita','BGP-Q · Quantità','Pianifica energia, carichi e accumulo'],
      ['bgp2','prezzi','BGP-P · Prezzi','Determina i prezzi di acquisto o vendita'],
      ['bgp','completo','Percorso completo','Dalle quantità alle offerte da confermare'],
    ].map(([key,path,label,description])=><Link key={key} to={`/bgp/${path}`} aria-current={mode===key?'page':undefined} className={mode===key?'selected':''}><strong>{label}</strong><span>{description}</span></Link>)}
  </div>
}

export type PriceSettings = {delta:number;mean:number;sigma:number;scenarios:number;seed:number;betas?:number[]}
export function PricingFields({value,onChange}:{value:PriceSettings;onChange:(v:PriceSettings)=>void}) {
  const fields=([['mean','Prezzo di mercato atteso · €/kWh',undefined,'any',undefined],['sigma','Deviazione standard prezzo',0,'any',undefined],['scenarios','Scenari prezzo per ora',1,1,1000],['delta','Preferenza prezzo · delta',0,.01,undefined],['seed','Seed scenari',0,1,4294967295]] as const)
  const render=(advanced:boolean)=>fields.filter(([key])=>['delta','seed'].includes(key)===advanced).map(([key,label,min,step,max])=><label key={key}>{label}<input type="number" required min={min} max={max} step={step} value={value[key]} onChange={e=>onChange({...value,[key]:+e.target.value})}/></label>)
  return <fieldset><legend>BGP-P · Parametri dei prezzi</legend><div className="form-grid">{render(false)}</div><details><summary>Preferenza prezzo e riproducibilità</summary><p className="muted">Delta pesa la preferenza per la frazione beta nella funzione obiettivo. Il seed permette di riprodurre gli scenari Python.</p><div className="form-grid">{render(true)}</div></details></fieldset>
}

export function PricingResult({result}:{result:Row}) {
  return <Card title={`BGP-P · Prezzo suggerito di ${result.direction==='buy'?'acquisto':'vendita'}`}>
    <div className="metric">{n(result.price)} <small>€/kWh</small></div>
    <p>Frazione beta: {n(result.beta)} · Accettazione stimata sugli scenari: {n(Number(result.acceptance_probability)*100,1)}%</p>
    <p className="muted">La stima non rappresenta un’offerta già accettata dal mercato.</p>{Number(result.acceptance_probability)===0&&<p className="notice">Nessuno scenario di prezzo caricato accetta questa alternativa. Puoi esaminare le alternative e rivedere i dati prima di confermare.</p>}<Table rows={result.candidates as Row[]} columns={[["id","Alternativa"],["beta","Beta"],["price","Prezzo €/kWh"],["objective","Obiettivo",v=>n(v,8)]]}/>
  </Card>
}

export function HourlyPricingResults({rows,onContinue}:{rows:Row[];onContinue:()=>void}) {
  return <Card title="BGP-P · Prezzi per ora">
    <p>Ogni prezzo è calcolato sulla quantità determinata da BGP-Q. Apri il dettaglio per confrontare le alternative.</p>
    <Table rows={rows} columns={[["hour","Ora"],["direction","Tipo",v=>v==='buy'?'Acquisto':'Vendita'],["quantity","Quantità kWh"],["price","Prezzo €/kWh"],["pricing","Accettazione stimata",v=>`${n(Number((v as Row).acceptance_probability)*100,1)}%`]]}/>
    {rows.map(row=><details className="hour-price" key={`${row.hour}-${row.direction}`}><summary><span>Dettaglio prezzo</span> · {n(row.hour)} · {row.direction==='buy'?'Acquisto':'Vendita'}</summary><PricingResult result={row.pricing as Row}/></details>)}
    {!rows.length&&<p>Non ci sono quantità da acquistare o vendere: nessun prezzo da determinare.</p>}
    <div className="actions end"><button onClick={onContinue}>Verifica offerte →</button></div>
  </Card>
}

export function QuantityResult({result,start}:{result:Row;start:string}) {
  const hourly=result.hourly as Row[]
  const times=loadTimeLabels(start,hourly.length)
  return <>
    <div className="kpis"><div><small>Costo netto</small><strong>{n(result.objective)}</strong><span>€ · BGP-Q</span></div><div><small>Costo acquisti</small><strong>{n(result.cost)}</strong><span>€</span></div><div><small>Ricavi vendite</small><strong>{n(result.revenue)}</strong><span>€</span></div></div>
    <div className="kpis"><div><small>Acquisto totale</small><strong>{n(hourly.reduce((sum,row)=>sum+Number(row.purchase),0))}</strong><span>kWh nell’orizzonte</span></div><div><small>Vendita totale</small><strong>{n(hourly.reduce((sum,row)=>sum+Number(row.sale),0))}</strong><span>kWh nell’orizzonte</span></div><div><small>Orizzonte</small><strong>{hourly.length}</strong><span>periodi</span></div></div>
    <Card title="BGP-Q · Pianificazione energetica"><div className="chart"><ResponsiveContainer width="100%" height={300}><BarChart data={hourly}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="hour"/><YAxis unit=" kWh"/><Tooltip/><Legend/><Bar dataKey="purchase" name="Acquisto" fill="#245b49"/><Bar dataKey="sale" name="Vendita" fill="#c7a954"/></BarChart></ResponsiveContainer></div><QuantityTable hourly={hourly}/></Card>
    {Number(result.storage)!==0&&<Card title="Livello medio dell’accumulo"><ResponsiveContainer width="100%" height={230}><LineChart data={hourly}><XAxis dataKey="hour"/><YAxis unit=" kWh"/><Tooltip/><Line type="monotone" dataKey="storage_level" name="Livello" stroke="#245b49" dot={false}/></LineChart></ResponsiveContainer></Card>}
    <Card title="Carichi pianificati">{(result.non_interruptible as Row[]).length>0&&<><h3>Schedulabili non interrompibili</h3><LoadTable times={times} rows={result.non_interruptible as Row[]}/></>}{(result.interruptible as Row[]).length>0&&<><h3>Interrompibili</h3><LoadTable times={times} rows={result.interruptible as Row[]}/></>}{!(result.non_interruptible as Row[]).length&&!(result.interruptible as Row[]).length&&<p>Nessun carico flessibile selezionato.</p>}</Card>
  </>
}
function QuantityTable({hourly}:{hourly:Row[]}) {
  return <Table rows={hourly} columns={[["hour","Ora"],["purchase","Acquisto kWh"],["sale","Vendita kWh"],["storage_in","Accumulo in kWh"],["storage_out","Accumulo out kWh"],["storage_level","Livello kWh"]]}/>
}
function LoadTable({rows,times}:{rows:Row[];times:string[]}) {
  return <Table rows={rows} columns={[
    ["id","Carico"],
    ["starts","Ore di attivazione",v=>Array.isArray(v)&&v.length?v.map(i=>times[Number(i)]).join(', '):'—'],
    ["energy","Consumo per ora",v=><span className="energy-row">
      {(v as number[]).map((x,i)=><span key={i}>{times[i]} → {n(x,3)} kWh</span>)}
    </span>]
  ]}/>
}
function tomorrow() {const d=new Date();d.setDate(d.getDate()+1);d.setHours(0,0,0,0);return new Date(d.getTime()-d.getTimezoneOffset()*60_000).toISOString().slice(0,16)}

export function PricingContinuationPage({aggregationId}:{aggregationId:string}) {
  const {id}=useParams(),nav=useNavigate(),[query,setQuery]=useSearchParams()
  const [source,setSource]=useState<Run|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const [start,setStart]=useState(tomorrow),[limit,setLimit]=useState(120)
  const [settings,setSettings]=useState<PriceSettings>({delta:.05,mean:.22,sigma:.05,scenarios:50,seed:0})
  useEffect(()=>{
    let live=true
    setSource(null);setError('')
    api<Run>(`/runs/${id}`).then(async r=>{
      let cached:{start?:string;limit?:number;settings?:PriceSettings}={}
      try{cached=JSON.parse(localStorage.getItem(`combine_pricing_draft:${r.owner}:${r.id}`)??'{}')}catch{/* Start with validated defaults. */}
      const copy=query.get('copy')
      if(copy){const previous=await api<Run>(`/runs/${copy}`);if(previous.snapshot.source_run_id!==r.id)throw new Error('La richiesta da duplicare usa quantità differenti.');const p=previous.snapshot.params;const stamp=new Date(String(p.start_at));cached={settings:{...(p.pricing as PriceSettings),delta:Number(p.delta),seed:Number(p.seed)},start:new Date(stamp.getTime()-stamp.getTimezoneOffset()*60000).toISOString().slice(0,16),limit:Number(p.time_limit)}}
      if(live){setSettings({delta:.05,mean:.22,sigma:.05,scenarios:50,seed:Number(r.snapshot.params.seed??0),...cached.settings});setStart(cached.start??tomorrow());setLimit(cached.limit??120);setSource(r);if(copy)setQuery({}, {replace:true})}
    }).catch(e=>{if(live)setError(e.message)})
    return()=>{live=false}
  },[id,query])
  useEffect(()=>{if(source){try{localStorage.setItem(`combine_pricing_draft:${source.owner}:${source.id}`,JSON.stringify({start,limit,settings}))}catch{setError('Bozza prezzi non salvata: spazio del browser insufficiente.')}}},[source,start,limit,settings])
  const valid=source?.model==='bgp1'&&source.state==='succeeded'&&!!source.result
  const sameAggregation=source?.aggregation_id===aggregationId
  async function submit(e:React.FormEvent) {
    e.preventDefault();if(!valid||!sameAggregation)return
    setBusy(true);setError('')
    try {
      const {delta,seed,...pricing}=settings
      const run=await post<Run>(`/runs/${id}/price`,{start_at:new Date(start).toISOString(),delta,seed,time_limit:limit,pricing})
      nav(`/runs/${run.id}`)
    } catch(e){setError((e as Error).message)} finally {setBusy(false)}
  }
  return <>
    <Heading eyebrow="PIANIFICAZIONE / BGP-P" title="Dalle quantità ai prezzi.">Determina i prezzi orari sulle quantità già calcolate da BGP-Q.</Heading>
    <BgpTabs mode="bgp2"/><ErrorBox error={error}/>
    {source&&!valid&&<ErrorBox error="Occorre un’elaborazione BGP-Q completata. Apri un risultato valido dallo storico."/>}
    {source&&!sameAggregation&&<ErrorBox error="Seleziona l’aggregazione dell’elaborazione originale per continuare."/>}
    {valid&&source&&<>
      <Card title="01 · Quantità di origine"><p>Elaborazione <Link to={`/runs/${source.id}`}>BGP-Q · {source.id.slice(0,8)} ↗</Link>. Le quantità restano quelle di questo risultato; vengono calcolati soltanto i prezzi.</p><QuantityTable hourly={(source.result!.hourly as Row[]).map(row=>({...row,hour:periodLabel(Number(row.hour))}))}/></Card>
      <form onSubmit={submit}><Card title="02 · BGP-P e offerte orarie"><div className="form-grid"><label>Inizio dell’orizzonte<input type="datetime-local" step="3600" required value={start} onChange={e=>setStart(e.target.value)}/></label><label>Tempo massimo · secondi<input type="number" min="1" max="900" required value={limit} onChange={e=>setLimit(+e.target.value)}/></label></div><PricingFields value={settings} onChange={setSettings}/><p>Viene calcolato un prezzo per ogni quantità di acquisto o vendita. Potrai verificare le proposte prima di confermarne l’invio al catalogo.</p><div className="actions end"><button disabled={busy||!sameAggregation}>{busy?'Preparazione…':'Calcola prezzi · BGP-P →'}</button></div></Card></form>
    </>}
  </>
}
