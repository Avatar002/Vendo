import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import {config} from '../config.js';
const testing=process.env.DB_PATH===':memory:';
export const enforceHttps=(req,res,next)=>!config.forceHttps||req.secure||req.path==='/api/health'?next():res.redirect(301,`https://${req.headers.host}${req.originalUrl}`);
export const security=[enforceHttps,helmet({contentSecurityPolicy:{directives:{'upgrade-insecure-requests':config.forceHttps?[]:null}}}),cors({origin:config.corsOrigin})];
export const apiLimiter=rateLimit({windowMs:60000,limit:testing?100000:120,standardHeaders:true,legacyHeaders:false});
export const authLimiter=rateLimit({windowMs:60000,limit:testing?100000:10});
