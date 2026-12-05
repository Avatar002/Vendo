import {test} from 'node:test';
import assert from 'node:assert/strict';
import {db} from '../src/db/index.js';
import {promoteAdmin} from '../src/services/bootstrap.js';

test('operator promotion creates an admin role and an audit record once',()=>{
const email='bootstrap@example.test';
const id=db.prepare('INSERT INTO users(email,name,password_hash) VALUES(?,?,?)').run(email,'Bootstrap User','test-hash').lastInsertRowid;
assert.equal(promoteAdmin(email),true);
assert.equal(db.prepare('SELECT role FROM users WHERE id=?').get(id).role,'admin');
assert.equal(promoteAdmin(email),false);
const events=db.prepare("SELECT action,details FROM audit_logs WHERE entity_id=? AND action='user.role_bootstrap'").all(id);
assert.equal(events.length,1);
assert.deepEqual(JSON.parse(events[0].details),{from:'user',to:'admin',source:'operator_cli'});
});

test('operator promotion refuses an unregistered email',()=>{
assert.throws(()=>promoteAdmin('missing@example.test'),/No account found/);
});
