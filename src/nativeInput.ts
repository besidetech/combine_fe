export function nativeInputTemplate(model:string):string {
  if(model==='wdp')return JSON.stringify({name:'Offerte da valutare',offers:[
    {id:'acquisto_1',prosumer:'prosumer_A',direction:'buy',minimum:0,maximum:2,price:.3},
    {id:'vendita_1',prosumer:'prosumer_B',direction:'sell',minimum:0,maximum:2,price:.15},
  ]},null,2)
  if(model==='bgp2')return JSON.stringify({name:'Scenari prezzo',prices:{mean:.22,sigma:.05,tariff:.15,betas:[.2,.4,.6,.8,1],direction:'sell'},scenarios:{count:50},seed:0},null,2)
  return JSON.stringify({name:'Profili energetici',deterministic:true,energy:{
    demand:Array(24).fill(1),renewable:Array(24).fill(0),purchase_tariffs:Array(24).fill(.25),sale_tariffs:Array(24).fill(.1),
    non_interruptible:[],interruptible:[],storages:[],
  },scenarios:{count:50,demand_sigma:.1,renewable_sigma:.1},seed:0},null,2)
}
