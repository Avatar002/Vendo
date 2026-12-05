export function normalizePhone(value){
if(typeof value!=='string')return null;
const compact=value.replace(/[\s()-]/g,'');
const local=compact.match(/^(?:\+20|0020|0)(1[0125]\d{8})$/);
if(local)return `+20${local[1]}`;
return /^\+[1-9]\d{7,14}$/.test(compact)?compact:null;
}
