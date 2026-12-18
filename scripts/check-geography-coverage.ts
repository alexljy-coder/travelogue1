// Real packaged-data probes, not seed records or matching exceptions.
import {lookupDestination} from '../src/lib/geography/dataset';
const groups:Record<string,string[]>={
 US:['Zion National Park','Yosemite National Park','Yellowstone National Park','Grand Canyon National Park','Bryce Canyon National Park','Death Valley National Park','Monument Valley','Zion'],
 AU:['Blue Mountains','Uluru','Kakadu National Park','Grampians National Park','Cradle Mountain','Rottnest Island','Margaret River','Great Ocean Road'],
 GB:['Cotswolds'],MY:['Langkawi'],VN:['Phu Quoc'],JP:['Mount Fuji','Lake Toya'],
};
const results=[];
for(const [countryCode,names]of Object.entries(groups))for(const name of names){
 const result=await lookupDestination({name,countryCode});
 results.push({name,countryCode,status:result.status,total:result.total,candidates:result.candidates});
}
console.log(JSON.stringify(results,null,2));
