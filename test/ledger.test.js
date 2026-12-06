const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {execFileSync}=require('node:child_process');
test('fresh demo seeds safely and journals balance',()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'books-test-'));try{const script=`
const assert=require('node:assert/strict');
const models=require('./models');const ledger=require('./services/ledgerService');
(async()=>{await models.sequelize.sync();await models.seedIfRequested(['--seed']);
const owner=await models.User.findOne();const hash=owner.passwordHash;
await models.seedIfRequested(['--seed']);assert.equal((await models.User.findOne()).passwordHash,hash);
assert.equal(await models.User.count(),1);
await ledger.recordPaidExpense({expenseId:1,date:'2026-01-01',amount:125});
await ledger.recordInvoiceIssued({invoiceId:1,date:'2026-01-01',amount:1000});
await ledger.recordPayrollExpense({paystubId:1,date:'2026-01-01',amount:200});
await ledger.recordOwnerDraw({ownerDrawId:1,date:'2026-01-01',amount:100});
const lines=await models.TransactionLine.findAll();assert.equal(lines.length,8);
assert.equal(lines.reduce((s,l)=>s+Math.round(Number(l.debit)*100)-Math.round(Number(l.credit)*100),0),0);
await assert.rejects(()=>ledger.recordPaidExpense({expenseId:2,date:'2026-01-01',amount:-5}));
assert.equal(await models.Transaction.count(),4);
await models.sequelize.close();})().catch(e=>{console.error(e);process.exitCode=1;});`;
execFileSync(process.execPath,['-e',script],{cwd:path.join(__dirname,'..'),env:{...process.env,SQLITE_PATH:path.join(dir,'test.sqlite'),DEMO_PASSWORD:'test-only-password-123'},stdio:'pipe'});
}finally{fs.rmSync(dir,{recursive:true,force:true});}});
