// De onde vêm as linhas do Datasul. Cada fonte expõe: consultar({ banco, sql, nome }) -> linhas[].
import fs from 'node:fs';
import path from 'node:path';

/** Pasta com um JSON por consulta (nome = chave da consulta, ex.: extRepres.json). Para homologação e testes. */
export function fonteArquivo(pasta) {
  return {
    async consultar({ nome }) { const a = path.join(pasta, `${nome}.json`); return fs.existsSync(a) ? JSON.parse(fs.readFileSync(a, 'utf8')) : []; },
  };
}

/** ODBC do OpenEdge (driver Progress/DataDirect instalado pela TI). Uma variável por banco lógico, com usuário só de leitura:
 *  DATASUL_ODBC_MGCAD, DATASUL_ODBC_EMS2ESP, DATASUL_ODBC_EMS2MOV (ex.: "DSN=datasul_mgcad;UID=leitura;PWD=..."). Nunca grave isso no projeto.
 *  Requer `npm i odbc` na pasta server. NÃO foi testado contra o Datasul real. */
export function fonteOdbc(env = process.env) {
  return {
    async consultar({ banco, sql }) {
      const cs = env[`DATASUL_ODBC_${banco.toUpperCase()}`];
      if (!cs) throw new Error(`Falta a variável DATASUL_ODBC_${banco.toUpperCase()}`);
      if (!/^\s*select\b/i.test(sql)) throw new Error('Somente SELECT é permitido');
      const odbc = await import('odbc').catch(() => { throw new Error('Pacote "odbc" não instalado (npm i odbc na pasta server)'); });
      const con = await odbc.connect(cs);
      try { return [...(await con.query(sql))]; } finally { await con.close(); }
    },
  };
}
