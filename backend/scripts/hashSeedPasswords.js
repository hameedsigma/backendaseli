// scripts/hashSeedPasswords.js — ganti hash dummy seed user demo dengan bcrypt nyata
// Semua user demo memakai password: password123
import { rehashDemoPasswords } from '../services/userService.js';

const n = await rehashDemoPasswords('password123');
console.log(`[seed] ${n} user demo di-hash ulang dengan bcrypt (password123)`);
process.exit(0);
