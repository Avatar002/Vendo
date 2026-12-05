import {db} from '../src/db/index.js';
import {promoteAdmin} from '../src/services/bootstrap.js';

const email=process.argv[2]?.trim();

try{
if(!email)throw new Error('Usage: npm run promote-admin -- <registered-email>');
if(promoteAdmin(email)){
console.log(`${email} is now an administrator.`);
}else{
console.log(`${email} is already an administrator.`);
}
}catch(error){
console.error(error.message);
process.exitCode=1;
}finally{
db.close();
}
