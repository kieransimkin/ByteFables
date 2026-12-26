import { runOptimisation } from './optimise.mjs';
const bits=process.argv[2]===undefined?288:Number(process.argv[2]);
const samples=process.argv[3]===undefined?64:Number(process.argv[3]);
const search=runOptimisation(bits,samples,0x4d4e454d),heldOut=runOptimisation(bits,samples,0x52454341);
console.log(JSON.stringify({search,heldOut},null,2));
