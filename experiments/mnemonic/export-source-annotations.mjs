import { sourceAnnotations } from './source-annotations.mjs';
for(const row of sourceAnnotations({expanded:!process.argv.includes('--baseline')}))console.log(JSON.stringify(row));
