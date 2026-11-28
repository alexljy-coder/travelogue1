'use client';
import {useEffect,useRef,useState} from 'react';
import {Photograph,type PhotographPhoto} from './photograph';
import {coverRotationDelay,nextCoverIndex} from '@/lib/photos/cover-rotation';
type Frame={index:number;token:number;ready:boolean};
export function CityCover({covers,position}:{covers:PhotographPhoto[];position:number}){
 const root=useRef<HTMLDivElement>(null);
 const [allowed,setAllowed]=useState(false);
 const [current,setCurrent]=useState<Frame>({index:0,token:0,ready:true});
 const [incoming,setIncoming]=useState<Frame|null>(null);
 const [failed,setFailed]=useState<ReadonlySet<number>>(new Set());
 const fading=allowed&&!!incoming?.ready;
 useEffect(()=>{
  if(covers.length<2||!root.current||!('IntersectionObserver' in window))return;
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');let visible=false;
  const update=()=>setAllowed(visible&&!motion.matches&&document.visibilityState==='visible');
  const observer=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??false;update();},{threshold:0.05});
  observer.observe(root.current);motion.addEventListener('change',update);document.addEventListener('visibilitychange',update);
  return()=>{observer.disconnect();motion.removeEventListener('change',update);document.removeEventListener('visibilitychange',update);};
 },[covers.length]);
 useEffect(()=>{
  if(!allowed||incoming)return;
  const next=nextCoverIndex(current.index,covers.length,failed);if(next===null)return;
  const timer=setTimeout(()=>setIncoming({index:next,token:current.token+1,ready:false}),coverRotationDelay(position));
  return()=>clearTimeout(timer);
 },[allowed,incoming,current,covers.length,position,failed]);
 useEffect(()=>{
  if(!fading||!incoming)return;
  const timer=setTimeout(()=>{setCurrent(incoming);setIncoming(null);},700);
  return()=>clearTimeout(timer);
 },[fading,incoming]);
 const frames=incoming?[current,incoming]:[current];
 return <div ref={root} className="world-cover" style={{aspectRatio:`${covers[0].width}/${covers[0].height}`}} data-rotating={allowed&&nextCoverIndex(current.index,covers.length,failed)!==null}>
 {frames.map(frame=><div key={frame.token} className="world-cover-frame" data-visible={!failed.has(frame.index)&&(frame.token===current.token?!fading:fading)} aria-hidden="true">
 <Photograph photo={covers[frame.index]} sizes="(max-width: 600px) calc(100vw - 32px), (max-width: 740px) calc((100vw - 64px) / 2), (max-width: 1000px) calc((100vw - 112px) / 2), calc((min(100vw, 1440px) - 144px) / 3)"
 onLoad={()=>setIncoming(next=>next?.token===frame.token&&!next.ready?{...next,ready:true}:next)}
 onError={()=>{setFailed(previous=>new Set([...previous,frame.index]));if(frame.token!==current.token)setIncoming(null);}}/>
 </div>)}
 </div>;
}
