import Database from 'better-sqlite3';
import {readdirSync,readFileSync} from 'node:fs';
import {config} from '../config.js';
export const db=new Database(config.dbPath);
db.exec('CREATE TABLE IF NOT EXISTS schema_migrations(name TEXT PRIMARY KEY)');
const dir=new URL('./migrations/',import.meta.url);
const applied=new Set(db.prepare('SELECT name FROM schema_migrations').all().map(r=>r.name));
db.pragma('foreign_keys = OFF');
for(const name of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort()){
if(applied.has(name))continue;
db.transaction(()=>{
db.exec(readFileSync(new URL(name,dir),'utf8'));
db.prepare('INSERT INTO schema_migrations(name) VALUES(?)').run(name);
})();
}
db.pragma('foreign_keys = ON');
