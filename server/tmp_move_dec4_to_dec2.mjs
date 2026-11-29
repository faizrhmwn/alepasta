import 'dotenv/config';
import { db } from './src/db/index.js';
import { sales } from './src/db/schema.js';
import { eq } from 'drizzle-orm';

const txs = [
  'tx-20261204-bis1-01-nana','tx-20261204-bis1-02-kulin','tx-20261204-bis1-03-ziva',
  'tx-20261204-bis1-04-arsy','tx-20261204-bis1-05-vino','tx-20261204-bis1-06-erena',
  'tx-20261204-bis1-07-dawam','tx-20261204-bis1-08-agam','tx-20261204-bis1-09-atta',
  'tx-20261204-bis1-10-faris','tx-20261204-bis1-11-ahza','tx-20261204-bis1-12-ghani',
  'tx-20261204-bis1-13-savina','tx-20261204-bis1-14-rafik',
  'tx-20261204-bis2-01-resti','tx-20261204-bis2-02-ale','tx-20261204-bis2-03-farela',
  'tx-20261204-bis2-04-helmi','tx-20261204-bis2-05-dinara'
];

const base = new Date('2026-12-02T03:00:00.000Z').getTime();
for (let i = 0; i < txs.length; i++) {
  const oldTx = txs[i];
  const newTx = oldTx.replace('20261204', '20261202');
  const newCreatedAt = new Date(base + i * 60000);
  await db.update(sales)
    .set({ saleDate: '2026-12-02', transactionId: newTx, createdAt: newCreatedAt })
    .where(eq(sales.transactionId, oldTx));
  console.log(`Updated ${oldTx} → ${newTx}`);
}
console.log('Done! All moved to 2026-12-02');

// Verify
const { sql } = await import('drizzle-orm');
const result = await db.execute(sql`SELECT COUNT(*) as cnt FROM sales WHERE sale_date = '2026-12-02'`);
console.log('Dec 2 row count:', result.rows[0].cnt);

process.exit(0);
