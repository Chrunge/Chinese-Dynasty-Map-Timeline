import {DatabaseSync} from 'node:sqlite';
import {existsSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {kinds,validateHistory} from './history.mjs';

const application=0x53484a4e; // SHJN
export function writeDatabase(path,kind,rows,{check=false}={}){
  assert(kinds.includes(kind));
  const exists=existsSync(path);
  const db=new DatabaseSync(path,{readOnly:check});
  try{
    if(exists){
      assert.equal(db.prepare('PRAGMA application_id').get().application_id,application,'拒绝覆盖其他数据库 '+path);
      assert.equal(db.prepare('SELECT kind FROM metadata').get().kind,kind,path);
    }
    if(!check){
      db.exec(`BEGIN IMMEDIATE;
        PRAGMA application_id=${application};
        CREATE TABLE IF NOT EXISTS metadata(kind TEXT PRIMARY KEY);
        CREATE TABLE IF NOT EXISTS records(
          id TEXT PRIMARY KEY, title TEXT NOT NULL, year INTEGER, body TEXT NOT NULL CHECK(json_valid(body))
        ) STRICT;
        CREATE INDEX IF NOT EXISTS titles ON records(title);
        CREATE INDEX IF NOT EXISTS years ON records(year);
        CREATE TABLE IF NOT EXISTS relations(
          record_id TEXT REFERENCES records(id), target_kind TEXT, target_id TEXT,
          PRIMARY KEY(record_id,target_kind,target_id)
        ) WITHOUT ROWID;
        CREATE INDEX IF NOT EXISTS targets ON relations(target_kind,target_id);
        DELETE FROM relations;
        DELETE FROM records;`);
      db.prepare('INSERT OR IGNORE INTO metadata VALUES (?)').run(kind);
      const put=db.prepare('INSERT INTO records VALUES (?,?,?,?)');
      const link=db.prepare('INSERT INTO relations VALUES (?,?,?)');
      for(const row of rows.values()){
        put.run(row.id,row.title,row.year??null,JSON.stringify(row));
        for(const [k,key] of row.links)link.run(row.id,k,key);
      }
    }
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok',path);
    assert.equal(db.prepare('SELECT count(*) n FROM records').get().n,rows.size,path);
    const links=db.prepare('SELECT target_kind,target_id FROM relations WHERE record_id=? ORDER BY target_kind,target_id');
    links.setReturnArrays(true);
    for(const r of db.prepare('SELECT * FROM records').iterate()){
      const row=rows.get(r.id);
      assert(row&&row.title===r.title&&r.year===(row.year??null)&&JSON.stringify(row)===r.body,path+' '+r.id);
      assert.deepEqual(links.all(r.id),row.links.toSorted(([a,b],[c,d])=>a===c?(b<d?-1:b>d?1:0):a<c?-1:1),r.id);
    }
    assert.equal(db.prepare('PRAGMA foreign_key_check').get(),undefined);
    if(!check)db.exec('COMMIT');
  }finally{db.close()}
}

export function exportDatabases(center,check=false){
  validateHistory(center);
  for(const kind of kinds){
    if(!check)mkdirSync('data/'+kind,{recursive:true});
    writeDatabase('data/'+kind+'/index.sqlite',kind,center[kind],{check});
    console.log(kind,center[kind].size,'条，回读校验通过');
  }
}
