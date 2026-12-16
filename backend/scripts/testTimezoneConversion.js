/**
 * Test IST to UTC conversion
 */

const toUTC = (istDateTime, dateStr) => {
  const [hours, minutes] = istDateTime.split(':');
  const istDate = new Date(`${dateStr}T${hours}:${minutes}:00`);
  console.log(`  Local time created: ${istDate.toLocaleString()}`);
  
  const utcDate = new Date(istDate.getTime() - (5.5 * 60 * 60 * 1000));
  console.log(`  UTC after -5:30:   ${utcDate.toISOString()}`);
  
  return utcDate.toISOString();
};

const toIST = (utcDate) => {
  if (!utcDate) return null;
  const date = new Date(utcDate);
  return new Date(date.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
};

console.log('═══ IST ↔ UTC Timezone Conversion Test ═══\n');

console.log('Test 1: IST 23:30 (11:30 PM) → UTC');
const utc1 = toUTC('23:30', '2026-12-15');
console.log(`Result: ${utc1}\n`);

console.log('Test 2: IST 05:00 (5:00 AM next day) → UTC');
const utc2 = toUTC('05:00', '2026-12-16');
console.log(`Result: ${utc2}\n`);

console.log('Test 3: UTC back to IST');
const istBack = toIST('2026-12-15T18:00:00.000Z');
console.log(`UTC: 2026-12-15T18:00:00.000Z`);
console.log(`IST: ${istBack.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`);
console.log(`Full: ${istBack.toLocaleString('en-IN')}\n`);

console.log('═══ Expected Values ═══');
console.log('IST 23:30 → UTC 18:00 (23:30 - 5:30 = 18:00)');
console.log('IST 05:00 (next day) → UTC 23:30 (previous day)');
console.log('  (5:00 - 5:30 = -0:30 = 23:30 previous day)');
