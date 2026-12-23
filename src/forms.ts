import type { Dataset } from './api'
import { domain } from './energy.ts'

export type OfferDraft={id:string;prosumer:string;direction:'buy'|'sell';minimum:number;maximum:number;price:number}
export type LoadDraft={id:string;hourly_energy:number;duration:number;earliest:number;latest:number}
export type InterruptibleDraft={id:string;energy:number;max_hourly_energy:number;min_hourly_energy:number;earliest:number;latest:number}
export type StorageDraft={id:string;capacity:number;initial:number;retention:number;input_efficiency:number;output_efficiency:number;minimum_fraction:number;maximum_fraction:number;charge_fraction:number;discharge_fraction:number}
export type NativeDraft={name:string;deterministic:boolean;seed:number;scenarios:{count:number;demand_sigma:number;renewable_sigma:number;probabilities?:number[]|null};offers?:OfferDraft[];energy?:{demand:number[]|number[][];renewable:number[]|number[][];purchase_tariffs:number[]|number[][];sale_tariffs:number[]|number[][];non_interruptible:LoadDraft[];interruptible:InterruptibleDraft[];storages:StorageDraft[]};prices?:{mean:number;sigma:number;tariff:number;betas:number[];direction:'buy'|'sell';probabilities?:number[]|null}}
export function newDraft(model:string):NativeDraft {
  const base={name:'Nuova pianificazione',deterministic:true,seed:0,scenarios:{count:50,demand_sigma:.1,renewable_sigma:.1}}
  if(model==='wdp')return {...base,name:'Nuovo mercato',offers:[{id:'acquisto_1',prosumer:'Prosumer_A',direction:'buy',minimum:0,maximum:2,price:.3},{id:'vendita_1',prosumer:'Prosumer_B',direction:'sell',minimum:0,maximum:2,price:.15}]}
  if(model==='bgp2')return {...base,name:'Nuovi prezzi',prices:{mean:.22,sigma:.05,tariff:.15,betas:[.2,.4,.6,.8,1],direction:'sell'}}
  return {...base,energy:{demand:Array(24).fill(1),renewable:Array(24).fill(0),purchase_tariffs:Array(24).fill(.25),sale_tariffs:Array(24).fill(.1),non_interruptible:[],interruptible:[],storages:[]}}
}
export const matrix=(v:number[]|number[][]):number[][]=>Array.isArray(v[0])?v as number[][]:[v as number[]]
export function resizeProfiles(draft:NativeDraft,periods:number,days:number):NativeDraft {
  if(!draft.energy||!Number.isInteger(periods)||periods<1||periods>1000||!Number.isInteger(days)||days<1||days>1000)throw new Error('Usa da 1 a 1000 periodi e giornate tipo.')
  const copy=structuredClone(draft)
  for(const key of ['demand','renewable','purchase_tariffs','sale_tariffs'] as const){const source=matrix(draft.energy[key]);copy.energy![key]=Array.from({length:days},(_,g)=>Array.from({length:periods},(_,t)=>source[g%source.length][t%source[0].length]))}
  return copy
}
export function validateDraft(d:NativeDraft):string[] {
  const issues:string[]=[]
  const finite=(v:unknown):boolean=>typeof v==='number'?Number.isFinite(v):Array.isArray(v)?v.every(finite):v&&typeof v==='object'?Object.values(v).every(finite):true
  if(!finite(d))issues.push('I valori numerici devono essere finiti e validi.')
  if(!d.name.trim())issues.push('Assegna un nome ai dati.')
  if(d.offers){if(!d.offers.length)issues.push('Aggiungi almeno un’offerta.');if(new Set(d.offers.map(o=>o.id)).size!==d.offers.length)issues.push('I nomi delle offerte devono essere univoci.');d.offers.forEach((o,i)=>{if(!o.id.trim()||!o.prosumer.trim())issues.push(`Offerta ${i+1}: indica nome e prosumer.`);if(o.minimum>o.maximum)issues.push(`Offerta ${i+1}: la quantità minima supera la massima.`);if(o.maximum<=0||o.minimum<0||o.price<0)issues.push(`Offerta ${i+1}: controlla quantità e prezzo.`)})}
  if(d.energy){const e=d.energy,T=matrix(e.demand)[0]?.length??0;for(const [field,profile] of Object.entries(e).filter(([k])=>['demand','renewable','purchase_tariffs','sale_tariffs'].includes(k))){const rows=matrix(profile as number[]);if(!T||rows.length!==matrix(e.demand).length||rows.some(r=>r.length!==T||r.some(v=>!Number.isFinite(v))))issues.push(`Profilo ${field}: giorni e periodi devono coincidere.`)}
    for(const load of [...e.non_interruptible,...e.interruptible]){if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(load.id))issues.push(`Carico ${load.id}: usa lettere, numeri e underscore, iniziando con una lettera.`);if(load.earliest>load.latest||load.earliest<1||load.latest>T)issues.push(`Carico ${load.id}: la finestra deve essere compresa fra 1 e ${T}.`)}
    e.non_interruptible.forEach(l=>{if(l.duration<1||l.duration>l.latest-l.earliest+1)issues.push(`Carico ${l.id}: la durata non entra nella finestra.`)})
    e.storages.forEach(s=>{if(s.initial>s.capacity*s.maximum_fraction||s.initial<s.capacity*s.minimum_fraction)issues.push(`Accumulo ${s.id}: energia iniziale fuori dai limiti.`)})
  }
  if(!d.deterministic||d.prices){const p=d.scenarios.probabilities;if(p&&(p.length!==d.scenarios.count||p.some(v=>v<0)||Math.abs(p.reduce((a,b)=>a+b,0)-1)>1e-8))issues.push('Le probabilità devono corrispondere al numero di scenari e sommare a 1.')}
  if(d.prices&&(!d.prices.betas.length||d.prices.betas.some(b=>b<0||b>1)))issues.push('Le frazioni beta devono essere comprese fra 0 e 1.')
  return issues
}
export function pasteProfile(text:string):number[][] {
  const rows=text.trim().split(/\r?\n/).map(line=>line.split(/\t|;/).map(v=>Number(v.trim().replace(',','.'))))
  if(!rows.length||rows.some(r=>r.length!==4||r.some(v=>!Number.isFinite(v))))throw new Error('Incolla quattro colonne: consumo base previsto, produzione fotovoltaica prevista per 1 kW, tariffa acquisto e tariffa vendita. Usa tabulazioni o punto e virgola.')
  return rows
}
export function periodLabel(index:number,start?:string):string {
  if(!start)return `Periodo ${index+1}`
  const d=new Date(new Date(start).getTime()+index*3600_000)
  return Number.isNaN(d.getTime())?`Periodo ${index+1}`:d.toLocaleString('it-IT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
}
export function loadTimeLabels(start:string,count:number):string[] {
  const first=new Date(start)
  const last=new Date(first.getTime()+(count-1)*3600_000)
  const showDate=first.toDateString()!==last.toDateString()
  const format=new Intl.DateTimeFormat('it-IT',{
    ...(showDate?{day:'2-digit',month:'2-digit'} as const:{}),
    hour:'2-digit',minute:'2-digit'
  })
  return Array.from({length:count},(_,i)=>Number.isNaN(first.getTime())
    ?periodLabel(i)
    :format.format(first.getTime()+i*3600_000))
}
export function datasetSummary(d:Dataset,model:string) {
  return model==='wdp'?`${domain(d,'i').length} acquisti · ${domain(d,'j').length} vendite`:model==='bgp2'?`${domain(d,'s').length} scenari prezzo · ${domain(d,'i').length} alternative`:`${domain(d,'t').length} periodi · ${domain(d,'g').length===1?'1 giornata tipo':domain(d,'g').length+' giornate tipo'} · ${domain(d,'s').length>1?domain(d,'s').length+' scenari di incertezza':'1 scenario'} · ${domain(d,'k').length+domain(d,'j').length} carichi · ${domain(d,'m').length} accumuli`
}

export function normalizeDraft(raw:NativeDraft,model:string):NativeDraft {
  const base=newDraft(model),d={...base,...raw,scenarios:{...base.scenarios,...raw.scenarios}}
  if(model==='bgp1'){
    if(!raw.energy||!['demand','renewable','purchase_tariffs','sale_tariffs'].every(key=>Array.isArray(raw.energy![key as keyof NonNullable<NativeDraft['energy']>])))throw new Error('Specificare tutti i quattro profili energetici.')
    d.energy={...raw.energy,non_interruptible:raw.energy.non_interruptible??[],interruptible:raw.energy.interruptible??[],storages:(raw.energy.storages??[]).map(storage=>({...storage,retention:storage.retention??1,input_efficiency:storage.input_efficiency??1,output_efficiency:storage.output_efficiency??1,minimum_fraction:storage.minimum_fraction??0,maximum_fraction:storage.maximum_fraction??1,charge_fraction:storage.charge_fraction??1,discharge_fraction:storage.discharge_fraction??1}))}
  }
  if(model==='bgp2')d.prices={...base.prices!,...raw.prices}
  return d
}
