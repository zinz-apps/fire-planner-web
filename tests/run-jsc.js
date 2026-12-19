// Command-line version of the check (run through tests/run.sh).
import { runAll } from './compare.js';

const golden = JSON.parse(read('tests/golden.json'));
let failed = 0, checks = 0, exact = 0;
runAll(golden, (group) => {
  checks += group.checks;
  exact += group.exact;
  const note = group.worst > 0 ? `  (largest difference ${group.worst.toExponential(1)})` : '';
  print(`${group.ok ? 'ok  ' : group.soft ? 'note' : 'FAIL'}  ${group.name} — ${group.exact}/${group.checks} identical${note}  ${group.ms} ms`);
  if (!group.ok) {
    if (!group.soft) failed++;
    for (const line of group.failures.slice(0, 8)) print('        ' + line);
    if (group.failures.length > 8) print(`        … and ${group.failures.length - 8} more`);
  }
});
print(`\n${failed === 0 ? 'ALL OK' : failed + ' GROUPS FAILED'} — ${exact} of ${checks} values identical to the Mac app`);
if (failed > 0) quit(1);
