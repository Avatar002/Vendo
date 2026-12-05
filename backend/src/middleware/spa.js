import express,{Router} from 'express';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {config} from '../config.js';
const spa=Router();
if(config.staticDir&&existsSync(config.staticDir)){
spa.use(express.static(config.staticDir));
spa.get(/^\/(?!api\/|uploads\/)/,(req,res)=>res.sendFile(join(config.staticDir,'index.html')));
}
export default spa;
