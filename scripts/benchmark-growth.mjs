import {blank} from '../src/storage.js';
import {applyCommand} from '../src/household.js';
import {performance} from 'node:perf_hooks';
import {writeFile} from 'node:fs/promises';
let state=blank(),fullSnapshotBytes=0,compactBytes=0;const points=[],start=performance.now();
for(let n=1;n<=10000;n++){
 const command={id:'synthetic-'+n,date:'2026-12-10',kind:'journal-set',expectedRevision:state.revision,payload:{text:'synthetic growth fixture'}};
 state=applyCommand(state,command);
 const result={id:'synthetic-household',revision:state.revision,state,committedAt:'2026-12-10T00:00:00Z',replayed:false};
 fullSnapshotBytes+=Buffer.byteLength(JSON.stringify(result));compactBytes+=Buffer.byteLength(JSON.stringify({...result,state:undefined}));
 if([100,1000,10000].includes(n)){const point={commands:n,elapsedMs:Math.round(performance.now()-start),stateJsonBytes:Buffer.byteLength(JSON.stringify(state)),legacyReceiptJsonBytes:fullSnapshotBytes,compactReceiptMetadataJsonBytes:compactBytes};points.push(point);console.log(JSON.stringify(point));await writeFile(new URL('../tests/backend/growth-report.json',import.meta.url),JSON.stringify({environment:'Local Node '+process.version+'; pure reducer; synthetic journal commands. JSON byte sizes, not PostgreSQL physical size or hosted throughput.',generatedAt:new Date().toISOString(),points},null,2)+'\n');}
}
