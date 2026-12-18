'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {GeoJSONSource,Map as LibreMap,Popup} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {BOUNDARIES_URL,markerCollection,polygonCode,destinationBounds,countryBounds,type CountryBoundaries,type WorldMapData,type MapMarker} from '@/lib/maps/model';

type Engine={map:LibreMap;boundaries:CountryBoundaries;popup:Popup|null;show:(markers:MapMarker[],coordinates?:[number,number])=>void};
export default function WorldMapCanvas({data,onFailure}:{data:WorldMapData;onFailure:()=>void}){
 const container=useRef<HTMLDivElement>(null),engine=useRef<Engine|null>(null),latest=useRef(data),failure=useRef(onFailure);
 const [ready,setReady]=useState(false),[announcement,setAnnouncement]=useState('');
 useEffect(()=>{latest.current=data;failure.current=onFailure;},[data,onFailure]);
 const reset=useCallback(()=>{const map=engine.current?.map;if(map){map.setRenderWorldCopies(false);map.fitBounds([[-180,-58],[180,78]],{padding:16,duration:0});setAnnouncement('World view');}},[]);
 const focusCountry=useCallback((code:string)=>{
  const active=engine.current;if(!active)return;
  const markerPoints=latest.current.markers.filter(marker=>polygonCode(marker.countryCode)===code);
  const bounds=destinationBounds(markerPoints)??countryBounds(active.boundaries,code);
  active.popup?.remove();active.popup=null;
  if(bounds){active.map.setRenderWorldCopies(bounds[0][0]<-180||bounds[1][0]>180);active.map.fitBounds(bounds,{padding:45,maxZoom:6,duration:0});}
  setAnnouncement(bounds?`Showing ${latest.current.countries.filter(country=>polygonCode(country.code)===code).map(country=>country.name).join(' and ')}.`:'These destinations do not have mapped coordinates. Use their gallery links below.');
 },[]);
 useEffect(()=>{
  if(!container.current)return;
  let disposed=false,settled=false,map:LibreMap|undefined,observer:ResizeObserver|undefined;
  const controller=new AbortController();
  const deadline=setTimeout(()=>{if(!disposed&&!settled)failure.current();},20000);
  (async()=>{
   try{
    const [lib,response]=await Promise.all([import('maplibre-gl'),fetch(BOUNDARIES_URL,{signal:controller.signal})]);
    if(!response.ok)throw new Error('Boundary asset unavailable');
    const boundaries=await response.json() as CountryBoundaries;
    if(boundaries.type!=='FeatureCollection'||!boundaries.features.length)throw new Error('Invalid boundary asset');
    if(disposed)return;
    lib.setWorkerUrl('/maps/maplibre-worker-v6.22.0.mjs');
    lib.setWorkerCount(1);
    map=new lib.Map({container:container.current!,style:{version:8,transition:{duration:0,delay:0},projection:{type:'mercator'},sources:{countries:{type:'geojson',data:boundaries}},layers:[{id:'ocean',type:'background',paint:{'background-color':'#faf9f6'}},{id:'countries',type:'fill',source:'countries',paint:{'fill-color':'#e3e2dc'}},{id:'boundaries',type:'line',source:'countries',paint:{'line-color':'#c5c6bd','line-width':0.6}}]},center:[12,15],zoom:0.7,minZoom:-2,maxZoom:8,transformConstrain:(center,zoom)=>({center:new lib.LngLat(map?.getRenderWorldCopies()?center.lng:Math.max(-180,Math.min(180,center.lng)),Math.max(-85.051128,Math.min(85.051128,center.lat))),zoom:Math.max(-2,Math.min(8,zoom))}),maxPitch:0,pitch:0,bearing:0,dragRotate:false,pitchWithRotate:false,scrollZoom:false,doubleClickZoom:false,cooperativeGestures:true,renderWorldCopies:false,attributionControl:false,maplibreLogo:false,fadeDuration:0,canvasContextAttributes:{preserveDrawingBuffer:false},locale:{'Map.Title':'Interactive Found Along World map','CooperativeGesturesHandler.TouchPanBlocker':'Use two fingers to move the map'}});
    map.touchZoomRotate.disableRotation();map.keyboard.disableRotation();
    const canvas=map.getCanvas();canvas.setAttribute('aria-label','World map. Use arrow keys to pan and plus or minus to zoom. Gallery links are available below.');
    canvas.addEventListener('webglcontextlost',()=>{if(!disposed)failure.current();},{once:true});
    map.on('error',()=>{if(!disposed)failure.current();});
    const show=(markers:MapMarker[],coordinates?:[number,number])=>{
     const active=engine.current;if(!active||!markers.length)return;
     active.popup?.remove();
     const body=document.createElement('div');body.className='world-map-popup';
     for(const marker of markers){const section=document.createElement('section'),title=document.createElement('strong'),country=document.createElement('p'),link=document.createElement('a');title.textContent=`Found Along ${marker.name}`;country.textContent=marker.countryName;link.textContent='View gallery';link.href=marker.url;section.append(title,country,link);body.append(section);}
     active.popup=new lib.Popup({maxWidth:'290px',closeButton:true,closeOnClick:false,focusAfterOpen:true}).setLngLat(coordinates??[markers[0].longitude,markers[0].latitude]).setDOMContent(body).addTo(active.map);
    };
    map.on('load',()=>{
     if(disposed||!map)return;
     map.addSource('destinations',{type:'geojson',data:markerCollection(latest.current.markers),cluster:true,clusterRadius:38,clusterMaxZoom:7});
     map.addLayer({id:'clusters',type:'circle',source:'destinations',filter:['has','point_count'],paint:{'circle-color':'#41453e','circle-radius':18,'circle-stroke-color':'#faf9f6','circle-stroke-width':1}});
     map.addLayer({id:'cluster-count',type:'symbol',source:'destinations',filter:['has','point_count'],layout:{'text-field':['get','point_count_abbreviated'],'text-font':['Arial','Helvetica','sans-serif'],'text-size':12,'text-allow-overlap':true},paint:{'text-color':'#faf9f6'}});
     map.addLayer({id:'destination-points',type:'circle',source:'destinations',filter:['!',['has','point_count']],paint:{'circle-color':'#343831','circle-radius':5,'circle-stroke-color':'#faf9f6','circle-stroke-width':1.5}});
     engine.current={map,boundaries,popup:null,show};
     const visited=[...new Set(latest.current.countries.map(country=>polygonCode(country.code)))];
     map.setPaintProperty('countries','fill-color',['case',['in',['get','code'],['literal',visited]],'#a7b69d','#e3e2dc']);
     map.fitBounds([[-180,-58],[180,78]],{padding:16,duration:0});
     const camera=()=>{if(!map||!container.current)return;const center=map.getCenter();container.current.dataset.zoom=String(map.getZoom());container.current.dataset.center=JSON.stringify([center.lng,center.lat]);};
     map.on('moveend',camera);camera();
     map.on('click',async event=>{
      if(!map)return;
      const hits=map.queryRenderedFeatures(event.point,{layers:['clusters','destination-points','countries']});
      const cluster=hits.find(feature=>feature.layer.id==='clusters');
      if(cluster&&cluster.geometry.type==='Point'){
       try{const zoom=await (map.getSource('destinations') as GeoJSONSource).getClusterExpansionZoom(Number(cluster.properties.cluster_id));if(!disposed)map.easeTo({center:cluster.geometry.coordinates as [number,number],zoom:Math.min(8,zoom),duration:0});}catch{setAnnouncement('Use the destination links below to open a gallery.');}
       return;
      }
      const points=hits.filter(feature=>feature.layer.id==='destination-points');
      if(points.length){const ids=new Set(points.map(point=>String(point.properties.id)));const markers=latest.current.markers.filter(marker=>ids.has(marker.id));show(markers,[event.lngLat.lng,event.lngLat.lat]);return;}
      const country=hits.find(feature=>feature.layer.id==='countries'&&latest.current.countries.some(country=>polygonCode(country.code)===feature.properties.code));
      if(country)focusCountry(String(country.properties.code));else{engine.current?.popup?.remove();}
     });
     map.on('mousemove',event=>{if(!map)return;const hits=map.queryRenderedFeatures(event.point,{layers:['clusters','destination-points','countries']});map.getCanvas().style.cursor=hits.some(feature=>feature.layer.id!=='countries'||latest.current.countries.some(country=>polygonCode(country.code)===feature.properties.code))?'pointer':'';});
     map.once('idle',()=>{if(!disposed){settled=true;clearTimeout(deadline);setReady(true);}});
    });
    observer=new ResizeObserver(()=>map?.resize());observer.observe(container.current!);
   }catch{if(!disposed)failure.current();}
  })();
  return()=>{disposed=true;clearTimeout(deadline);controller.abort();observer?.disconnect();engine.current?.popup?.remove();engine.current=null;map?.remove();};
 },[focusCountry]);
 useEffect(()=>{
  const active=engine.current;if(!active)return;
  (active.map.getSource('destinations') as GeoJSONSource|undefined)?.setData(markerCollection(data.markers));
  active.map.setPaintProperty('countries','fill-color',['case',['in',['get','code'],['literal',[...new Set(data.countries.map(country=>polygonCode(country.code)))] ]],'#a7b69d','#e3e2dc']);
  // Any refresh invalidates open popup content, including withdrawn destinations.
  active.popup?.remove();active.popup=null;
 },[data]);
 const focusMarker=(marker:MapMarker)=>{const active=engine.current;if(!active)return;active.map.setRenderWorldCopies(false);active.map.jumpTo({center:[marker.longitude,marker.latitude],zoom:6});active.show([marker]);};
 const navigation=data.destinations.filter(row=>row.countryCode!=='SG');
 const singapore=data.destinations.find(row=>row.countryCode==='SG');
 return <div className="world-map-canvas-section">
  <div className="world-map-toolbar" aria-label="Map controls"><button type="button" aria-label="Zoom in" disabled={!ready} onClick={()=>engine.current?.map.zoomIn({duration:0})}>+</button><button type="button" aria-label="Zoom out" disabled={!ready} onClick={()=>engine.current?.map.zoomOut({duration:0})}>−</button><button type="button" disabled={!ready} onClick={reset}>Reset to world view</button></div>
  {!ready&&<p role="status">Loading the World map…</p>}
  <div className="world-map-canvas" ref={container} data-map-ready={ready} role="region" aria-label="Interactive World map"/>
  <p className="world-map-note">Drag to explore; use two fingers on touch screens. Scroll the page normally. Sage marks archive countries.</p>
  <p className="world-map-attribution"><a href="https://maplibre.org/" target="_blank" rel="noreferrer">MapLibre</a> · <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a> · Geographical data: <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a> / <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
  <p className="world-map-announcement" role="status" aria-live="polite">{announcement}</p>
  <details className="world-map-destinations"><summary>Browse destinations without the map</summary>
   {data.countries.map(country=><section key={country.id}><h2><button type="button" onClick={()=>focusCountry(polygonCode(country.code))}>{country.name}</button></h2><ul>{navigation.filter(row=>row.countryId===country.id).map(row=><li key={row.id}><a href={row.url}>Found Along {row.name}</a>{data.markers.find(marker=>marker.id===row.id)&&<button type="button" aria-label={`Show ${row.name} on map`} onClick={()=>focusMarker(data.markers.find(marker=>marker.id===row.id)!)}>Show on map</button>}</li>)}{country.code==='SG'&&singapore&&<li><a href="/singapore">Found Along Singapore</a>{data.markers.find(marker=>marker.countryCode==='SG')&&<button type="button" aria-label="Show Singapore on map" onClick={()=>focusMarker(data.markers.find(marker=>marker.countryCode==='SG')!)}>Show on map</button>}</li>}</ul></section>)}
  </details>
 </div>;
}
