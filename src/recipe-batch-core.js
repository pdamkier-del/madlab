import {recipeBatchData} from './recipe-batch-data.js';
import {validateBatch} from './recipe-batch-contract.js';
import {catalog} from './data.js';
function freeze(x){if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;}
export const recipeBatch=freeze(validateBatch(recipeBatchData,catalog));
