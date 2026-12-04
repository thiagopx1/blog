// Uso: npm run hash-password -- 'minha senha'
import { hashPassword } from '../api/_lib/auth.js';
const pw = process.argv[2];
if (!pw) {
  console.error("Uso: npm run hash-password -- 'senha'");
  process.exit(1);
}
console.log(hashPassword(pw));
