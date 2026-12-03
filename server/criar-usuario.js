// Cria ou troca a senha de um usuário do login local.
// Uso: node criar-usuario.js <matricula> <login> <senha>
import crypto from 'node:crypto';
import { conectar, consultar, tipoBanco } from './banco.js';
const [matricula, login, senha] = process.argv.slice(2);
if (!matricula || !login || !senha) { console.log('Uso: node criar-usuario.js <matricula> <login> <senha>'); process.exit(1); }
const sal = crypto.randomBytes(16).toString('hex');
const hash = `scrypt$${sal}$${crypto.scryptSync(senha, sal, 32).toString('hex')}`;
await conectar();
if (tipoBanco === 'sqlserver') {
  await consultar(`MERGE plataforma.usuarios AS t USING (SELECT $1 AS matricula) AS s ON t.matricula = s.matricula
    WHEN MATCHED THEN UPDATE SET login = $2, senha_hash = $3, atualizado_em = sysdatetime()
    WHEN NOT MATCHED THEN INSERT (matricula, login, senha_hash) VALUES ($1, $2, $3);`, [matricula, login.toLowerCase(), hash]);
} else {
  await consultar(`insert into plataforma.usuarios (matricula, login, senha_hash) values ($1, $2, $3)
    on conflict (matricula) do update set login = excluded.login, senha_hash = excluded.senha_hash, atualizado_em = now()`, [matricula, login.toLowerCase(), hash]);
}
console.log(`Usuário ${login} (matrícula ${matricula}) gravado.`);
process.exit(0);
