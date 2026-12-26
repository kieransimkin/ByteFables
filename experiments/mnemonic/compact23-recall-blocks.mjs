// Shared balanced incomplete-block assignment generator for Compact23 recall studies.
import assert from 'node:assert/strict';

const LABELS=['compact23','control24'];

/**
 * Eight-participant balanced incomplete block:
 * - four cyclic story blocks, each used by two participants;
 * - paired participants receive opposite codec assignments at every
 *   story-position cell;
 * - each participant receives half of each codec;
 * - every story is balanced across codecs and every position is balanced.
 *
 * itemCount must be divisible by four; itemsPerParticipant must be even;
 * 4*itemsPerParticipant/itemCount must be a positive integer.
 */
export function balancedIncompleteAssignments(cohort,{itemCount,itemsPerParticipant}){
 assert.ok(Number.isInteger(cohort)&&cohort>=0);
 assert.ok(Number.isInteger(itemCount)&&itemCount>=4&&itemCount%4===0);
 assert.ok(Number.isInteger(itemsPerParticipant)&&itemsPerParticipant>=2&&itemsPerParticipant%2===0&&itemsPerParticipant<=itemCount);
 const appearancesPerCodec=4*itemsPerParticipant/itemCount;
 assert.ok(Number.isInteger(appearancesPerCodec)&&appearancesPerCodec>=1,
  'itemCount must divide four times itemsPerParticipant');
 const forms=[];
 for(let block=0;block<4;block++){
  const start=block*(itemCount/4);
  for(let orientation=0;orientation<2;orientation++){
   forms.push({slot:'p-'+cohort+'-'+block+'-'+orientation,cohort,block,orientation,
    items:Array.from({length:itemsPerParticipant},(_,position)=>{
     const item=(start+position)%itemCount;
     return {item,position,codec:LABELS[orientation^(position%2)]};
    })});
  }
 }
 return forms;
}
