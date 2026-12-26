import{n as e}from"./books-IkFDX2nd.js";var t=`
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS counters (series TEXT NOT NULL, fy TEXT NOT NULL, next INTEGER NOT NULL, last_date TEXT, PRIMARY KEY (series, fy));
CREATE TABLE IF NOT EXISTS saved_keys (key TEXT PRIMARY KEY, hash TEXT NOT NULL, record_id INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS closed_months (month TEXT PRIMARY KEY, closed_at TEXT NOT NULL, closed_by TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY, at TEXT NOT NULL, user_id INTEGER, user_name TEXT NOT NULL,
  action TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT, summary TEXT NOT NULL, detail TEXT);
CREATE INDEX IF NOT EXISTS audit_entity ON audit(entity, entity_id);

CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, permissions TEXT NOT NULL,
  is_owner INTEGER NOT NULL DEFAULT 0, retired INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL,
  role_id INTEGER NOT NULL REFERENCES roles(id), active INTEGER NOT NULL DEFAULT 1, version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS login_failures (username TEXT NOT NULL COLLATE NOCASE, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS devices (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'builder', phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '', area TEXT NOT NULL DEFAULT '', pincode TEXT NOT NULL DEFAULT '', state_code TEXT NOT NULL DEFAULT '33',
  gstin TEXT NOT NULL DEFAULT '', credit_days INTEGER NOT NULL DEFAULT 0, consent_at TEXT, consent_note TEXT NOT NULL DEFAULT '',
  do_not_message INTEGER NOT NULL DEFAULT 0, last_inbound_at TEXT, active INTEGER NOT NULL DEFAULT 1, version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, size TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, version INTEGER NOT NULL DEFAULT 1, load_size INTEGER);
CREATE TABLE IF NOT EXISTS product_prices (id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id), rate INTEGER NOT NULL CHECK (rate > 0), effective_from TEXT NOT NULL, UNIQUE (product_id, effective_from));
CREATE TABLE IF NOT EXISTS product_gst (id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id), hsn TEXT NOT NULL, gst_bp INTEGER NOT NULL CHECK (gst_bp BETWEEN 0 AND 2800), effective_from TEXT NOT NULL, UNIQUE (product_id, effective_from));

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY, number TEXT NOT NULL UNIQUE, customer_id INTEGER NOT NULL REFERENCES customers(id),
  status TEXT NOT NULL CHECK (status IN ('enquiry','confirmed','closed_short','cancelled')), site TEXT NOT NULL DEFAULT '', site_state TEXT NOT NULL DEFAULT '33', needed_by TEXT,
  notes TEXT NOT NULL DEFAULT '', delivery_charge INTEGER NOT NULL DEFAULT 0 CHECK (delivery_charge >= 0), rates_locked INTEGER NOT NULL DEFAULT 0,
  close_reason TEXT, client_key TEXT UNIQUE, version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, order_date TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS order_lines (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), product_id INTEGER NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL CHECK (qty > 0), rate INTEGER NOT NULL CHECK (rate >= 0), UNIQUE (order_id, product_id));
CREATE TABLE IF NOT EXISTS estimates (
  id INTEGER PRIMARY KEY, number TEXT, revision INTEGER NOT NULL DEFAULT 1, order_id INTEGER NOT NULL REFERENCES orders(id),
  status TEXT NOT NULL CHECK (status IN ('draft','sent','accepted','rejected','superseded')), issued_on TEXT, valid_until TEXT,
  snapshot TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, UNIQUE (number, revision));

CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'tax' CHECK (kind IN ('tax','supply','opening')), number TEXT UNIQUE,
  order_id INTEGER REFERENCES orders(id), customer_id INTEGER NOT NULL REFERENCES customers(id),
  status TEXT NOT NULL CHECK (status IN ('draft','issued','cancelled')), invoice_date TEXT, due_date TEXT, seller TEXT, buyer TEXT,
  inter_state INTEGER NOT NULL DEFAULT 0, goods INTEGER NOT NULL DEFAULT 0, delivery INTEGER NOT NULL DEFAULT 0, taxable INTEGER NOT NULL DEFAULT 0,
  cgst INTEGER NOT NULL DEFAULT 0, sgst INTEGER NOT NULL DEFAULT 0, igst INTEGER NOT NULL DEFAULT 0, round_off INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0, groups TEXT, terms TEXT NOT NULL DEFAULT '', issued_at TEXT, issued_by TEXT, cancelled_at TEXT, cancel_reason TEXT,
  version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, buyer_gstin TEXT,
  sale_mode TEXT CHECK (sale_mode IN ('cash','upi','card','bank','credit','partial')), sale_paid INTEGER NOT NULL DEFAULT 0, statement TEXT,
  CHECK (number IS NULL OR kind = 'opening' OR length(number) <= 16));
CREATE INDEX IF NOT EXISTS invoices_customer ON invoices(customer_id);
CREATE TABLE IF NOT EXISTS invoice_lines (
  id INTEGER PRIMARY KEY, invoice_id INTEGER NOT NULL REFERENCES invoices(id), order_line_id INTEGER REFERENCES order_lines(id),
  product_id INTEGER REFERENCES products(id), description TEXT NOT NULL, hsn TEXT NOT NULL DEFAULT '', gst_bp INTEGER NOT NULL DEFAULT 0,
  qty INTEGER NOT NULL, rate INTEGER NOT NULL, amount INTEGER NOT NULL, load_size INTEGER);
CREATE TRIGGER IF NOT EXISTS invoice_locked BEFORE UPDATE ON invoices WHEN OLD.status <> 'draft' AND (
  NEW.number IS NOT OLD.number OR NEW.total <> OLD.total OR NEW.taxable <> OLD.taxable OR NEW.cgst <> OLD.cgst OR NEW.sgst <> OLD.sgst OR
  NEW.igst <> OLD.igst OR NEW.round_off <> OLD.round_off OR NEW.delivery <> OLD.delivery OR NEW.goods <> OLD.goods OR NEW.invoice_date IS NOT OLD.invoice_date OR
  NEW.due_date IS NOT OLD.due_date OR NEW.seller IS NOT OLD.seller OR NEW.buyer IS NOT OLD.buyer OR NEW.customer_id <> OLD.customer_id OR
  NEW.kind <> OLD.kind OR NEW.sale_mode IS NOT OLD.sale_mode OR NEW.sale_paid <> OLD.sale_paid OR NEW.statement IS NOT OLD.statement OR NEW.buyer_gstin IS NOT OLD.buyer_gstin OR
  NEW.status = 'draft' OR (OLD.status = 'cancelled' AND NEW.status <> 'cancelled'))
BEGIN SELECT RAISE(ABORT, 'An issued invoice cannot be changed'); END;
CREATE TRIGGER IF NOT EXISTS invoice_kept BEFORE DELETE ON invoices WHEN OLD.status <> 'draft'
BEGIN SELECT RAISE(ABORT, 'An issued invoice cannot be deleted'); END;
CREATE TRIGGER IF NOT EXISTS invoice_line_locked BEFORE UPDATE ON invoice_lines WHEN (SELECT status FROM invoices WHERE id = OLD.invoice_id) <> 'draft'
BEGIN SELECT RAISE(ABORT, 'An issued invoice cannot be changed'); END;
CREATE TRIGGER IF NOT EXISTS invoice_line_added BEFORE INSERT ON invoice_lines WHEN (SELECT status FROM invoices WHERE id = NEW.invoice_id) <> 'draft'
BEGIN SELECT RAISE(ABORT, 'An issued invoice cannot be changed'); END;
CREATE TRIGGER IF NOT EXISTS invoice_line_kept BEFORE DELETE ON invoice_lines WHEN (SELECT status FROM invoices WHERE id = OLD.invoice_id) <> 'draft'
BEGIN SELECT RAISE(ABORT, 'An issued invoice cannot be changed'); END;

CREATE TABLE IF NOT EXISTS credit_notes (
  id INTEGER PRIMARY KEY, number TEXT NOT NULL UNIQUE CHECK (length(number) <= 16), invoice_id INTEGER NOT NULL REFERENCES invoices(id), note_date TEXT NOT NULL,
  reason TEXT NOT NULL, delivery INTEGER NOT NULL, taxable INTEGER NOT NULL, cgst INTEGER NOT NULL, sgst INTEGER NOT NULL, igst INTEGER NOT NULL,
  round_off INTEGER NOT NULL, total INTEGER NOT NULL, client_key TEXT UNIQUE, created_at TEXT NOT NULL, created_by TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS credit_note_lines (
  id INTEGER PRIMARY KEY, credit_note_id INTEGER NOT NULL REFERENCES credit_notes(id), invoice_line_id INTEGER NOT NULL REFERENCES invoice_lines(id),
  qty INTEGER NOT NULL, amount INTEGER NOT NULL);
CREATE TRIGGER IF NOT EXISTS credit_locked BEFORE UPDATE ON credit_notes BEGIN SELECT RAISE(ABORT, 'A credit note cannot be changed'); END;
CREATE TRIGGER IF NOT EXISTS credit_kept BEFORE DELETE ON credit_notes BEGIN SELECT RAISE(ABORT, 'A credit note cannot be deleted'); END;

CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), order_id INTEGER REFERENCES orders(id),
  mode TEXT NOT NULL CHECK (mode IN ('cash','upi','card','bank','cheque','razorpay','opening')), amount INTEGER NOT NULL CHECK (amount > 0), received_on TEXT NOT NULL,
  reference TEXT NOT NULL DEFAULT '', ref_key TEXT UNIQUE, status TEXT NOT NULL CHECK (status IN ('cleared','pending','bounced','reversed')),
  note TEXT NOT NULL DEFAULT '', flag TEXT, reverse_reason TEXT, client_key TEXT UNIQUE, version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, created_by TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS allocations (
  id INTEGER PRIMARY KEY, payment_id INTEGER NOT NULL REFERENCES payments(id), invoice_id INTEGER NOT NULL REFERENCES invoices(id),
  amount INTEGER NOT NULL CHECK (amount > 0), created_at TEXT NOT NULL, ended_at TEXT);
CREATE INDEX IF NOT EXISTS allocations_invoice ON allocations(invoice_id);
CREATE TABLE IF NOT EXISTS adjustments (
  id INTEGER PRIMARY KEY, invoice_id INTEGER NOT NULL REFERENCES invoices(id), type TEXT NOT NULL CHECK (type IN ('tds','discount','bad_debt')),
  amount INTEGER NOT NULL CHECK (amount > 0), reason TEXT NOT NULL, adjusted_on TEXT NOT NULL, ended_at TEXT, end_reason TEXT, created_by TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS refunds (
  id INTEGER PRIMARY KEY, payment_id INTEGER NOT NULL REFERENCES payments(id), amount INTEGER NOT NULL CHECK (amount > 0), refunded_on TEXT NOT NULL,
  reference TEXT NOT NULL, reason TEXT NOT NULL, client_key TEXT UNIQUE, created_by TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bank_lines (
  id INTEGER PRIMARY KEY, line_date TEXT NOT NULL, description TEXT NOT NULL, reference TEXT NOT NULL DEFAULT '', amount INTEGER NOT NULL,
  hash TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','matched','ignored')), payment_id INTEGER REFERENCES payments(id), imported_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS trips (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), invoice_id INTEGER REFERENCES invoices(id), lorry TEXT NOT NULL,
  driver TEXT NOT NULL DEFAULT '', driver_phone TEXT NOT NULL DEFAULT '', bay TEXT NOT NULL DEFAULT '', scheduled_at TEXT, eta TEXT, distance_km INTEGER,
  status TEXT NOT NULL CHECK (status IN ('scheduled','loading','in_transit','hold','delivered','returned','cancelled')), held_from TEXT, hold_reason TEXT,
  eway_number TEXT, eway_override TEXT, challan_number TEXT UNIQUE, departed_at TEXT, delivered_at TEXT, receiver TEXT, photo TEXT,
  broken_result TEXT CHECK (broken_result IN ('credit','credited','none')), returned_result TEXT CHECK (returned_result IN ('credit','credited','resend','none')), resolution_note TEXT, version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS trip_lines (
  id INTEGER PRIMARY KEY, trip_id INTEGER NOT NULL REFERENCES trips(id), order_line_id INTEGER NOT NULL REFERENCES order_lines(id), qty INTEGER NOT NULL CHECK (qty > 0),
  accepted INTEGER NOT NULL DEFAULT 0, broken INTEGER NOT NULL DEFAULT 0, returned INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, template TEXT NOT NULL CHECK (template IN ('invoice_share','dispatch_alert','due_reminder')), customer_id INTEGER NOT NULL REFERENCES customers(id),
  order_id INTEGER REFERENCES orders(id), invoice_id INTEGER REFERENCES invoices(id), trip_id INTEGER REFERENCES trips(id), blanks TEXT NOT NULL, free_text TEXT,
  facts TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('draft','approved','sending','sent','delivered','read','failed','unknown','opened','simulated','discarded')),
  approved_by TEXT, approved_at TEXT, provider_id TEXT UNIQUE, error TEXT, version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, created_by TEXT NOT NULL, sent_at TEXT);
CREATE TABLE IF NOT EXISTS outbox (
  id INTEGER PRIMARY KEY, key TEXT NOT NULL UNIQUE, invoice_id INTEGER NOT NULL REFERENCES invoices(id), message_id INTEGER REFERENCES messages(id),
  status TEXT NOT NULL CHECK (status IN ('waiting','working','done','stopped','check')), attempts INTEGER NOT NULL DEFAULT 0, next_at TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', allowed_by TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS message_events (id INTEGER PRIMARY KEY, message_id INTEGER NOT NULL REFERENCES messages(id), at TEXT NOT NULL, event TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS message_events_message ON message_events(message_id);
CREATE TRIGGER IF NOT EXISTS message_event_locked BEFORE UPDATE ON message_events BEGIN SELECT RAISE(ABORT, 'The delivery record cannot be changed'); END;
CREATE TRIGGER IF NOT EXISTS message_event_kept BEFORE DELETE ON message_events BEGIN SELECT RAISE(ABORT, 'The delivery record cannot be changed'); END;
CREATE TABLE IF NOT EXISTS wa_statuses (provider_id TEXT PRIMARY KEY, status TEXT NOT NULL, error TEXT);
CREATE TABLE IF NOT EXISTS payment_links (
  id INTEGER PRIMARY KEY, invoice_id INTEGER NOT NULL REFERENCES invoices(id), provider_id TEXT UNIQUE, reference TEXT UNIQUE, url TEXT, amount INTEGER NOT NULL, paid INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('creating','active','paid','cancelled','failed')), created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS webhook_events (id TEXT PRIMARY KEY, at TEXT NOT NULL);
CREATE VIEW IF NOT EXISTS invoice_money AS
SELECT i.id, i.total,
  (SELECT COALESCE(SUM(total),0) FROM credit_notes n WHERE n.invoice_id = i.id) credited,
  (SELECT COALESCE(SUM(a.amount),0) FROM allocations a JOIN payments p ON p.id = a.payment_id WHERE a.invoice_id = i.id AND a.ended_at IS NULL AND p.status = 'cleared') paid,
  (SELECT COALESCE(SUM(a.amount),0) FROM allocations a JOIN payments p ON p.id = a.payment_id WHERE a.invoice_id = i.id AND a.ended_at IS NULL AND p.status = 'pending') pending,
  (SELECT COALESCE(SUM(amount),0) FROM adjustments j WHERE j.invoice_id = i.id AND j.ended_at IS NULL) adjusted
FROM invoices i WHERE i.status = 'issued';
CREATE VIEW IF NOT EXISTS payment_money AS
SELECT p.id, p.amount - (SELECT COALESCE(SUM(amount),0) FROM allocations a WHERE a.payment_id = p.id AND a.ended_at IS NULL)
  - (SELECT COALESCE(SUM(amount),0) FROM refunds r WHERE r.payment_id = p.id) unallocated
FROM payments p WHERE p.status IN ('cleared','pending');
CREATE VIEW IF NOT EXISTS order_line_use AS
SELECT l.id, l.order_id,
  (SELECT COALESCE(SUM(il.qty),0) FROM invoice_lines il JOIN invoices i ON i.id = il.invoice_id WHERE il.order_line_id = l.id AND i.status = 'issued')
  - (SELECT COALESCE(SUM(cl.qty),0) FROM credit_note_lines cl JOIN invoice_lines il ON il.id = cl.invoice_line_id WHERE il.order_line_id = l.id) invoiced,
  (SELECT COALESCE(SUM(t.qty - CASE WHEN tr.returned_result IN ('credit','credited','resend') THEN t.returned ELSE 0 END - CASE WHEN tr.broken_result IN ('credit','credited') THEN t.broken ELSE 0 END),0)
    FROM trip_lines t JOIN trips tr ON tr.id = t.trip_id WHERE t.order_line_id = l.id AND tr.status <> 'cancelled') shipped,
  (SELECT COALESCE(SUM(t.accepted + CASE WHEN tr.broken_result = 'none' THEN t.broken ELSE 0 END + CASE WHEN tr.returned_result = 'none' THEN t.returned ELSE 0 END),0)
    FROM trip_lines t JOIN trips tr ON tr.id = t.trip_id WHERE t.order_line_id = l.id AND tr.status IN ('delivered','returned')) delivered
FROM order_lines l;
CREATE TABLE IF NOT EXISTS connector_log (id INTEGER PRIMARY KEY, at TEXT NOT NULL, connector TEXT NOT NULL, ok INTEGER NOT NULL, detail TEXT NOT NULL);
`,n=1,r=e=>new Set(e.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all().map(e=>e.name)),i=(e,t)=>e.pragma(`table_info(${t})`).map(e=>e.name);function a(e){e.pragma(`foreign_keys = OFF`);try{e.transaction(()=>{for(let t of e.prepare(`SELECT type, name FROM sqlite_master WHERE type IN ('view','trigger')`).all())e.exec(`DROP ${t.type} "${t.name}"`);for(let n of[`invoices`,`payments`]){let r=RegExp(`CREATE TABLE IF NOT EXISTS ${n} \\([\\s\\S]*?\\);\\n`).exec(t)[0],a=i(e,n).join(`,`),o=Number(e.prepare(`SELECT COUNT(*) FROM ${n}`).pluck().get());if(e.exec(r.replace(`IF NOT EXISTS ${n} `,`${n}_new `)),e.exec(`INSERT INTO ${n}_new (${a}) SELECT ${a} FROM ${n}`),Number(e.prepare(`SELECT COUNT(*) FROM ${n}_new`).pluck().get())!==o)throw Error(`Upgrade stopped: not every row of ${n} was copied.`);e.exec(`DROP TABLE ${n}; ALTER TABLE ${n}_new RENAME TO ${n}`)}for(let t of[`products`,`invoice_lines`])i(e,t).includes(`load_size`)||e.exec(`ALTER TABLE ${t} ADD COLUMN load_size INTEGER`);if(e.exec(t),e.pragma(`foreign_key_check`).length)throw Error(`Upgrade stopped: some records no longer match. Nothing was changed.`);e.pragma(`user_version = 1`)}).immediate()}finally{e.pragma(`foreign_keys = ON`)}}function o(n,i){let o=new e(n);o.pragma(`journal_mode = WAL`),o.pragma(`synchronous = FULL`),o.pragma(`foreign_keys = ON`),o.pragma(`busy_timeout = 5000`);let s=Number(o.pragma(`user_version`,{simple:!0})??0),c=r(o).has(`invoices`);if(s>1)throw o.close(),Error(`These books were saved by a newer version of the app. Update the app before opening them.`);return c&&s<1?(i?.(o),a(o)):o.transaction(()=>{o.exec(t),c||o.pragma(`user_version = 1`)}).immediate(),o}export{n as VERSION,o as openDb};