import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {db} from '../db/index.js';
import {config} from '../config.js';
import {HttpError} from '../middleware/errors.js';
import {getOwned} from './listings.js';
const detect=b=>{
if(b.length>3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return '.jpg';
if(b.length>8&&b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))return '.png';
if(b.length>12&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return '.webp';
return null;
};
export function saveImages(listingId,files,user){
const listing=getOwned(listingId,user);
if(!files.length)throw new HttpError(400,'No images provided');
const existing=db.prepare('SELECT COUNT(*) c FROM listing_images WHERE listing_id=?').get(listing.id).c;
if(existing+files.length>config.maxImagesPerListing)throw new HttpError(400,`A listing can have at most ${config.maxImagesPerListing} images`);
const exts=files.map(f=>detect(f.buffer));
if(exts.includes(null))throw new HttpError(400,'Only JPEG, PNG and WebP images are allowed');
mkdirSync(config.uploadDir,{recursive:true});
const insert=db.prepare('INSERT INTO listing_images(listing_id,url) VALUES(?,?)');
return files.map((f,i)=>{
const name=randomUUID()+exts[i];
writeFileSync(join(config.uploadDir,name),f.buffer);
insert.run(listing.id,`/uploads/${name}`);
return `/uploads/${name}`;
});
}
