import { evolve } from './evolve-functional.mjs';
const generations=Number(process.argv[2]??3),population=Number(process.argv[3]??6),seed=Number(process.argv[4]??12345),mode=process.argv[5]??'absurd';
console.log(JSON.stringify(evolve({generations,population,seed,mode}),null,2));
