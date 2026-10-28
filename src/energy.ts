import type { Dataset } from './api'

export function domain(d:Dataset,name:string) {return d.sets[d.aliases[name]??name]??[]}
export function selectedDevices(original:Dataset,loads:string[],interruptible:string[]):Dataset {
  const d=structuredClone(original)
  for (const [dim,selected] of [['k',loads],['j',interruptible]] as const) {
    const set=d.aliases[dim]??dim
    d.sets[set]=d.sets[set].filter(label=>selected.includes(label))
    for(const [name,dims] of Object.entries(d.dimensions)) {
      const positions=dims.flatMap((v,i)=>(d.aliases[v]??v)===set?[i]:[])
      if(positions.length) d.parameters[name]=Object.fromEntries(Object.entries(d.parameters[name]).filter(([key])=>positions.every(i=>selected.includes(key.split('.')[i]))))
    }
  }
  return d
}

export function resizeHorizon(original:Dataset,hours:number):Dataset {
  if(!Number.isInteger(hours)||hours<1||hours>1000)throw new Error('L’orizzonte deve comprendere da 1 a 1000 periodi.')
  const d=structuredClone(original),previous=domain(d,'t'),set=d.aliases.t??'t'
  if(!previous.length)throw new Error('Periodi non disponibili')
  // Preserve imported labels and therefore resource patches for unchanged periods.
  const periods=previous.slice(0,hours)
  let next=1
  while(periods.length<hours) {const label=`t${next++}`;if(!previous.includes(label))periods.push(label)}
  d.sets[set]=periods
  for(const [name,dims] of Object.entries(d.dimensions)) {
    const position=dims.findIndex(v=>(d.aliases[v]??v)===set)
    if(position<0)continue
    const values:Record<string,number>={}
    for(const [key,value] of Object.entries(original.parameters[name])) {
      const indices=key.split('.'),index=previous.indexOf(indices[position])
      for(let hour=index;hour<hours;hour+=previous.length) {
        indices[position]=periods[hour];values[indices.join('.')]=value
      }
    }
    d.parameters[name]=values
  }
  return d
}
