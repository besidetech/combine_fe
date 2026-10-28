import type { ReactNode } from 'react'
import type { Row } from './api'

export const n = (v:unknown,d=4) => typeof v==='number'?v.toLocaleString('it-IT',{maximumFractionDigits:d}):String(v??'—')
export const date = (v:unknown) => v?new Date(String(v)).toLocaleString('it-IT'):'—'
export function ErrorBox({error}:{error:string}) {return error?<div role="alert" className="error">{error}</div>:null}
export function Heading({eyebrow,title,children}:{eyebrow:string;title:string;children?:ReactNode}) {return <header className="heading"><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{children&&<p>{children}</p>}</header>}
export function Table({rows,columns}:{rows:Row[];columns:[string,string,((v:unknown,row:Row)=>ReactNode)?][]}) {return <div className="table-wrap"><table><thead><tr>{columns.map(([key,label])=><th key={key}>{label}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={String(row.id??i)}>{columns.map(([key,,render])=><td key={key}>{render?render(row[key],row):n(row[key])}</td>)}</tr>)}</tbody></table>{!rows.length&&<p className="empty">Nessun dato disponibile.</p>}</div>}
export function Card({title,children}:{title?:string;children:ReactNode}) {return <section className="card">{title&&<h2>{title}</h2>}{children}</section>}
