const bcrypt = require('bcryptjs');
const db = require('./config/database');

console.log('🌱 Seeding MES database...\n');

// ============================================
// USERS
// ============================================
const users = [
  { username: 'oussama.dhouib', password: 'admin123', full_name: 'Oussama Dhouib', role: 'admin' },
  { username: 'gabriele.benozzi', password: 'admin123', full_name: 'Gabriele Benozzi', role: 'admin' },
  { username: 'marco.rossi', password: 'demo123', full_name: 'Marco Rossi', role: 'supervisore' },
  { username: 'luca.bianchi', password: 'demo123', full_name: 'Luca Bianchi', role: 'operatore' },
  { username: 'giuseppe.verdi', password: 'demo123', full_name: 'Giuseppe Verdi', role: 'operatore' },
  { username: 'anna.russo', password: 'demo123', full_name: 'Anna Russo', role: 'operatore' },
  { username: 'paolo.esposito', password: 'demo123', full_name: 'Paolo Esposito', role: 'operatore' },
  { username: 'francesca.romano', password: 'demo123', full_name: 'Francesca Romano', role: 'operatore' },
  { username: 'stefano.colombo', password: 'demo123', full_name: 'Stefano Colombo', role: 'operatore' },
  { username: 'daniela.ricci', password: 'demo123', full_name: 'Daniela Ricci', role: 'operatore' },
];

let userCount = 0;
for (const u of users) {
  const hash = bcrypt.hashSync(u.password, 10);
  const result = db.createUser({ username: u.username, password_hash: hash, full_name: u.full_name, role: u.role });
  if (result) userCount++;
}
console.log(`✅ ${userCount} utenti inseriti`);

// ============================================
// MACHINES
// ============================================
const machines = [
  { code: 'CNC-01', name: 'Centro di Lavoro CNC', department: 'Reparto CNC', type: 'cnc' },
  { code: 'CNC-02', name: 'Centro di Lavoro CNC', department: 'Reparto CNC', type: 'cnc' },
  { code: 'TORN-01', name: 'Tornio Parallelo', department: 'Reparto Tornitura', type: 'lathe' },
  { code: 'TORN-02', name: 'Tornio CNC', department: 'Reparto Tornitura', type: 'lathe' },
  { code: 'FRES-01', name: 'Fresatrice Verticale', department: 'Reparto Fresatura', type: 'milling' },
  { code: 'FRES-02', name: 'Fresatrice Orizzontale', department: 'Reparto Fresatura', type: 'milling' },
  { code: 'RETT-01', name: 'Rettificatrice Piana', department: 'Reparto Rettifica', type: 'grinding' },
  { code: 'RETT-02', name: 'Rettificatrice Cilindrica', department: 'Reparto Rettifica', type: 'grinding' },
  { code: 'BROCC-01', name: 'Brocciatrice', department: 'Reparto Brocciatura', type: 'broaching' },
  { code: 'SALD-01', name: 'Stazione Saldatura', department: 'Reparto Saldatura', type: 'welding' },
  { code: 'TRAP-01', name: 'Trapano Radiale', department: 'Reparto Foratura', type: 'drilling' },
  { code: 'TRAP-02', name: 'Trapano a Colonna', department: 'Reparto Foratura', type: 'drilling' },
];

let machineCount = 0;
for (const m of machines) {
  const result = db.createMachine(m);
  if (result) machineCount++;
}
// Set some machine statuses
db.updateMachine(1, { status: 'busy', current_user_id: 3 });
db.updateMachine(2, { status: 'busy', current_user_id: 4 });
db.updateMachine(3, { status: 'busy', current_user_id: 5 });
db.updateMachine(4, { status: 'free' });
db.updateMachine(5, { status: 'busy', current_user_id: 6 });
db.updateMachine(6, { status: 'breakdown' });
db.updateMachine(7, { status: 'busy', current_user_id: 7 });
db.updateMachine(8, { status: 'busy', current_user_id: 8 });
db.updateMachine(9, { status: 'busy', current_user_id: 9 });
db.updateMachine(10, { status: 'free' });
db.updateMachine(11, { status: 'busy', current_user_id: 10 });
db.updateMachine(12, { status: 'offline' });
console.log(`✅ ${machineCount} macchine inserite`);

// ============================================
// SCRAP REASONS
// ============================================
const reasons = [
  { code: 'DIM', description: 'Difetto dimensionale' },
  { code: 'SUP', description: 'Difetto superficiale' },
  { code: 'OPE', description: 'Errore operatore' },
  { code: 'MAT', description: 'Materiale non conforme' },
  { code: 'UTE', description: 'Rottura utensile' },
  { code: 'MON', description: 'Errore montaggio' },
  { code: 'TER', description: 'Problema termico' },
];

let reasonCount = 0;
for (const r of reasons) {
  const result = db.createScrapReason(r);
  if (result) reasonCount++;
}
console.log(`✅ ${reasonCount} causali scarto inserite`);

// ============================================
// WORK ORDERS
// ============================================
const orders = [
  { order_number: 'ODL-2026-0847', article_code: 'AT-450', article_name: 'Albero motore', machine_id: 1, quantity_required: 150, quantity_produced: 87, phase: 'Tornitura', priority: 'high', due_date: '2026-06-30', status: 'in_progress' },
  { order_number: 'ODL-2026-0851', article_code: 'FL-220', article_name: 'Flangia riduttore', machine_id: 1, quantity_required: 200, quantity_produced: 0, phase: 'Fresatura', priority: 'high', due_date: '2026-07-01', status: 'waiting' },
  { order_number: 'ODL-2026-0839', article_code: 'CS-180', article_name: 'Cuscinetto assiale', machine_id: 7, quantity_required: 300, quantity_produced: 300, phase: 'Rettifica', priority: 'medium', due_date: '2026-06-28', status: 'completed' },
  { order_number: 'ODL-2026-0855', article_code: 'PN-340', article_name: 'Pignone dentato', machine_id: 9, quantity_required: 80, quantity_produced: 0, phase: 'Brocciatura', priority: 'medium', due_date: '2026-07-02', status: 'waiting' },
  { order_number: 'ODL-2026-0860', article_code: 'BL-125', article_name: 'Boccola guida', machine_id: 3, quantity_required: 500, quantity_produced: 220, phase: 'Tornitura', priority: 'low', due_date: '2026-07-03', status: 'in_progress' },
  { order_number: 'ODL-2026-0843', article_code: 'VL-560', article_name: 'Valvola a sfera', machine_id: 5, quantity_required: 100, quantity_produced: 98, phase: 'Fresatura', priority: 'medium', due_date: '2026-06-29', status: 'in_progress' },
  { order_number: 'ODL-2026-0862', article_code: 'TU-770', article_name: 'Tubo raccordo', machine_id: 10, quantity_required: 250, quantity_produced: 0, phase: 'Saldatura', priority: 'low', due_date: '2026-07-05', status: 'waiting' },
  { order_number: 'ODL-2026-0865', article_code: 'DC-890', article_name: 'Disco freno', machine_id: 8, quantity_required: 120, quantity_produced: 45, phase: 'Rettifica', priority: 'high', due_date: '2026-06-30', status: 'in_progress' },
];

let orderCount = 0;
for (const o of orders) {
  const result = db.createOrder(o);
  if (result) orderCount++;
}
console.log(`✅ ${orderCount} ordini di lavoro inseriti`);

// ============================================
// SAMPLE WORK LOGS
// ============================================
const today = new Date().toISOString().substring(0, 10);
const sampleLogs = [
  { wo: 1, user: 3, machine: 1, start: `${today} 08:30:00`, end: `${today} 09:45:22`, dur: 4522, good: 42, scrap: 1 },
  { wo: 1, user: 3, machine: 1, start: `${today} 14:00:00`, end: `${today} 15:22:10`, dur: 4930, good: 45, scrap: 1 },
  { wo: 3, user: 7, machine: 7, start: `${today} 06:00:00`, end: `${today} 10:30:00`, dur: 16200, good: 150, scrap: 3 },
  { wo: 3, user: 7, machine: 7, start: `${today} 11:00:00`, end: `${today} 15:00:00`, dur: 14400, good: 150, scrap: 0 },
  { wo: 5, user: 5, machine: 3, start: `${today} 07:00:00`, end: `${today} 11:30:00`, dur: 16200, good: 110, scrap: 2 },
  { wo: 5, user: 5, machine: 3, start: `${today} 12:30:00`, end: `${today} 16:00:00`, dur: 12600, good: 110, scrap: 0 },
  { wo: 6, user: 6, machine: 5, start: `${today} 08:00:00`, end: `${today} 12:00:00`, dur: 14400, good: 98, scrap: 2 },
  { wo: 8, user: 8, machine: 8, start: `${today} 07:00:00`, end: `${today} 10:30:00`, dur: 12600, good: 45, scrap: 0 },
];

for (const sl of sampleLogs) {
  const log = db.startWork(sl.user, sl.wo, sl.machine);
  // Manually set times
  const logEntry = db.data.work_logs.find(l => l.id === log.id);
  logEntry.start_time = sl.start;
  logEntry.end_time = sl.end;
  logEntry.duration_seconds = sl.dur;
  logEntry.quantity_good = sl.good;
  logEntry.quantity_scrap = sl.scrap;
  logEntry.confirmed = 1;
  logEntry.created_at = sl.start;
}
// Reset machine statuses after seed logs (they were auto-changed by startWork)
db.updateMachine(1, { status: 'busy', current_user_id: 3, current_order_id: 1 });
db.updateMachine(3, { status: 'busy', current_user_id: 5, current_order_id: 5 });
db.updateMachine(5, { status: 'busy', current_user_id: 6, current_order_id: 6 });
db.updateMachine(7, { status: 'busy', current_user_id: 7 });
db.updateMachine(8, { status: 'busy', current_user_id: 8, current_order_id: 8 });

console.log(`✅ ${sampleLogs.length} log di lavoro inseriti`);

// Scrap entries
db.createScrapEntry({ work_log_id: 1, scrap_reason_id: 1, quantity: 1, notes: 'Tolleranza fuori specifica' });
db.createScrapEntry({ work_log_id: 3, scrap_reason_id: 2, quantity: 3, notes: 'Rigature sulla superficie' });
db.createScrapEntry({ work_log_id: 5, scrap_reason_id: 5, quantity: 2, notes: 'Punta rotta durante lavorazione' });
db.createScrapEntry({ work_log_id: 7, scrap_reason_id: 4, quantity: 2, notes: 'Durezza materiale fuori range' });

db.save();
console.log('✅ 4 registrazioni scarti inserite');

console.log('\n🏭 Database MES pronto! Puoi avviare il server con: npm start\n');
console.log('👤 Credenziali demo:');
console.log('   Admin:       oussama.dhouib / admin123');
console.log('   Supervisore: marco.rossi / demo123');
console.log('   Operatore:   luca.bianchi / demo123\n');
