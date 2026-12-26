import {today} from './domain.js';

// Edge only. A receipt fixes both fields on replay. For a fresh finish the
// lease start determines provenance, but the current second controls expiry.
export function stampGomaCommand(state,command,now){
 if(!['goma-setup','goma-reserve','goma-finish'].includes(command?.kind))return;
 const receipt=state.receipts.find(r=>r.id===command.id);
 const original=receipt?JSON.parse(receipt.fingerprint):null;
 const started=command.kind==='goma-finish'?state.goma?.policy.pending?.started:undefined;
 command.payload.now=original?.payload.now??now;
 command.date=original?.date??today(new Date((started??now)*1000));
}
