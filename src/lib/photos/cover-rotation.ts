export const coverRotationDelay=(position:number)=>6500+(position%7)*100;
export function nextCoverIndex(current:number,count:number,failed:ReadonlySet<number>):number|null{
  for(let step=1;step<count;step++){const next=(current+step)%count;if(!failed.has(next))return next;}
  return null;
}
