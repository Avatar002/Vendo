import {GOVERNORATES} from './options.js';
export function normalizePhone(value){
if(typeof value!=='string')return null;
const compact=value.replace(/[\s()-]/g,'');
const local=compact.match(/^(?:\+20|0020|0)(1[0125]\d{8})$/);
if(local)return `+20${local[1]}`;
return /^\+[1-9]\d{7,14}$/.test(compact)?compact:null;
}
const PHONE_MESSAGE='Enter a valid phone number, such as 010 1234 5678 or +20 10 1234 5678';
export const rules={
name:v=>v&&v.trim()&&v.trim().length<=80?'':'Enter your name (up to 80 characters)',
email:v=>/^\S+@\S+\.\S+$/.test(v||'')?'':'Enter a valid email address',
password:v=>(v||'').length>=8?'':'Use at least 8 characters',
required:v=>v?'':'This field is required',
phone:v=>normalizePhone(v||'')?'':PHONE_MESSAGE,
optionalPhone:v=>!v||normalizePhone(v)?'':PHONE_MESSAGE,
governorate:v=>GOVERNORATES.includes(v)?'':'Choose a governorate',
city_area:v=>(v||'').length<=120?'':'Keep the address under 120 characters',
bio:v=>(v||'').length<=500?'':'Keep your bio under 500 characters'
};
