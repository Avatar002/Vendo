import {config} from '../config.js';
export const toEgp=(amount,currency)=>currency==='USD'?amount*config.usdToEgp:amount;
export const isEqualValue=(a,b)=>Math.abs(a-b)<=Math.max(a,b)*config.swapTolerance;
