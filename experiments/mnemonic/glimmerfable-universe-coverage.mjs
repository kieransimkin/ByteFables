// Final-model coverage cannot be inferred from a three-character test.
import {readFileSync} from 'node:fs';
export const inventory=JSON.parse(readFileSync(new URL('./bass-ben-universe-inventory-v1.json',import.meta.url)));
export function coverageStatus({characterIds=[],settingIds=[]}={}){
 const chars=new Set(characterIds),settings=new Set(settingIds);
 const missingCharacters=inventory.characters.filter(x=>!chars.has(x.id)).map(x=>x.id);
 const missingSettings=inventory.settings.filter(x=>!settings.has(x.id)).map(x=>x.id);
 const blockers=[...inventory.openGaps];
 if(inventory.status!=='complete-reviewed')blockers.push('Universe source inventory is incomplete');
 if(missingCharacters.length)blockers.push('Missing character coverage');
 if(missingSettings.length)blockers.push('Missing setting coverage');
 return {missingCharacters,missingSettings,blockers,finalModelEligible:false};
}
// A complete inventory and independently verified language reachability
// are necessary, but never sufficient on their own, for final promotion.
