'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {Component,useEffect,useState,type ReactNode} from 'react';
import type {WorldMapData} from '@/lib/maps/model';
const Canvas=dynamic(()=>import('./world-map-canvas'),{ssr:false,loading:()=> <p role="status">Loading the World map…</p>});
export function MapFallback({message}:{message:string}){return <div className="world-map-fallback" role="status"><p>{message}</p><Link href="/world?view=grid" prefetch={false}>Explore cities in Grid view</Link></div>;}
class MapLoadBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<MapFallback message="The map could not be loaded. Your galleries remain available."/>:this.props.children;}
}
export function WorldMapPanel({initial}:{initial:WorldMapData}){
 const [data,setData]=useState(initial),[unavailable,setUnavailable]=useState(false),[mapFailed,setMapFailed]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();let disposed=false,pending=false;
  const refresh=async()=>{
   if(pending||document.visibilityState!=='visible')return;
   pending=true;
   const request=new AbortController(),relay=()=>request.abort();controller.signal.addEventListener('abort',relay,{once:true});
   const timeout=setTimeout(()=>request.abort(),15000);
   try{const response=await fetch('/world/data',{cache:'no-store',signal:request.signal});if(!response.ok)throw new Error('Unavailable');const next=await response.json() as WorldMapData;if(!Array.isArray(next.destinations)||!Array.isArray(next.markers)||!next.statistics)throw new Error('Invalid response');if(!disposed){setData(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);setUnavailable(false);}}
   catch{if(!disposed)setUnavailable(true);}
   finally{clearTimeout(timeout);controller.signal.removeEventListener('abort',relay);pending=false;}
  };
  // Fresh read on entry/back restoration as well as focus. No shared public cache.
  void refresh();const timer=setInterval(()=>void refresh(),30000);
  const visible=()=>{if(document.visibilityState==='visible')void refresh();};
  window.addEventListener('focus',visible);window.addEventListener('pageshow',visible);document.addEventListener('visibilitychange',visible);
  return()=>{disposed=true;controller.abort();clearInterval(timer);window.removeEventListener('focus',visible);window.removeEventListener('pageshow',visible);document.removeEventListener('visibilitychange',visible);};
 },[]);
 if(unavailable)return <MapFallback message="Map destinations are temporarily unavailable. Please try again or browse the Grid."/>;
 const statistics=data.statistics;
 return <section className="world-map-section" aria-label="World map">
  <dl className="world-map-stats"><div><dt title="Distinct archive Countries, including territories">Countries</dt><dd>{statistics.countries}</dd></div><div><dt title="Distinct published City records; Singapore markers are grouped">Destinations</dt><dd>{statistics.destinations}</dd></div></dl>
  {statistics.mappedDestinations<statistics.destinations&&<p className="world-map-note">{statistics.mappedDestinations} of {statistics.destinations} published destinations have coordinates. Their galleries remain available through Grid view or Singapore.</p>}
  {data.destinations.filter(row=>row.countryCode==='SG').length>1&&<p className="world-map-note">Singapore destinations share one marker linking to the home archive.</p>}
  {!statistics.destinations?<MapFallback message="No published destinations yet."/>:mapFailed?<MapFallback message="The map could not be displayed. Your galleries are available in Grid view."/>:<MapLoadBoundary><Canvas data={data} onFailure={()=>setMapFailed(true)}/></MapLoadBoundary>}
 </section>;
}
