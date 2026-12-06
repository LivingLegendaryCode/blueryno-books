// services/ledgerService.js

const { Account, Transaction, TransactionLine } = require("../models");

// Helper: find account by code or throw
async function findAccountByCode(code) {
  const acct = await Account.findOne({ where: { code } });
  if (!acct) throw new Error(`Missing account code ${code}. Run seed or add this account.`);
  return acct;
}

// Helper: create a Transaction and its TransactionLines in a DB transaction
async function createTransactionWithLines({ txnDate, memo, referenceType, referenceId, lines }) {
  if (!Array.isArray(lines) || lines.length < 2) throw new Error('At least two journal lines are required.');
  let debits = 0, credits = 0;
  for (const line of lines) {
    const debit = Number(line.debit || 0), credit = Number(line.credit || 0);
    if (!Number.isFinite(debit) || !Number.isFinite(credit) || debit < 0 || credit < 0 || (debit > 0) === (credit > 0)) throw new Error('Each journal line must have one positive debit or credit.');
    debits += Math.round(debit * 100); credits += Math.round(credit * 100);
  }
  if (debits !== credits) throw new Error('Journal debits and credits must balance.');
  const dbtx = await Transaction.sequelize.transaction();
  try {
    const txn = await Transaction.create(
      { txnDate, memo, referenceType, referenceId },
      { transaction: dbtx }
    );

    for (const line of lines) {
      await TransactionLine.create(
        {
          transactionId: txn.id,
          accountId: line.accountId,
          debit: line.debit || 0,
          credit: line.credit || 0
        },
        { transaction: dbtx }
      );
    }

    await dbtx.commit();
    return txn;
  } catch (err) {
    await dbtx.rollback();
    throw err;
  }
}

/**
 * Paid Expense
 */
module.exports.recordPaidExpense = async function recordPaidExpense({
  expenseId,
  date,
  amount,
  memo,
  expenseAccountCode = "5000", // Materials & Supplies
  cashAccountCode = "1010"     // Bank Checking
}) {
  const expenseAcct = await findAccountByCode(expenseAccountCode);
  const cashAcct = await findAccountByCode(cashAccountCode);

  return createTransactionWithLines({
    txnDate: date,
    memo: memo || "Expense",
    referenceType: "EXPENSE",
    referenceId: expenseId,
    lines: [
      { accountId: expenseAcct.id, debit: amount, credit: 0 },
      { accountId: cashAcct.id, debit: 0, credit: amount }
    ]
  });
};

/**
 * Invoice Issued
 */
module.exports.recordInvoiceIssued = async function recordInvoiceIssued({
  invoiceId,
  date,
  amount,
  memo,
  arCode = "1200",
  revenueCode = "4000"
}) {
  const ar = await findAccountByCode(arCode);
  const rev = await findAccountByCode(revenueCode);

  return createTransactionWithLines({
    txnDate: date,
    memo: memo || "Invoice issued",
    referenceType: "INVOICE",
    referenceId: invoiceId,
    lines: [
      { accountId: ar.id, debit: amount, credit: 0 },
      { accountId: rev.id, debit: 0, credit: amount }
    ]
  });
};

/**
 * Invoice Payment
 */
module.exports.recordInvoicePayment = async function recordInvoicePayment({
  paymentId,
  date,
  amount,
  memo,
  cashAccountCode = "1010",
  arCode = "1200"
}) {
  const cash = await findAccountByCode(cashAccountCode);
  const ar = await findAccountByCode(arCode);

  return createTransactionWithLines({
    txnDate: date,
    memo: memo || "Invoice payment received",
    referenceType: "PAYMENT",
    referenceId: paymentId,
    lines: [
      { accountId: cash.id, debit: amount, credit: 0 },
      { accountId: ar.id, debit: 0, credit: amount }
    ]
  });
};

/**
 * Payroll Expense (Net Pay)
 * -------------------------
 * Debit: 5070 Payroll & Wages
 * Credit: 1010 Bank Checking
 */
module.exports.recordPayrollExpense = async function recordPayrollExpense({
  paystubId,
  date,
  amount,
  memo,
  payrollExpenseCode = "5070",
  cashAccountCode = "1010"
}) {
  const payrollAcct = await findAccountByCode(payrollExpenseCode);
  const cashAcct = await findAccountByCode(cashAccountCode);

  return createTransactionWithLines({
    txnDate: date,
    memo: memo || "Payroll",
    referenceType: "PAYMENT",
    referenceId: paystubId,
    lines: [
      { accountId: payrollAcct.id, debit: amount, credit: 0 },
      { accountId: cashAcct.id, debit: 0, credit: amount }
    ]
  });
};

/**
 * Owner Draw
 * ----------
 * Debit: 3100 Owner's Draw (equity)
 * Credit: 1010 Bank Checking
 */
module.exports.recordOwnerDraw = async function recordOwnerDraw({
  ownerDrawId,
  date,
  amount,
  memo,
  ownerDrawCode = "3100",
  cashAccountCode = "1010"
}) {
  const drawAcct = await findAccountByCode(ownerDrawCode);
  const cashAcct = await findAccountByCode(cashAccountCode);

  return createTransactionWithLines({
    txnDate: date,
    memo: memo || "Owner draw",
    referenceType: "PAYMENT",
    referenceId: ownerDrawId,
    lines: [
      { accountId: drawAcct.id, debit: amount, credit: 0 },
      { accountId: cashAcct.id, debit: 0, credit: amount }
    ]
  });
};
