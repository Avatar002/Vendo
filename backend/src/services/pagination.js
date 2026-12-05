export function paginate(q,defaultLimit=12){
const page=Math.max(1,parseInt(q.page)||1),limit=Math.min(50,Math.max(1,parseInt(q.limit)||defaultLimit));
return {page,limit,offset:(page-1)*limit};
}
export const meta=(page,limit,total)=>({page,limit,total,pages:Math.ceil(total/limit)});
