import http from 'node:http';
import app from './app.js';
import {attachRealtime} from './realtime/socket.js';
import {seed,seedShowcaseProducts} from './db/seed.js';
import {config} from './config.js';
import {db} from './db/index.js';
if(config.seedDemo){
seed();
seedShowcaseProducts();
const images=db.prepare('INSERT INTO listing_images(listing_id,url) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM listing_images WHERE listing_id=? AND url=?)');
const assets={
'iPhone 13 128GB':'/assets/products/iphone-13-128gb.jpg',
'PlayStation 5':'/assets/products/playstation-5.jpg',
'Oak dining table':'/assets/products/oak-dining-table.jpg'
};
db.prepare('SELECT id,title FROM listings').all().forEach(row=>{if(assets[row.title])images.run(row.id,assets[row.title],row.id,assets[row.title])});
}
const server=http.createServer(app);
attachRealtime(server);
server.listen(config.port);
