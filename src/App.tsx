import { createContext, useContext, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { api, post } from './api'
import type { Aggregation, Dataset, Proposal, Row, Run } from './api'
import { authMode, hasSession, login, logout } from './auth'
import { ModelWizard } from './ModelWizard'
import { DashboardView, HistoryView, OffersView, DataView } from './WorkspacePages'
import { DatasetFields } from './DatasetFields'
import { periodLabel } from './forms'
import { Card, ErrorBox, Heading, Table, date, n } from './ui'
import { PricingContinuationPage, PricingResult, QuantityResult, HourlyPricingResults, bgpLabel } from './Bgp'

const Workspace = createContext<{aggregation:Aggregation|null;refresh:()=>void;select:(id:string)=>void}>({aggregation:null,refresh:()=>{},select:()=>{}})
const status:Record<string,string>={queued:'In coda',running:'In elaborazione',succeeded:'Completata',failed:'Errore',infeasible:'Non ammissibile',unbounded:'Illimitata',timeout:'Tempo esaurito',interrupted:'Interrotta',cancelled:'Annullata',cancel_requested:'Annullamento'}
const active = (s:string) => ['queued','running','cancel_requested'].includes(s)
function Badge({state}:{state:string}) {return <span className={`badge ${state}`}>{status[state]??state}</span>}

function Login({onAuthenticated}:{onAuthenticated:()=>void}) {
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[mode,setMode]=useState<'keycloak'|'local'|null>(null),nav=useNavigate()
  useEffect(()=>{authMode().then(setMode).catch(e=>setError(e.message))},[])
  async function submit(e:FormEvent<HTMLFormElement>) {e.preventDefault();setBusy(true);setError('');const f=new FormData(e.currentTarget);try {await login(String(f.get('username')),String(f.get('password')));onAuthenticated();nav('/')} catch(e){setError(String(e instanceof Error?e.message:e))} finally {setBusy(false)}}
  return <div className="login"><div className="login-story"><Link to="/" className="brand">c<span>✳</span>mbine</Link><div><div className="eyebrow">ENERGIA CHE CONNETTE</div><h1>Le tue risorse.<br/>Un mercato condiviso.</h1><p>Pianifica i consumi, prepara le offerte e coordina gli scambi nella tua comunità energetica.</p></div><small>COMBINE · Piattaforma per le comunità energetiche</small></div><div className="login-form"><form onSubmit={submit}><div className="eyebrow">BENVENUTO</div><h2>Accedi al tuo spazio</h2><p>{mode==='local'?'Accesso temporaneo: usa admin / admin.':mode==='keycloak'?'Usa le credenziali del tuo account Electro.':'Caricamento accesso…'}</p><ErrorBox error={error}/><label>Nome utente<input name="username" autoComplete="username" required/></label><label>Password<input name="password" type="password" autoComplete="current-password" required/></label><button disabled={busy||mode===null}>{busy?'Accesso…':'Accedi →'}</button><small>{mode==='local'?'Accesso locale temporaneo.':mode==='keycloak'?'Accesso tramite il servizio di identità Electro.':''}</small></form></div></div>
}

export default function App() {
  const [aggregations,setAggregations]=useState<Aggregation[]>([]),[selected,setSelected]=useState(localStorage.getItem('combine_aggregation')??''),[error,setError]=useState(''),[username,setUsername]=useState('')
  const [authenticated,setAuthenticated]=useState(hasSession),[menuOpen,setMenuOpen]=useState(false)
  function refresh() {if(!authenticated)return;api<Aggregation[]>('/aggregations').then(rows=>{setAggregations(rows);setSelected(current=>rows.some(r=>r.id===current)?current:rows[0]?.id??'')}).catch(e=>setError(e.message))}
  useEffect(()=>{refresh();if(authenticated)api<{username:string}>('/me').then(u=>setUsername(u.username)).catch(e=>setError(e.message))},[authenticated])
  useEffect(()=>{localStorage.setItem('combine_aggregation',selected)},[selected])
  const aggregation=aggregations.find(a=>a.id===selected)??null
  return <Routes><Route path="/login" element={authenticated?<Navigate to="/"/>:<Login onAuthenticated={()=>setAuthenticated(true)}/>}/><Route path="/*" element={!authenticated?<Navigate to="/login"/>:<Workspace.Provider value={{aggregation,refresh,select:setSelected}}><div className="shell"><aside><Link className="brand" to="/">c<span>✳</span>mbine</Link><div className="nav-label">IL TUO SPAZIO</div><button className="mobile-menu secondary" aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}>Menu ☰</button><nav className={menuOpen?'open':''} onClick={()=>setMenuOpen(false)}><NavLink to="/" end>◫ <span>Panoramica</span></NavLink><NavLink to="/bgp">↗ <span>Prepara offerte · BGP</span></NavLink><NavLink to="/wdp">⇄ <span>Mercato locale · WDP</span></NavLink><NavLink to="/offers">▤ <span>Catalogo offerte</span></NavLink><NavLink to="/history">◷ <span>Storico richieste</span></NavLink><NavLink to="/data">▦ <span>Dati e comunità</span></NavLink></nav><div className="aside-note"><span className="dot"/> Comunità energetiche<br/><small>Pianificazione e scambi locali</small></div></aside><div className="main"><div className="topbar"><select aria-label="Aggregazione attiva" value={selected} onChange={e=>setSelected(e.target.value)}><option value="" disabled>Seleziona un'aggregazione</option>{aggregations.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><div className="account">{username}<button className="text" onClick={logout}>Esci</button></div></div><main><ErrorBox error={error}/><Routes><Route path="/" element={<Dashboard/>}/><Route path="/bgp" element={<Navigate to="/bgp/completo" replace/>}/>{([["quantita","bgp1"],["prezzi","bgp2"],["completo","bgp"]] as const).map(([path,mode])=><Route key={path} path={`/bgp/${path}`} element={<ModelPage key={`${mode}-${selected}`} kind="bgp" mode={mode}/>}/>)}<Route path="/bgp/prezzi/da/:id" element={<PricingContinuationPage aggregationId={selected}/>}/><Route path="/wdp" element={<ModelPage key={`wdp-${selected}`} kind="wdp"/>}/><Route path="/history" element={<History/>}/><Route path="/runs/:id" element={<RunPage/>}/><Route path="/offers" element={<Offers/>}/><Route path="/data" element={<DataPage/>}/><Route path="*" element={<Navigate to="/"/>}/></Routes></main></div></div></Workspace.Provider>}/></Routes>
}

function Dashboard() {const {aggregation}=useContext(Workspace);return <DashboardView aggregation={aggregation}/>}
function History() {const {aggregation}=useContext(Workspace);return <HistoryView aggregation={aggregation}/>}

function DatasetEditor({value,onChange,readOnly=false}:{value:Dataset;onChange:(d:Dataset)=>void;readOnly?:boolean}) {
  const [raw,setRaw]=useState(false),[text,setText]=useState(''),[error,setError]=useState('')
  function edit(name:string,key:string,number:number) {onChange({...value,parameters:{...value.parameters,[name]:{...value.parameters[name],[key]:number}}})}
  return <><div className="actions"><span className="muted">I dati modificati saranno salvati con la richiesta.</span><button className="text" onClick={()=>{setRaw(!raw);setText(JSON.stringify(value,null,2))}}>{raw?'Editor tabellare':'Editor JSON completo'}</button></div>{raw?<><textarea aria-label="Dataset JSON" readOnly={readOnly} className="json-editor" value={text} onChange={e=>setText(e.target.value)}/><button className="secondary" disabled={readOnly} onClick={()=>{try {onChange(JSON.parse(text));setError('');setRaw(false)} catch {setError('JSON non valido')}}}>Applica dataset</button><ErrorBox error={error}/></>:<div className="parameter-groups">{Object.entries(value.parameters).map(([name,values])=><details key={name}><summary>{name} <small>({value.dimensions[name].join(', ')}) · {Object.keys(values).length} valori</small></summary><div className="parameter-grid">{Object.entries(values).map(([key,v])=><label key={key}>{key}<input aria-label={`${name} ${key}`} type="number" step="any" readOnly={readOnly} value={v} onChange={e=>edit(name,key,Number(e.target.value))}/></label>)}</div></details>)}</div>}</>
}

function ModelPage({mode='wdp'}:{kind:'wdp'|'bgp';mode?:'wdp'|'bgp'|'bgp1'|'bgp2'}) {const {aggregation}=useContext(Workspace);return <ModelWizard aggregation={aggregation} mode={mode}/>}

function RunPage() {
  const {id}=useParams(),nav=useNavigate()
  const [run,setRun]=useState<Run|null>(null),[error,setError]=useState(''),[proposals,setProposals]=useState<Proposal[]>([]),[selected,setSelected]=useState<string[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
  const [resultTab,setResultTab]=useState('quantities'),[clock,setClock]=useState(Date.now())
  function refresh() {api<Run>(`/runs/${id}`).then(setRun).catch(e=>setError(e.message));api<Proposal[]>(`/runs/${id}/proposals`).then(setProposals).catch(e=>setError(e.message))}
  useEffect(()=>{setRun(null);setError('');setSelected([]);setMessage('');setResultTab('quantities')},[id])
  useEffect(()=>{refresh();if(run&&!active(run.state))return;const timer=setInterval(refresh,2500);return()=>clearInterval(timer)},[id,run?.state])
  useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer)},[])
  async function action(path:string) {setBusy(true);setError('');try {const r=await post<Run>(`/runs/${id}/${path}`);if(path==='retry')nav(`/runs/${r.id}`);else refresh()} catch(e){setError((e as Error).message)} finally {setBusy(false)}}
  async function confirm() {setBusy(true);setError('');try {await post(`/runs/${id}/confirm`,{proposal_ids:selected});setSelected([]);setMessage('Offerte confermate e disponibili nel catalogo.');refresh()} catch(e){setError((e as Error).message)} finally {setBusy(false)}}
  const result=run?.result, quantities=(result?.quantities??result) as Row|undefined
  const pricing=(result?.proposals??[]) as Row[]
  const start=String(run?.snapshot.params.start_at??'')
  const timed=(rows:Row[])=>rows.map(row=>({...row,hour:periodLabel(Number(row.hour),start||undefined)}))
  const displayQuantities=quantities?{...quantities,hourly:timed(quantities.hourly as Row[]??[])}:undefined
  const selectedProposals=proposals.filter(p=>selected.includes(p.id))
  return <>
    <Heading eyebrow="RICHIESTA" title={run?String(run.snapshot.name??`${bgpLabel(run.model)} · ${run.id.slice(0,8)}`):'Caricamento…'}>{run?`${run.snapshot.source_run_id?'BGP-P da BGP-Q':bgpLabel(run.model)} · ${run.id.slice(0,8)}`:'Input e risultati conservati per questa elaborazione.'}</Heading>
    <ErrorBox error={error}/>
    {run&&<>
      <div className="run-bar"><Badge state={run.state}/><span>Creata {date(run.created_at)}</span>{active(run.state)?<button className="secondary" disabled={busy} onClick={()=>action('cancel')}>Annulla elaborazione</button>:<button className="secondary" disabled={busy} onClick={()=>action('retry')}>Ripeti identico</button>}</div>
      {active(run.state)&&<p className="execution-status" role="status">{run.state==='queued'?'In attesa del worker.':run.state==='cancel_requested'?'Annullamento richiesto.':'Ottimizzazione in corso.'} Tempo trascorso: {Math.max(0,Math.floor((clock-new Date(run.started_at??run.created_at).getTime())/1000))} s. Puoi uscire dalla pagina e riaprire il calcolo dallo storico.</p>}
      {run.state==='infeasible'&&<p>Con questi dati il modello non trova una pianificazione che rispetti tutti i vincoli. Controlla domanda, scenari, finestre dei carichi e accumulo.</p>}
      {run.error&&<ErrorBox error={run.error}/>}
      <div className="actions"><Link className="button secondary" to={run.snapshot.source_run_id?`/bgp/prezzi/da/${run.snapshot.source_run_id}?copy=${run.id}`:`${run.model==='wdp'?'/wdp':run.model==='bgp2'?'/bgp/prezzi':run.model==='bgp1'?'/bgp/quantita':'/bgp/completo'}?duplicate=${run.id}`}>Duplica e modifica →</Link><Link to="/history">Torna allo storico</Link></div>
      {run.snapshot.source_run_id&&<p className="source-note">Quantità conservate da <Link to={`/runs/${run.snapshot.source_run_id}`}>BGP-Q · {run.snapshot.source_run_id.slice(0,8)} ↗</Link>.</p>}
      <details className="card"><summary>Input e parametri della richiesta</summary><dl className="review-grid"><dt>Nome</dt><dd>{String(run.snapshot.name??'Elaborazione')}</dd><dt>Modello</dt><dd>{bgpLabel(run.model)}</dd><dt>Inizio</dt><dd>{date(run.snapshot.params.start_at)}</dd></dl><DatasetFields model={run.model==='bgp'?'bgp1':run.model} value={run.snapshot.dataset} onChange={()=>{}} readOnly/><details><summary>Dettagli tecnici avanzati</summary><pre>{JSON.stringify(run.snapshot.params,null,2)}</pre><DatasetEditor value={run.snapshot.dataset} onChange={()=>{}} readOnly/></details></details>
      {run.model==='bgp1'&&run.state==='succeeded'&&result&&<Card title="Continua con BGP-P"><p>Usa queste quantità per determinare i prezzi orari di acquisto e vendita, poi scegli le offerte da inviare al catalogo.</p><Link className="button" to={`/bgp/prezzi/da/${run.id}`}>Continua con BGP-P →</Link></Card>}
      {result&&<>
        {run.model==='bgp'&&<div className="segmented result-tabs" role="tablist" aria-label="Risultati BGP">{[['quantities','Quantità · BGP-Q'],['prices','Prezzi · BGP-P'],['confirmation',`Conferma offerte (${proposals.length})`]].map(([key,label])=><button key={key} role="tab" onKeyDown={e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const keys=['quantities','prices','confirmation'];const index=e.key==='Home'?0:e.key==='End'?2:(keys.indexOf(resultTab)+(e.key==='ArrowRight'?1:2))%3;setResultTab(keys[index]);document.getElementById(`tab-${keys[index]}`)?.focus()}}} tabIndex={resultTab===key?0:-1} aria-selected={resultTab===key} aria-controls={`result-${key}`} id={`tab-${key}`} className={resultTab===key?'selected':''} onClick={()=>setResultTab(key)}>{label}</button>)}</div>}
        {run.model==='wdp'?<>
          <div className="kpis four">{[['Quantità scambiata',result.quantity,'kWh'],['Prezzo acquisto',result.purchase_price,'€/kWh'],['Prezzo vendita',result.sale_price,'€/kWh'],['Surplus',result.surplus,'€']].map(([label,v,unit])=><div key={String(label)}><small>{String(label)}</small><strong>{n(v)}</strong><span>{String(unit)}</span></div>)}</div>
          <Card title={`Esito del mercato · obiettivo ${n(result.objective,6)}`}><div className="columns"><div><h3>Offerte di acquisto</h3><WdpTable rows={(result.purchases as Row[]).map(row=>({...row,maximum:row.maximum??run.snapshot.dataset.parameters.pqmax[String(row.id)]}))}/></div><div><h3>Offerte di vendita</h3><WdpTable rows={(result.sales as Row[]).map(row=>({...row,maximum:row.maximum??run.snapshot.dataset.parameters.sqmax[String(row.id)]}))}/></div></div></Card>
        </>:run.model==='bgp2'?<PricingResult result={result}/>:displayQuantities&&<div id="result-quantities" role={run.model==='bgp'?'tabpanel':undefined} aria-labelledby={run.model==='bgp'?'tab-quantities':undefined} hidden={run.model==='bgp'&&resultTab!=='quantities'}>{(run.model!=='bgp'||resultTab==='quantities')&&<QuantityResult result={displayQuantities!} start={start}/>}</div>}
        {run.model==='bgp'&&<>
          <div id="result-prices" role="tabpanel" aria-labelledby="tab-prices" hidden={resultTab!=='prices'}><HourlyPricingResults rows={timed(pricing)} onContinue={()=>setResultTab('confirmation')}/></div>
          <div id="result-confirmation" role="tabpanel" aria-labelledby="tab-confirmation" hidden={resultTab!=='confirmation'}><Card title="Conferma offerte"><p>Seleziona le proposte da inviare al mercato locale. Ogni proposta può generare una sola offerta.</p>{message&&<div className="success" role="status">{message}</div>}<div className="actions"><button className="text" onClick={()=>setSelected(proposals.filter(p=>!p.confirmed_at).map(p=>p.id))}>Seleziona tutte le nuove proposte</button><button className="text" onClick={()=>setSelected([])}>Deseleziona</button></div><div className="selection-summary" role="status">Selezionate {selectedProposals.length} proposte · acquisto {n(selectedProposals.filter(p=>p.direction==='buy').reduce((sum,p)=>sum+p.quantity,0))} kWh · vendita {n(selectedProposals.filter(p=>p.direction==='sell').reduce((sum,p)=>sum+p.quantity,0))} kWh{selectedProposals.length>0&&<> · da {date(selectedProposals[0].slot)} a {date(selectedProposals[selectedProposals.length-1].slot)}</>}</div><Link className="text-link" to={`/offers?run=${run.id}`}>Apri le offerte confermate nel catalogo →</Link><Table rows={proposals as unknown as Row[]} columns={[["id","Invia",v=>{const p=proposals.find(p=>p.id===v)!;return <input type="checkbox" aria-label={`Invia proposta ${v}`} disabled={!!p.confirmed_at} checked={selected.includes(String(v))} onChange={e=>setSelected(e.target.checked?[...selected,String(v)]:selected.filter(s=>s!==v))}/>}],["slot","Ora",date],["direction","Tipo",v=>v==='buy'?'Acquisto':'Vendita'],["quantity","kWh"],["price","€/kWh"],["confirmed_at","Stato",v=>v?'Inviata':'Da confermare']]}/><div className="actions end"><button disabled={busy||!selected.length} onClick={confirm}>Conferma {selected.length} offerte →</button></div></Card></div>
        </>}
      </>}
    </>}
  </>
}

function WdpTable({rows}:{rows:Row[]}) {return <Table rows={rows} columns={[["id","Offerta",(v,row)=>String(row.offer_id??v)],["prosumer","Prosumer",(v,row)=>v?n(v):(row.prosumers as string[]).join(', ')],["accepted","Esito",(v,row)=>!v||Number(row.quantity)<1e-7?'Esclusa':Number(row.quantity)+1e-7<Number(row.maximum)?'Parziale':'Completa'],["maximum","Richiesta max kWh"],["quantity","Assegnata kWh"]]}/>}

function Offers() {const {aggregation}=useContext(Workspace);return <OffersView aggregation={aggregation}/>}
function DataPage() {const {aggregation,refresh,select}=useContext(Workspace);return <DataView aggregation={aggregation} onCreated={id=>{select(id);refresh()}}/>}
