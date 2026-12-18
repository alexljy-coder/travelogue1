import type {FeatureCollection,Geometry} from 'geojson';
export type MapDestination={id:string;name:string;countryId:string;countryName:string;countryCode:string;latitude:number|null;longitude:number|null;url:string};
export type MapMarker=MapDestination & {latitude:number;longitude:number};
export type WorldMapData={destinations:MapDestination[];markers:MapMarker[];countries:{id:string;name:string;code:string}[];statistics:{countries:number;destinations:number;mappedDestinations:number}};
export type CountryBoundaries=FeatureCollection<Geometry,{code:string|null;name:string}>;
export const BOUNDARIES_URL='/maps/countries-ne50m-v5.1.2.geojson';
// Render-only aliases. Never change archive identity, Country assignment or count.
export function polygonCode(archiveCode:string){return archiveCode==='UK'?'GB':archiveCode;}
export function validCoordinates(destination:MapDestination):destination is MapMarker{
 return typeof destination.latitude==='number'&&Number.isFinite(destination.latitude)&&destination.latitude>=-90&&destination.latitude<=90&&typeof destination.longitude==='number'&&Number.isFinite(destination.longitude)&&destination.longitude>=-180&&destination.longitude<=180;
}
export function summarizeMap(destinations:MapDestination[]):WorldMapData{
 const rows=[...new Map(destinations.map(row=>[row.id,row])).values()].sort((a,b)=>a.name.localeCompare(b.name)||a.countryCode.localeCompare(b.countryCode)||a.id.localeCompare(b.id));
 const mapped=rows.filter(validCoordinates);
 const singapore=mapped.filter(row=>row.countryCode==='SG').sort((a,b)=>Number(b.name.toLowerCase()==='singapore')-Number(a.name.toLowerCase()==='singapore')||a.id.localeCompare(b.id))[0];
 const markers=[...mapped.filter(row=>row.countryCode!=='SG'),...(singapore?[{...singapore,name:'Singapore',url:'/singapore'}]:[])];
 const countries=[...new Map(rows.map(row=>[row.countryId,{id:row.countryId,name:row.countryName,code:row.countryCode}])).values()].sort((a,b)=>a.name.localeCompare(b.name));
 return {destinations:rows,markers,countries,statistics:{countries:countries.length,destinations:rows.length,mappedDestinations:mapped.length}};
}
export function markerCollection(markers:MapMarker[]):FeatureCollection{
 return {type:'FeatureCollection',features:markers.map(marker=>({type:'Feature',id:marker.id,geometry:{type:'Point',coordinates:[marker.longitude,marker.latitude]},properties:{id:marker.id,name:marker.name,countryName:marker.countryName,countryCode:marker.countryCode,url:marker.url}}))};
}
// Minimum circular longitude arc keeps antimeridian destinations together.
export function destinationBounds(markers:MapMarker[]):[[number,number],[number,number]]|null{
 if(!markers.length)return null;
 const longitudes=markers.map(row=>(row.longitude+360)%360).sort((a,b)=>a-b);
 let largest=-1,start=0;
 for(let i=0;i<longitudes.length;i++){const gap=(i===longitudes.length-1?longitudes[0]+360:longitudes[i+1])-longitudes[i];if(gap>largest){largest=gap;start=(i+1)%longitudes.length;}}
 const west=longitudes[start],east=west+360-largest;
 const shift=west>180?-360:0;
 const latitudes=markers.map(row=>Math.max(-85.051128,Math.min(85.051128,row.latitude)));
 return [[west+shift,Math.min(...latitudes)],[east+shift,Math.max(...latitudes)]];
}
// If a highlighted Country has no mapped City, focus its largest land component
// instead of a sovereign/territory union spanning oceans.
export function countryBounds(boundaries:CountryBoundaries,code:string):[[number,number],[number,number]]|null{
 const unitedKingdom: number[][]=[];
 let largest=0,result:[[number,number],[number,number]]|null=null;
 for(const feature of boundaries.features.filter(row=>row.properties.code===code)){
  const polygons=feature.geometry.type==='Polygon'?[feature.geometry.coordinates]:feature.geometry.type==='MultiPolygon'?feature.geometry.coordinates:[];
  for(const polygon of polygons){const ring=polygon[0];if(code==='GB')unitedKingdom.push(...ring);let area=0;for(let i=1;i<ring.length;i++)area+=ring[i-1][0]*ring[i][1]-ring[i][0]*ring[i-1][1];
   if(Math.abs(area)>largest){largest=Math.abs(area);const longitudes=ring.map(point=>point[0]),latitudes=ring.map(point=>point[1]);result=[[Math.min(...longitudes),Math.max(-80,Math.min(...latitudes))],[Math.max(...longitudes),Math.min(80,Math.max(...latitudes))]];}
  }
 }
 if(unitedKingdom.length){const longitudes=unitedKingdom.map(point=>point[0]),latitudes=unitedKingdom.map(point=>point[1]);return [[Math.min(...longitudes),Math.min(...latitudes)],[Math.max(...longitudes),Math.max(...latitudes)]];}
 return result;
}
