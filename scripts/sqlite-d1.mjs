// Local-only adapter for exercising the same SQL used by Cloudflare D1.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function createLocalDatabase() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../drizzle/0000_membership_billing.sql',import.meta.url),'utf8'));
  function prepare(sql) {
    let args=[];
    return {bind(...values){args=values;return this;},
      async first(){return sqlite.prepare(sql).get(...args)||null;},
      async all(){return {results:sqlite.prepare(sql).all(...args)};},
      async run(){const result=sqlite.prepare(sql).run(...args);return {meta:{changes:Number(result.changes)}};}};
  }
  return {prepare,async batch(statements){sqlite.exec('BEGIN');try{const out=[];for(const statement of statements)out.push(await statement.run());sqlite.exec('COMMIT');return out;}catch(error){sqlite.exec('ROLLBACK');throw error;}},close(){sqlite.close();}};
}
