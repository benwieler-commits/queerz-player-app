import {set} from './firebase-config.js';
import {activeTable} from './table-session.js';

// The MC validates the request and writes a seat-specific result. Never
// award a local benefit merely because Firebase accepted a request.
export async function sendRound(table,action) {
    if(table!==activeTable)throw Error('Rejoin the table.');
    const token=crypto.randomUUID();
    await set(table.ref('requests/'+table.uid),JSON.parse(JSON.stringify({...action,token})));
    if(table!==activeTable)return;
    await new Promise((resolve,reject)=>{
        let stop;
        const finish=error=>{
            clearTimeout(timer);stop?.();
            if(error)reject(error);else resolve();
        };
        const timer=setTimeout(()=>finish(Error('Waiting for the MC. Check downtime before retrying.')),12000);
        stop=table.listen(table.ref('desk/to/'+table.uid+'/reply'),snap=>{
            const result=snap.val();
            if(result?.id===token)queueMicrotask(()=>finish(result.ok?null:Error(result.error)));
        },finish);
    });
}
