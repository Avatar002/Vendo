export class HttpError extends Error{constructor(status,message){super(message);this.status=status}}
const statusOf=err=>{
if(err.status)return err.status;
if(err.name==='MulterError')return err.code==='LIMIT_FILE_SIZE'?413:400;
return err.type==='entity.parse.failed'?400:500;
};
export const notFound=(req,res)=>res.status(404).json({error:'Not found'});
export const errorHandler=(err,req,res,next)=>{
const status=statusOf(err);
res.status(status).json({error:status===500?'Internal server error':err.message});
};
