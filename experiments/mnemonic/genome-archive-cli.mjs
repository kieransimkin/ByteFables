// Offline archive conversion. Public/synthetic research genomes only.
import {readFileSync,statSync} from 'node:fs';
import {resolve} from 'node:path';
import {packGenome,unpackGenome,archiveStats} from './genome-archive.mjs';
import {atomicWriteJSON} from './evolution-checkpoint.mjs';
const [mode,input,output]=process.argv.slice(2);
if(!['pack','unpack'].includes(mode)||!input||!output||resolve(input)===resolve(output))throw Error('Usage: genome-archive-cli.mjs pack|unpack INPUT OUTPUT (separate files)');
if(statSync(input).size>8000001)throw Error('Input exceeds research archive byte cap');
const data=JSON.parse(readFileSync(input,'utf8'));
const result=mode==='pack'?packGenome(data):unpackGenome(data);
atomicWriteJSON(output,result);
console.log(JSON.stringify(mode==='pack'?archiveStats(data,result):{restored:true,genomeSha256:data.genomeSha256},null,2));
