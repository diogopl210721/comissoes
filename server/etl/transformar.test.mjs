import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformarCadastros, transformarVendasRevenda, primeiraQuantidade } from './transformar.mjs';
import { consultaVendasRevenda } from './consultas.mjs';
import { upsertPg, upsertMs, limpezaVendasRevenda } from './carregar.mjs';
import { executar } from './index.mjs';
import { lerListaRh } from './rh.mjs';

const cfgBase = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'config.json'), 'utf8'));
const cfg = { ...cfgBase, regionais: { lista: [{ id: 'R1', nome: 'Regional 1', bases: ['6'] }] } };

// Dados FICTÍCIOS no formato do Datasul (nenhum dado real).
const dados = {
  estabelec: [
    { 'cod-estabel': '6', nome: 'Consigaz Distribuidora de Gas Ltda', cidade: 'CANOAS', estado: 'rs' },
    { 'cod-estabel': '10001', nome: 'U2-PAR PARTICIPACOES LTDA.', cidade: 'Barueri', estado: 'SP' },
  ],
  extRepres: [
    { 'cod-rep': 100, 'cod-super': 0, 'cod-estabel': '6', cargo: 'Gerente', departamento: '0' },
    { 'cod-rep': 200, 'cod-super': 0, 'cod-estabel': '6', cargo: 'SUPERVISOR', departamento: '0' },
    { 'cod-rep': 301, 'cod-super': 200, 'cod-estabel': '6', cargo: 'VENDEDOR', departamento: '0' },
    { 'cod-rep': 302, 'cod-super': 200, 'cod-estabel': '6', cargo: 'Vendedor', departamento: '0' },
    { 'cod-rep': 303, 'cod-super': 0, 'cod-estabel': '6', cargo: 'Vendedor', departamento: '0' },
    { 'cod-rep': 304, 'cod-super': 200, 'cod-estabel': '6', cargo: 'Consultor PV', departamento: '13104' },
    { 'cod-rep': 305, 'cod-super': 200, 'cod-estabel': '6', cargo: 'Executivo GC', departamento: '0' },
    { 'cod-rep': 306, 'cod-super': 200, 'cod-estabel': '6', cargo: 'Vendedor', departamento: '0' },
    { 'cod-rep': 400, 'cod-super': 0, 'cod-estabel': '10001', cargo: 'Vendedor', departamento: '0' },
    { 'cod-rep': 500, 'cod-super': 0, 'cod-estabel': '', cargo: 'Vendedor', departamento: '0' },
  ],
  repres: [
    { 'cod-rep': 100, nome: 'ANA GERENTE', 'nome-abrev': 'ana', 'dt-deslig': null, 'e-mail': 'ana@teste.local' },
    { 'cod-rep': 200, nome: 'BRUNO SUPERVISOR', 'nome-abrev': 'bruno', 'dt-deslig': null, 'e-mail': 'bruno@teste.local' },
    { 'cod-rep': 301, nome: 'CARLA VENDEDORA', 'nome-abrev': 'carla', 'dt-deslig': null, 'e-mail': 'comercial@teste.local' },
    { 'cod-rep': 302, nome: 'DIEGO VENDEDOR', 'nome-abrev': 'diego', 'dt-deslig': null, 'e-mail': 'comercial@teste.local' },
    { 'cod-rep': 303, nome: 'ELIANA SEM EQUIPE', 'nome-abrev': 'eliana', 'dt-deslig': null, 'e-mail': '' },
    { 'cod-rep': 304, nome: 'FABIO POS VENDAS', 'nome-abrev': 'fabio', 'dt-deslig': null, 'e-mail': 'fabio@teste.local' },
    { 'cod-rep': 305, nome: 'GUSTAVO EXECUTIVO', 'nome-abrev': 'gus', 'dt-deslig': null, 'e-mail': '' },
    { 'cod-rep': 306, nome: 'HELENA ANTIGA', 'nome-abrev': 'helena', 'dt-deslig': '2020-01-10 00:00:00.0', 'e-mail': '' },
    { 'cod-rep': 400, nome: 'FORA DA BASE', 'nome-abrev': 'x', 'dt-deslig': null, 'e-mail': '' },
  ],
};
const hoje = new Date('2026-12-09');

describe('ETL · cadastros', () => {
  const r = transformarCadastros(dados, cfg, hoje);
  const t = r.tabelas;
  it('só entram as bases operacionais, com UF em maiúsculas e cidade formatada', () => {
    expect(t.bases).toEqual([{ id: '6', nome: 'Canoas', uf: 'RS', regional_id: 'R1' }]);
  });
  it('cargo vira perfil, Consultor PV vai para o módulo PV e Executivo GC é ignorado', () => {
    const p = Object.fromEntries(t.profissionais.map(x => [x.matricula, x]));
    expect(p['100'].cargo).toBe('regional');
    expect(p['200'].cargo).toBe('supervisor');
    expect(p['301'].cargo).toBe('consultor'); expect(p['301'].modulo).toBe('COM');
    expect(p['304'].modulo).toBe('PV');
    expect(p['305']).toBeUndefined();
  });
  it('desligado antigo, fora da base e sem estabelecimento não entram', () => {
    const cods = t.profissionais.map(x => x.matricula);
    expect(cods).not.toContain('306'); expect(cods).not.toContain('400'); expect(cods).not.toContain('500');
  });
  it('equipe nasce do supervisor; posições = consultores ativos dele; sem supervisor fica sem equipe', () => {
    expect(t.equipes).toHaveLength(1);
    expect(t.equipes[0]).toMatchObject({ id: 'EQ-200', supervisor_matricula: '200', base_id: '6', regional_id: 'R1', posicoes: 3 });
    const p = Object.fromEntries(t.profissionais.map(x => [x.matricula, x]));
    expect(p['301'].equipe_id).toBe('EQ-200'); expect(p['303'].equipe_id).toBeNull();
  });
  it('e-mail vazio ou compartilhado vira provisório, sem inventar e-mail pessoal', () => {
    const p = Object.fromEntries(t.profissionais.map(x => [x.matricula, x]));
    expect(p['100'].email).toBe('ana@teste.local');
    expect(p['301'].email).toBe('301@sem-email.consigaz.invalid');
    expect(p['303'].email).toBe('303@sem-email.consigaz.invalid');
  });
  it('avisos dizem o que ficou de fora', () => {
    const a = r.avisos.join('\n');
    expect(a).toMatch(/sem supervisor válido/); expect(a).toMatch(/Executivo GC|executivo gc/); expect(a).toMatch(/e-mail pessoal/);
  });
  it('representantes carregam departamento e supervisor', () => {
    const x = t.representantes.find(r => r.codigo === '304');
    expect(x).toMatchObject({ departamento: 'Pós-Vendas', codigo_supervisor: '200', ativo: 1 });
  });
  it('cod-rep repetido no ext-repres não duplica a pessoa (quebraria a chave primária)', () => {
    const d2 = { ...dados, extRepres: [...dados.extRepres, { 'cod-rep': 100, 'cod-super': 0, 'cod-estabel': '6', cargo: 'Supervisor', departamento: '0' }] };
    const r2 = transformarCadastros(d2, cfg, hoje);
    expect(r2.tabelas.profissionais.filter(x => x.matricula === '100')).toHaveLength(1);
    expect(r2.tabelas.profissionais.find(x => x.matricula === '100').cargo).toBe('regional');
    expect(r2.avisos.join('\n')).toMatch(/repetido/);
  });
  it('acessos fixos (presidente, gerente geral, admin) entram como configurados', () => {
    const c2 = { ...cfg, acessosFixos: [{ matricula: '0001', nome: 'Fulano', cargo: 'presidente', email: 'FULANO@teste.local' }] };
    const p = transformarCadastros(dados, c2, hoje).tabelas.profissionais.find(x => x.matricula === '0001');
    expect(p).toMatchObject({ cargo: 'presidente', email: 'fulano@teste.local', ativo: 1 });
  });
});

describe('ETL · lista do RH', () => {
  const csv = '﻿Código;Matrícula;Situação;E-mail;Desligamento;Supervisor\n'
    + '100;9100;Ativo;ANA@teste.local;;\n'
    + '200;9200;Ativo;bruno@teste.local;;\n'
    + '301;9301;Afastado;carla@teste.local;;200\n'
    + '302;9302;Desligado;diego@teste.local;15/11/2026;\n'
    + '303;9303;Ativo;e-mail-ruim;;200\n'
    + '777;9777;Ativo;fantasma@teste.local;;\n';
  const rh = lerListaRh(csv);
  const r = transformarCadastros(dados, cfg, hoje, rh);
  const p = Object.fromEntries(r.tabelas.profissionais.map(x => [x.codigo_representante, x]));
  it('lê CSV com BOM, acento no cabeçalho, ponto e vírgula e data brasileira', () => {
    expect(rh.porCodigo.get('302')).toMatchObject({ ativo: false, desligamento: '2026-11-15', matricula: '9302' });
    expect(rh.porCodigo.get('100').email).toBe('ana@teste.local');
    expect(rh.avisos.join(' ')).toMatch(/1 e-mail/);
  });
  it('exige colunas código e situação', () => {
    expect(() => lerListaRh('nome;email\nx;y')).toThrow(/codigo/);
  });
  it('a lista do RH decide ativo, matrícula e e-mail', () => {
    expect(p['100']).toMatchObject({ matricula: '9100', email: 'ana@teste.local', ativo: 1 });
    expect(p['301']).toMatchObject({ ativo: 1, email: 'carla@teste.local' }); // afastado continua ativo
    expect(p['302']).toMatchObject({ ativo: 0, data_desligamento: '2026-11-15' });
  });
  it('quem não está na lista entra inativo e vira aviso; e-mail inválido cai no provisório', () => {
    expect(p['304'].ativo).toBe(0);
    expect(p['303'].email).toBe('303@sem-email.consigaz.invalid');
    const a = r.avisos.join('\n');
    expect(a).toMatch(/não constam na lista do RH/); expect(a).toMatch(/777/);
  });
  it('supervisor e equipe usam a matrícula do RH; coluna supervisor corrige o vínculo', () => {
    expect(r.tabelas.equipes[0].supervisor_matricula).toBe('9200');
    expect(p['303'].equipe_id).toBe('EQ-200'); // vínculo vindo do RH (no Datasul estava sem supervisor)
    expect(r.tabelas.equipes[0].posicoes).toBe(2); // 301 (afastado, ativo) + 303; 302 desligado, 304 fora da lista e 306 antigo não contam
  });
  it('sem lista, o comportamento anterior continua (todos ativos)', () => {
    const sem = transformarCadastros(dados, cfg, hoje).tabelas.profissionais;
    expect(sem.every(x => x.ativo === 1)).toBe(true);
  });
});

describe('ETL · vendas da Revenda', () => {
  it('usa a primeira posição de qt-faturada, item em maiúsculas e soma por chave', () => {
    expect(primeiraQuantidade('480;480')).toBe(480);
    const l = (o) => ({ 'cod-estabel': '6', 'dt-emis-nota': '2026-10-05 00:00:00.0', 'cod-emitente': 9, 'cod-rep': 70000, 'cod-canal-venda': 902, 'it-codigo': 'gc0013', 'qt-faturada': '480;480', 'vl-tot-item': 100.5, ...o });
    const r = transformarVendasRevenda([l({}), l({ 'dt-emis-nota': '2026-10-20 00:00:00.0', 'qt-faturada': '20;20' }), l({ 'it-codigo': 'GC0020' }), l({ 'qt-faturada': 'abc' })]);
    expect(r.tabelas.vendas_revenda).toHaveLength(2);
    expect(r.tabelas.vendas_revenda.find(x => x.item === 'GC0013')).toMatchObject({ competencia: '2026-10', quantidade: 500, valor: 201, cod_canal: '902', cod_rep2: null });
    expect(r.avisos[0]).toMatch(/1 linha/);
  });
  it('a consulta exclui nota cancelada e limita ao mês (dezembro vira janeiro do ano seguinte)', () => {
    const q = consultaVendasRevenda(['6'], '2026-12');
    expect(q.sql).toMatch(/dt-cancela" IS NULL/); expect(q.sql).toMatch(/>= '2026-12-01'/); expect(q.sql).toMatch(/< '2027-01-01'/);
    expect(q.sql.trim().toLowerCase().startsWith('select')).toBe(true);
  });
});

describe('ETL · gravação', () => {
  it('upsert de profissionais preserva usuario_salesforce (PostgreSQL e SQL Server)', () => {
    const l = { matricula: '1', nome: 'A', usuario_salesforce: null, ativo: 1 };
    expect(upsertPg('profissionais', l).texto).not.toMatch(/usuario_salesforce=excluded/);
    expect(upsertPg('profissionais', l).texto).toMatch(/on conflict \(matricula\)/);
    expect(upsertMs('profissionais', l).texto).not.toMatch(/SET .*usuario_salesforce=@p3/);
  });
  it('recusa nome de coluna suspeito', () => {
    expect(() => upsertPg('bases', { 'id; drop table x': 1 })).toThrow();
  });
  it('limpeza de vendas é restrita ao mês e às bases carregadas', () => {
    const lm = limpezaVendasRevenda(['2026-10'], ['6']);
    expect(lm.ms).toMatch(/competencia IN \('2026-10'\)/); expect(lm.params).toEqual([['2026-10'], ['6']]);
  });
});

describe('ETL · execução completa em simulação', () => {
  it('lê da fonte, converte e não grava', async () => {
    const fonte = { async consultar({ nome }) { return nome === 'vendasRevenda' ? [] : dados[nome]; } };
    const r = await executar({ fonte, mes: '2026-10', simular: true, cfg });
    expect(r.gravado).toBe(false); expect(r.resumo.profissionais).toBe(6); expect(r.resumo.vendas_revenda).toBe(0);
  });
  it('a fonte só aceita SELECT', async () => {
    const { fonteOdbc } = await import('./fontes.mjs');
    await expect(fonteOdbc({ DATASUL_ODBC_MGCAD: 'x' }).consultar({ banco: 'mgcad', sql: 'DELETE FROM pub."repres"' })).rejects.toThrow(/SELECT/);
  });
});

// ---------- Quadro RH da folha como lista do RH e agenda da carga automática ----------
import { lerQuadroRh, buscarRh } from './rh.mjs';
import { mesesParaRecarregar } from './agendador.mjs';

describe('Quadro RH da folha', () => {
  const linhas = [
    ['', '', '', '', '', '', 'Período de: 01/10/2026 a 31/10/2026'],
    ['Empresa', 'Estab.', 'Localidade', 'Matrícula', 'Nome', 'Admissão', 'Cargo Básico-Descrição', 'Centro Custo-Descrição'],
    ['1', '006', 'CANOAS', '333', 'Ana Paula Souza', '2024-01-03', 'CONSULTOR EXP DE NEGOCIOS', 'REVENDA - (Canoas)'],
    ['1', '001', 'BARUERI', '2616', 'Bruno Lima', '2018-08-13', 'CONSULTOR COMERCIAL SR', 'VENDAS - (Barueri)'],
    ['8', '099', 'CORPORATIVO', '2616', 'Carla Dias', '2020-01-01', 'ANALISTA', 'ADM'],
  ];
  it('acha o cabeçalho, trata todos como ativos e não liga matrícula repetida entre empresas', () => {
    const rh = lerQuadroRh(linhas);
    expect(rh.porMatricula.has('333')).toBe(true);
    expect(rh.porMatricula.has('2616')).toBe(false);
    expect(rh.avisos.join(' ')).toMatch(/mais de uma empresa/);
  });
  it('liga pelo nome; pela matrícula só se o nome bater', () => {
    const rh = lerQuadroRh(linhas);
    expect(buscarRh(rh, '91001', 'ANA PAULA SOUZA')?.matricula).toBe('333');
    expect(buscarRh(rh, '333', 'Ana Souza')?.matricula).toBe('333');
    expect(buscarRh(rh, '333', 'Outra Pessoa')).toBeNull();
  });
});

describe('carga automática', () => {
  it('nos dias 1 a 10 recarrega o mês anterior também', () => {
    expect(mesesParaRecarregar(new Date(2026, 11, 5))).toEqual(['2026-11', '2026-12']);
    expect(mesesParaRecarregar(new Date(2026, 11, 15))).toEqual(['2026-12']);
    expect(mesesParaRecarregar(new Date(2027, 0, 3))).toEqual(['2026-12', '2027-01']);
  });
});

describe('Representante 2 vindo do ext-emitente', () => {
  it('preenche cod_rep2 pelo cliente e deixa vazio quem não tem', async () => {
    const { transformarVendasRevenda } = await import('./transformar.mjs');
    const l = (cli) => ({ 'cod-estabel': '6', 'dt-emis-nota': '2026-10-05', 'cod-emitente': cli, 'cod-rep': 90091, 'cod-canal-venda': 902, 'it-codigo': 'gc0013', 'qt-faturada': '10;10', 'vl-tot-item': 100 });
    const r = transformarVendasRevenda([l(1), l(2)], new Map([['1', '70056']]));
    const v = r.tabelas.vendas_revenda;
    expect(v.find(x => x.cod_cliente === '1').cod_rep2).toBe('70056');
    expect(v.find(x => x.cod_cliente === '2').cod_rep2).toBeNull();
    expect(v[0].item).toBe('GC0013');
  });
});

describe('OS (ESOS0301) e acordos (ESOS0306) do Datasul', () => {
  it('monta a OS com o tanque, o recipiente, o representante do cliente e o acordo atendido', async () => {
    const { transformarOS, recipienteDaDescricao } = await import('./transformar.mjs');
    expect(recipienteDaDescricao('Tanque Estacionario Vertical B-190 Class')).toBe('B190');
    expect(recipienteDaDescricao('Botijão P-13 Classe 2.1')).toBe('P13');
    const r = transformarOS({
      os: [{ 'nr-ordem-servico': 2257189, 'cod-motivo': 46, situacao: 7, 'cod-emitente': 385913, 'dt-conclusao-servico': '2026-11-18', cep: '80240-030', 'nr-acordo-comercial': 99 },
           { 'nr-ordem-servico': 5, 'cod-motivo': 35, situacao: 6, 'cod-emitente': 1, 'dt-conclusao-servico': '2026-11-20', 'nr-acordo-comercial': 0 }],
      itens: [{ 'nr-ordem-servico': 2257189, 'nr-sequencia': 1, 'it-codigo': 'PA0515', 'qt-remessa': 2, 'qt-retorno': 0 }],
      descricoes: new Map([['PA0515', 'Tanque Estacionario Vertical B-190 Class']]),
      repCliente: new Map([['385913', '4102']]),
      acordos: [{ 'nr-acordo-comercial': 99, 'cod-emitente': 385913, 'cod-rep': 4102, 'vl-servico': 1250, situacao: 2 }],
    });
    const [a, b] = r.tabelas.ordens_servico;
    expect(a).toMatchObject({ numero: '2257189', situacao: 'Atendida', item: 'Tanque Estacionario Vertical B-190 Class', recipiente: 'B190', quantidade: 2, codigo_representante: '4102', data_conclusao: '2026-11-18', cep: '80240030' });
    expect(b).toMatchObject({ situacao: 'Aberta', data_conclusao: null });
    expect(r.tabelas.acordos[0]).toMatchObject({ numero: '99', situacao: 'Atendida', data_conclusao: '2026-11-18', valor_servico: 1250, os_numero: '2257189' });
    expect(r.avisos.some(x => x.includes('sem representante'))).toBe(true);
  });
});
