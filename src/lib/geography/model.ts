import {z} from 'zod';
export type GeoCandidate={id:number;name:string;countryCode:string;countryName:string;region:string;feature:string;featureName:string;latitude:number;longitude:number;aliases:string[]};
export type PublicCandidate=Omit<GeoCandidate,'aliases'>;
export type GeoLookup={status:'unambiguous'|'ambiguous'|'none';candidates:PublicCandidate[];total:number;version:string};
export const lookupInput=z.object({name:z.string().trim().min(2).max(200),countryCode:z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/)});
// NFKD + accent folding + published ASCII/alternate names provide conservative
// transliteration. No fuzzy distance, population ranking or cross-country guess.
export function normalizePlace(name:string){return name.normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('en').replace(/ß/g,'ss').replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/ø/g,'o').replace(/ł/g,'l').replace(/[^\p{L}\p{N}]/gu,'');}
// Generic, feature-aware abbreviations; no fuzzy or example-specific aliases.
export function lookupAliases(row:GeoCandidate):string[]{
 const aliases=new Set(row.aliases.filter(Boolean));
 for(const name of row.aliases){
  if(['L.PRK','L.RESN','L.RESW','L.RESF'].includes(row.feature)){
   const short=name.replace(/ (?:National Nature Reserve|National Park|Nature Reserve|State Park)$/i,'');
   if(short.length>=3)aliases.add(short);
  }
  if(['T.ISL','T.ISLS'].includes(row.feature)){
   const short=name.replace(/^(?:Pulau|Pulo|Kepulauan|Isle of) /i,'').replace(/ Islands?$/i,'');
   if(short.length>=3)aliases.add(short);
  }
  if(row.countryCode==='JP'){
   if(['T.MT','T.PK','T.VLC'].includes(row.feature)&&/[ -](?:san|zan|yama|dake)$/i.test(name))aliases.add('Mount '+name.replace(/[ -](?:san|zan|yama|dake)$/i,''));
   if(['H.LK','H.LKC','H.LKS','H.LKSC'].includes(row.feature)&&/[ -]ko$/i.test(name))aliases.add('Lake '+name.replace(/[ -]ko$/i,''));
  }
 }
 return [...aliases];
}
export function matchCandidates(records:readonly GeoCandidate[],name:string,countryCode:string,version='test'):GeoLookup{
 const key=normalizePlace(name);
 const matches=records.filter(row=>row.countryCode===countryCode&&lookupAliases(row).some(alias=>normalizePlace(alias)===key));
 const unique=[...new Map(matches.map(row=>[row.id,row])).values()].sort((a,b)=>a.name.localeCompare(b.name)||a.id-b.id);
 return lookupResult(unique,version);
}
export function lookupResult(matches:readonly GeoCandidate[],version:string):GeoLookup{
 return {status:matches.length===1?'unambiguous':matches.length?'ambiguous':'none',total:matches.length,version,candidates:matches.slice(0,20).map(row=>({id:row.id,name:row.name,countryCode:row.countryCode,countryName:row.countryName,region:row.region,feature:row.feature,featureName:row.featureName,latitude:row.latitude,longitude:row.longitude}))};
}
export const coordinatesInput=z.object({
 latitude:z.number().finite().min(-90).max(90).nullable(),longitude:z.number().finite().min(-180).max(180).nullable(),
 coordinate_source:z.enum(['manual','geonames']).nullable(),geonames_id:z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable(),
}).superRefine((value,ctx)=>{
 if((value.latitude===null)!==(value.longitude===null))ctx.addIssue({code:'custom',message:'Enter both coordinates, or leave both empty.',path:['latitude']});
 if(value.latitude===null&&(value.coordinate_source!==null||value.geonames_id!==null))ctx.addIssue({code:'custom',message:'Empty coordinates cannot have a source.',path:['coordinate_source']});
 if(value.geonames_id!==null&&value.coordinate_source!=='geonames'||value.coordinate_source==='geonames'&&value.geonames_id===null)ctx.addIssue({code:'custom',message:'GeoNames coordinates need a valid source identifier.',path:['geonames_id']});
});
export type CoordinateValues=z.infer<typeof coordinatesInput>;
export const emptyCoordinates:CoordinateValues={latitude:null,longitude:null,coordinate_source:null,geonames_id:null};
