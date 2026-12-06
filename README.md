# BlueRyno Books

A local business accounting portfolio application by Jarrell Warren, built with Node.js, Express, EJS, Sequelize, and SQLite. The public edition contains source code only; business databases, documents, sessions, receipts, backups, and exports are excluded.

## Included modules

- Dashboard with income, expenses, and unpaid invoices
- Expense entry, editing, and deletion
- Invoices with draft/sent status and printable views
- Payroll records and printable paystubs
- Owner draws kept separate from operating expenses
- Ledger-backed Profit & Loss and a basic Balance Sheet
- Receipt uploads, audit log, local backups, and exports

## Local demo setup

Requires Node.js 20 or newer and npm. SQLite’s native package may require local compiler tools if a compatible prebuilt binary is unavailable.

```sh
npm install
cp .env.example .env
```

Edit `.env`: set a randomly generated `SESSION_SECRET` (at least 32 characters), and a `DEMO_PASSWORD` of at least 12 characters. Keep `.env` private. The default demo email is `owner@example.com`.

```sh
npm run seed
```

This creates a new SQLite database, one demo owner account, and the chart of accounts, then starts the app. Open http://127.0.0.1:5000/login. Subsequent starts use:

```sh
npm start
```

Seeding does not reset an existing user’s password. It does not copy any data from the uploaded business database. Enter fictional customers, vendors, employees, invoices, and expenses to explore the modules. To reset a disposable demo, stop the server and move the `data` folder aside before seeding again.

## Validation

```sh
npm test
```

The integration test uses a temporary SQLite database to verify seeding, password preservation, expense/invoice/payroll/owner-draw journal creation, balanced debits/credits, and rejection of negative journal amounts. Separate HTTP smoke checks passed for login, dashboard, expense/invoice/payroll/owner-draw lists, receipt listing, P&L, Balance Sheet, and audit-log rendering on a fresh database. Visual browser testing and a complete accounting audit have not been performed.

## Important demo limitations

This is a portfolio example, not certified accounting or payroll software. Payroll records net pay and does not implement payroll tax calculations or filing. The basic Balance Sheet does not roll current net income into retained earnings. Business record changes and ledger postings are not consistently enclosed in one transaction, so error recovery needs further work before real use. The app also needs comprehensive CSRF protection, login rate limits, upload validation, and deployment hardening before shared/public hosting. Default startup binds only to loopback. The original LAN middleware is retained, but LAN exposure is not enabled by default.

## Public-edition cleanup

- Excludes every original database, session store, backup, export, receipt folder, login document, `.env`, and launcher script
- Replaces embedded seed passwords with environment configuration
- Keeps existing passwords unchanged during seeding
- Disables automatic browser launching by default
- Restricts shutdown to signed-in requests from the loopback address
- Adds journal amount/balance checks and a visible fictional-data notice
- Updates the upload dependency to Multer 2

## Structure

`routes/` contains feature endpoints, `models/` defines business records and relationships, `services/` handles ledger/backups/receipts, `views/` contains EJS pages, and `public/` provides styles and scripts. Runtime files stay under ignored `data/` and `uploads/` directories.

Prepared as a public portfolio adaptation with AI assistance. Do not upload your working business database or login documents to this repository.
