// Gerador determinístico dos dados fictícios (mesma semente = mesmos dados).
// Nenhum nome, cliente ou documento corresponde a pessoas ou empresas reais.
import type {
  Base, Dataset, Equipe, Profissional, Regional, SFCaptacao, SFConta, SFOcorrencia, SFOportunidade, TotvsFaturamento,
  TotvsOS, TotvsRepresentante, TotvsAcordo, Segmento, TipoOcorrencia,
} from '../engine/types';
import { compsEntre } from '../engine/calendario';
import { gerarVendasRevenda, dadosRevendaDemo } from './seedRevenda';

export let COMP_INICIAL = '2025-12';
export let COMP_ATUAL = '2026-11';
export let HOJE = '2026-11-30';
export const SENHA_DEMO = 'teste1234';
/** Módulos visíveis nesta fase. Pós-Vendas fica oculto até ser iniciado. */
export let MODULOS_ATIVOS: ('COM' | 'PV')[] = ['COM', 'PV'];

/** Chamado na inicialização (main.tsx) com a config.json. hoje = null mantém as datas do simulador. */
export function configurar(hoje: string | null, modulos: ('COM' | 'PV')[]) {
  MODULOS_ATIVOS = modulos?.length ? modulos : ['COM'];
  if (!hoje) return;
  HOJE = hoje;
  COMP_ATUAL = hoje.slice(0, 7);
  const [a, m] = COMP_ATUAL.split('-').map(Number);
  const ini = new Date(Date.UTC(a, m - 1 - 11, 1));
  COMP_INICIAL = `${ini.getUTCFullYear()}-${String(ini.getUTCMonth() + 1).padStart(2, '0')}`;
}

function prng(seed: number) {
  let a = seed;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const REGIONAIS: Regional[] = [
  { id: 'r1', nome: 'Regional 1 · SP/PR' },
  { id: 'r2', nome: 'Regional 2 · SC/RS' },
];
export const BASES: Base[] = [
  { id: 'bar', nome: 'Barueri', uf: 'SP', regionalId: 'r1' },
  { id: 'ara', nome: 'Araucária', uf: 'PR', regionalId: 'r1' },
  { id: 'pob', nome: 'Porto Belo', uf: 'SC', regionalId: 'r2' },
  { id: 'can', nome: 'Canoas', uf: 'RS', regionalId: 'r2' },
];
const CIDADES: Record<string, [string[], string]> = {
  bar: [['Barueri', 'Osasco', 'Santana de Parnaíba', 'Carapicuíba'], '064'],
  ara: [['Araucária', 'Curitiba', 'Campo Largo', 'São José dos Pinhais'], '837'],
  pob: [['Porto Belo', 'Itapema', 'Balneário Camboriú', 'Bombinhas'], '883'],
  can: [['Canoas', 'Porto Alegre', 'Esteio', 'Sapucaia do Sul'], '924'],
};

type P = Omit<Profissional, 'ativo'> & { ativo?: boolean };
const pessoa = (x: P): Profissional => ({ ativo: true, ...x });
const mail = (nome: string) => nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(' ').filter((_, i, a) => i === 0 || i === a.length - 1).join('.') + '@demo.test';

// Revenda e Licitações (fictícios): entram pelo menu "Minha comissão" quando estão na equipe da área.
const PESSOAS_REV_LIC: Profissional[] = [
  pessoa({ id: 'rev-sup', nome: 'Rogério Batista', matricula: '9101', cargo: 'consultor', modulo: 'COM', baseId: 'can', regionalId: 'r2', email: 'revenda.supervisor@demo.test', titulo: 'Supervisor da Revenda · Canoas', codTotvs: '7100' }),
  pessoa({ id: 'rev-int', nome: 'Luciana Prates', matricula: '9102', cargo: 'consultor', modulo: 'COM', baseId: 'can', regionalId: 'r2', email: 'revenda.interno@demo.test', titulo: 'Vendedora interna da Revenda · Canoas', codTotvs: '7001' }),
  pessoa({ id: 'rev-con', nome: 'Henrique Dalla', matricula: '9103', cargo: 'consultor', modulo: 'COM', baseId: 'can', regionalId: 'r2', email: 'revenda.consultor@demo.test', titulo: 'Consultor de expansão da Revenda · Canoas', codTotvs: '91001' }),
  pessoa({ id: 'lic-ana', nome: 'Patrícia Moura', matricula: '9301', cargo: 'consultor', modulo: 'COM', email: 'licitacao.analista@demo.test', titulo: 'Analista de Licitações' }),
  pessoa({ id: 'lic-ass', nome: 'Bruno Seixas', matricula: '9302', cargo: 'consultor', modulo: 'COM', email: 'licitacao.assistente@demo.test', titulo: 'Assistente de Licitações' }),
  pessoa({ id: 'lic-sup', nome: 'Simone Arantes', matricula: '9303', cargo: 'consultor', modulo: 'COM', email: 'licitacao.supervisora@demo.test', titulo: 'Supervisora de Licitações' }),
];

export const PROFISSIONAIS: Profissional[] = [
  pessoa({ id: 'pres', nome: 'Ricardo Almeida Prado', matricula: '0001', cargo: 'presidente', email: 'presidente@demo.test', titulo: 'Presidente' }),
  pessoa({ id: 'dir', nome: 'Gilberto Nunes Ferreira', matricula: '0002', cargo: 'presidente', email: 'diretor@demo.test', titulo: 'Diretor de Tecnologia' }),
  pessoa({ id: 'ggc', nome: 'Fernanda Costa Lima', matricula: '0010', cargo: 'gg', modulo: 'COM', email: 'gg.comercial@demo.test', titulo: 'Gerente Geral Comercial' }),
  pessoa({ id: 'ggp', nome: 'Marcos Vinícius Teles', matricula: '0011', cargo: 'gg', modulo: 'PV', email: 'gg.posvendas@demo.test', titulo: 'Gerente Geral de Pós-Vendas' }),
  pessoa({ id: 'reg1', nome: 'Paulo Henrique Duarte', matricula: '0101', cargo: 'regional', regionalId: 'r1', email: 'regional1@demo.test', titulo: 'Gerente Regional 1 (Barueri e Araucária)' }),
  pessoa({ id: 'reg2', nome: 'Juliana Ferraz', matricula: '0102', cargo: 'regional', regionalId: 'r2', email: 'regional2@demo.test', titulo: 'Gerente Regional 2 (Porto Belo e Canoas)' }),
  pessoa({ id: 'sup-bar', nome: 'André Nogueira', matricula: '1101', cargo: 'supervisor', modulo: 'COM', baseId: 'bar', regionalId: 'r1', equipeId: 'com-bar', email: 'sup.barueri@demo.test', titulo: 'Supervisor Comercial · Barueri', codSF: 'SF-1101', codTotvs: '71101' }),
  pessoa({ id: 'sup-ara', nome: 'Camila Rocha', matricula: '1102', cargo: 'supervisor', modulo: 'COM', baseId: 'ara', regionalId: 'r1', equipeId: 'com-ara', email: 'sup.araucaria@demo.test', titulo: 'Supervisora Comercial · Araucária', codSF: 'SF-1102', codTotvs: '71102' }),
  pessoa({ id: 'sup-pob', nome: 'Thiago Martins', matricula: '1103', cargo: 'supervisor', modulo: 'COM', baseId: 'pob', regionalId: 'r2', equipeId: 'com-pob', email: 'sup.portobelo@demo.test', titulo: 'Supervisor Comercial · Porto Belo', codSF: 'SF-1103', codTotvs: '71103' }),
  pessoa({ id: 'sup-can', nome: 'Luciana Becker', matricula: '1104', cargo: 'supervisor', modulo: 'COM', baseId: 'can', regionalId: 'r2', equipeId: 'com-can', email: 'sup.canoas@demo.test', titulo: 'Supervisora Comercial · Canoas', codSF: 'SF-1104', codTotvs: '71104' }),
  pessoa({ id: 'sup-pv1', nome: 'Roberto Sá', matricula: '1201', cargo: 'supervisor', modulo: 'PV', regionalId: 'r1', equipeId: 'pv-r1', email: 'sup.pv1@demo.test', titulo: 'Supervisor de Pós-Vendas · Regional 1', codSF: 'SF-1201', codTotvs: '71201' }),
  pessoa({ id: 'sup-pv2', nome: 'Aline Schmitt', matricula: '1202', cargo: 'supervisor', modulo: 'PV', regionalId: 'r2', equipeId: 'pv-r2', email: 'sup.pv2@demo.test', titulo: 'Supervisora de Pós-Vendas · Regional 2', codSF: 'SF-1202', codTotvs: '71202' }),
  ...([
    ['bruno', 'Bruno Carvalho', 'bar', '2311'], ['larissa', 'Larissa Mendes', 'bar', '2312'], ['felipe', 'Felipe Araújo', 'bar', '2313'],
    ['gustavo', 'Gustavo Pereira', 'ara', '2321'], ['renata', 'Renata Kowalski', 'ara', '2322'],
    ['eduardo', 'Eduardo Silveira', 'pob', '2331'], ['priscila', 'Priscila Hoffmann', 'pob', '2332'], ['mateus', 'Mateus Koch', 'pob', '2333'],
    ['vanessa', 'Vanessa Lopes', 'can', '2341'], ['rafael', 'Rafael Moreira', 'can', '2342'],
  ] as const).map(([id, nome, b, mat]) => pessoa({
    id, nome, matricula: mat, cargo: 'consultor', modulo: 'COM', baseId: b, regionalId: BASES.find(x => x.id === b)!.regionalId,
    equipeId: `com-${b}`, email: mail(nome), titulo: `Consultor(a) Comercial · ${BASES.find(x => x.id === b)!.nome}`, codSF: `SF-${mat}`, codTotvs: `7${mat}`,
  })),
  pessoa({ id: 'sergio', nome: 'Sérgio Lima', matricula: '2343', cargo: 'consultor', modulo: 'COM', baseId: 'can', regionalId: 'r2', equipeId: 'com-can', email: 'sergio.lima@demo.test', titulo: 'Consultor Comercial · Canoas (desligado em out/26)', codSF: 'SF-2343', codTotvs: '72343', desligado: true, ativo: false }),
  ...([
    ['daniela', 'Daniela Ribeiro', 'bar', '3311'], ['leonardo', 'Leonardo Faria', 'bar', '3312'],
    ['tatiane', 'Tatiane Wolff', 'ara', '3321'], ['henrique', 'Henrique Bastos', 'ara', '3322'],
    ['carolina', 'Carolina Zanella', 'pob', '3331'], ['murilo', 'Murilo Fontana', 'pob', '3332'],
    ['isabela', 'Isabela Krause', 'can', '3341'], ['otavio', 'Otávio Schneider', 'can', '3342'],
  ] as const).map(([id, nome, b, mat]) => {
    const reg = BASES.find(x => x.id === b)!.regionalId;
    return pessoa({
      id, nome, matricula: mat, cargo: 'consultor', modulo: 'PV', baseId: b, regionalId: reg, equipeId: `pv-${reg}`,
      email: mail(nome), titulo: `Consultor(a) de Pós-Vendas · ${BASES.find(x => x.id === b)!.nome}`, codSF: `SF-${mat}`, codTotvs: `7${mat}`,
    });
  }),
  pessoa({ id: 'admin', nome: 'Administrador TI', matricula: '9000', cargo: 'admin', email: 'admin@demo.test', titulo: 'Administrador da plataforma (TI)' }),
];

export const EQUIPES: Equipe[] = [
  { id: 'com-bar', nome: 'Comercial Barueri', modulo: 'COM', baseId: 'bar', regionalId: 'r1', supervisorId: 'sup-bar', posicoes: 3 },
  { id: 'com-ara', nome: 'Comercial Araucária', modulo: 'COM', baseId: 'ara', regionalId: 'r1', supervisorId: 'sup-ara', posicoes: 3 },
  { id: 'com-pob', nome: 'Comercial Porto Belo', modulo: 'COM', baseId: 'pob', regionalId: 'r2', supervisorId: 'sup-pob', posicoes: 3 },
  { id: 'com-can', nome: 'Comercial Canoas', modulo: 'COM', baseId: 'can', regionalId: 'r2', supervisorId: 'sup-can', posicoes: 3 },
  { id: 'pv-r1', nome: 'Pós-Vendas Regional 1', modulo: 'PV', regionalId: 'r1', supervisorId: 'sup-pv1', posicoes: 4 },
  { id: 'pv-r2', nome: 'Pós-Vendas Regional 2', modulo: 'PV', regionalId: 'r2', supervisorId: 'sup-pv2', posicoes: 4 },
];

const PREFIXOS_EMP = ['Restaurante', 'Padaria', 'Pizzaria', 'Lavanderia', 'Hotel', 'Indústria', 'Frigorífico', 'Panificadora', 'Churrascaria', 'Cozinha Industrial', 'Laticínios', 'Pousada', 'Lanchonete', 'Metalúrgica', 'Hospital', 'Academia'];
const NOMES_EMP = ['Sabor do Sul', 'Pão Dourado', 'Bela Vista', 'Monte Verde', 'Três Irmãos', 'Boa Mesa', 'Estrela Azul', 'Vale Real', 'Recanto', 'Nova Era', 'Santa Clara', 'Primavera', 'Horizonte', 'Ponte Alta', 'Bom Gosto', 'Serra Azul', 'Morada', 'Atlântico', 'Ipê Amarelo', 'Pinheiral', 'Vila Rica', 'São Jorge', 'Canto Verde', 'Lago Claro'];
const SUFIXOS = ['Ltda', 'ME', 'Eireli', 'S/A', 'Ltda'];
const CONDS = ['Condomínio Residencial', 'Condomínio Edifício', 'Residencial', 'Condomínio Village'];
const NOMES_COND = ['Jardim das Flores', 'Parque das Águas', 'Solar dos Pinheiros', 'Torres do Lago', 'Vista Mar', 'Bosque Imperial', 'Alto da Serra', 'Mirante Sul', 'Recanto Verde', 'Porto Seguro', 'Villa Toscana', 'Costa Azul'];
const PF_NOMES = ['Antônio', 'Maria', 'José', 'Ana', 'Carlos', 'Luiza', 'Paulo', 'Helena', 'Marcelo', 'Sônia', 'Rogério', 'Cláudia'];
const PF_SOBRENOMES = ['Bianchi', 'Moreira', 'Teixeira', 'Fagundes', 'Pires', 'Duarte', 'Brandão', 'Siqueira', 'Lemos', 'Vargas'];
const RUAS = ['Rua das Palmeiras', 'Avenida Brasil', 'Rua XV de Novembro', 'Rua Sete de Setembro', 'Avenida das Indústrias', 'Rua João Pessoa', 'Rua Marechal Deodoro', 'Avenida Beira Mar', 'Rua dos Pinheiros', 'Rua Tiradentes', 'Rua Santos Dumont', 'Avenida Getúlio Vargas'];

export function gerarDataset(): Dataset {
  const rnd = prng(20261203);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const comps = compsEntre(COMP_INICIAL, COMP_ATUAL);
  const dia = (comp: string, a = 1, b = 28) => `${comp}-${String(int(a, b)).padStart(2, '0')}`;

  const contas: SFConta[] = [];
  const captacoes: SFCaptacao[] = [];
  const oportunidades: SFOportunidade[] = [];
  const ocorrencias: SFOcorrencia[] = [];
  const os: TotvsOS[] = [];
  const faturamento: TotvsFaturamento[] = [];
  const metasPV: Dataset['metasPV'] = {};
  const ocorrenciasSup: Dataset['ocorrenciasSup'] = {};
  let nConta = 0, nCap = 0, nOS = 0, nOc = 0, nOp = 0;

  const novaConta = (baseId: string, seg?: Segmento, nomeFixo?: string): SFConta => {
    const segmento: Segmento = seg ?? (rnd() < 0.58 ? 'Empresa' : rnd() < 0.62 ? 'Condomínio' : 'Pessoa Física');
    const [cidades, cep] = CIDADES[baseId];
    const nome = nomeFixo ?? (segmento === 'Empresa' ? `${pick(PREFIXOS_EMP)} ${pick(NOMES_EMP)} ${pick(SUFIXOS)}`
      : segmento === 'Condomínio' ? `${pick(CONDS)} ${pick(NOMES_COND)}` : `${pick(PF_NOMES)} ${pick(PF_SOBRENOMES)}`);
    nConta++;
    const c: SFConta = {
      id: `ACC-${String(nConta).padStart(5, '0')}`, codTotvs: String(400000 + nConta * 7), nome,
      documento: segmento === 'Pessoa Física' ? `***.${int(100, 999)}.${int(100, 999)}-**` : `${int(10, 99)}.${int(100, 999)}.${int(100, 999)}/0001-${int(10, 99)}`,
      segmento, tipoRegistro: segmento === 'Condomínio' ? (rnd() < 0.35 ? 'Conta Sim' : 'Coletivo') : undefined,
      cidade: pick(cidades), baseId, endereco: `${pick(RUAS)}, ${int(10, 3999)}`, cep: `${cep}${int(10, 99)}-${int(100, 999)}`,
    };
    contas.push(c);
    return c;
  };
  const novaOS = (codCliente: string, recipiente: string | null, qt: number, conclusao: string | null, codRepres: string, motivo = 46, item?: string) => {
    nOS++;
    const o: TotvsOS = {
      nr: String(5200000 + nOS * 13), codCliente, motivo, situacao: conclusao ? (rnd() < 0.8 ? 'Atendida' : 'Executada') : 'Aberta',
      dtConclusao: conclusao, item: item ?? (recipiente ? `Tanque ${recipiente} – Entrega de Ativos` : 'Serviço'), recipiente, qt, codRepres, sync: true,
    };
    os.push(o);
    return o;
  };
  const novaCaptacao = (prof: Profissional, conta: SFConta, recipiente: string, qtd: number, consumo: number, comp: string, extra: Partial<SFCaptacao> = {}) => {
    nCap++;
    const criadoEm = extra.criadoEm ?? dia(comp, 1, 20);
    const c: SFCaptacao = {
      id: `CAP-${String(nCap).padStart(5, '0')}`, contaId: conta.id, vendedorSF: prof.codSF!, recipiente, qtd, consumo,
      contratoMeses: pick([36, 48, 60, 60, 60, 72]), nf: String(880000 + nCap), dataNf: criadoEm, assinado: true,
      dataAssinatura: criadoEm, novaCaptacao: true, criadoEm, sync: true, ...extra,
    };
    captacoes.push(c);
    return c;
  };
  const novaOcorrencia = (prof: Profissional, conta: SFConta, tipo: TipoOcorrencia, conclusao: string | null, extra: Partial<SFOcorrencia> = {}) => {
    nOc++;
    const o: SFOcorrencia = {
      id: `OC-${nOc}`, numero: String(3400000 + nOc * 3), contaId: conta.id, ownerSF: prof.codSF!, tipo,
      abertura: conclusao ? conclusao.slice(0, 8) + '01' : HOJE, conclusao, noPrazo: true, sync: true, ...extra,
    };
    ocorrencias.push(o);
    return o;
  };

  // Perfil de produção (kg/mês) por consultor comercial, com as situações da apresentação
  const consultoresCom = PROFISSIONAIS.filter(p => p.cargo === 'consultor' && p.modulo === 'COM');
  const alvo = (id: string, i: number) => {
    const n = comps.length;
    switch (id) {
      case 'eduardo': return i === n - 1 ? 4800 : 3400 + 300 * Math.sin(i);
      case 'rafael': return i === n - 1 ? 1900 : 2600 + 200 * Math.cos(i);
      case 'larissa': return i < n - 6 ? 2200 : 2300 + (i - (n - 6)) * 380;
      case 'mateus': return i < n - 3 ? 3500 : 3500 - (i - (n - 4)) * 650;
      case 'sergio': return i <= n - 3 ? 2400 : 0; // desligado em outubro: vendas até setembro
      default: return 2600 + rnd() * 1400;
    }
  };
  const RECIPS: [string, number][] = [['P45', 0.18], ['B190', 0.3], ['B500', 0.2], ['B1000', 0.17], ['B2000', 0.1], ['B4000', 0.05]];
  const sorteiaRecip = () => { let x = rnd(); for (const [r, w] of RECIPS) { if ((x -= w) < 0) return r; } return 'B190'; };
  const CAP: Record<string, number> = { P45: 45, B190: 190, B500: 500, B1000: 1000, B2000: 2000, B4000: 4000 };
  const capsPorProf: Record<string, SFCaptacao[]> = {};
  const pendentes: SFCaptacao[] = [];

  comps.forEach((comp, i) => {
    for (const prof of consultoresCom) {
      let falta = alvo(prof.id, i);
      let guard = 0;
      while (falta > 150 && guard++ < 14) {
        const recip = sorteiaRecip();
        const qtd = recip === 'P45' ? int(4, 12) : recip === 'B190' ? int(1, 4) : recip === 'B4000' ? 1 : int(1, 2);
        const kg = CAP[recip] * qtd;
        if (kg > falta * 1.6 && guard < 12) continue;
        const conta = novaConta(prof.baseId!);
        const giro = recip === 'B4000' && rnd() < 0.4 ? 0.3 + rnd() * 0.3 : 0.75 + rnd() * 0.9;
        const assinado = rnd() > 0.12;
        const cap = novaCaptacao(prof, conta, recip, qtd, Math.round(kg * giro), comp, { assinado, dataAssinatura: assinado ? undefined : null });
        if (assinado) cap.dataAssinatura = cap.criadoEm; else pendentes.push(cap);
        const concl = rnd() < 0.92 ? dia(comp, Number(cap.criadoEm.slice(8)), 28) : null;
        const cOS = concl ?? (i < comps.length - 1 ? dia(comps[i + 1], 1, 10) : null);
        novaOS(conta.codTotvs!, recip, qtd, cOS, prof.codTotvs!);
        if (rnd() < 0.3) novaOS(conta.codTotvs!, null, 1, cOS, prof.codTotvs!, pick([1, 2, 3, 29, 45]), 'Central de GLP – Instalação');
        // Outra linha: mesmo endereço, modelo diferente
        if (rnd() < 0.09 && recip !== 'P45') {
          const r2 = recip === 'B190' ? 'B500' : 'B190';
          const q2 = int(1, 2);
          novaCaptacao(prof, conta, r2, q2, Math.round(CAP[r2] * q2 * (0.8 + rnd() * 0.6)), comp, { criadoEm: cap.criadoEm, novaCaptacao: false });
          novaOS(conta.codTotvs!, r2, q2, cOS, prof.codTotvs!);
          falta -= CAP[r2] * q2;
        }
        falta -= giro < 0.7 && kg > 1000 ? kg / 2 : kg;
        (capsPorProf[prof.id] ??= []).push(cap);
      }
      // Transferidos ao Pós-Vendas
      const anteriores = capsPorProf[prof.id] ?? [];
      if (alvo(prof.id, i) > 0) for (let k = 0; k < int(1, 4); k++) {
        const ref = anteriores.length ? pick(anteriores) : null;
        const conta = ref ? contas.find(c => c.id === ref.contaId)! : novaConta(prof.baseId!);
        novaOcorrencia(prof, conta, 'transferencia', dia(comp), { recipiente: ref?.recipiente ?? 'B190', qtd: ref?.qtd ?? 1 });
      }
      // Peças e serviços
      if (alvo(prof.id, i) > 0 && rnd() < 0.7) for (let k = 0; k < int(1, 2); k++) {
        const refP = anteriores.length ? pick(anteriores) : null;
        const conta = refP ? contas.find(c => c.id === refP.contaId)! : novaConta(prof.baseId!);
        const fech = dia(comp);
        const o = novaOS(conta.codTotvs!, null, 1, fech, prof.codTotvs!, 12, pick(['Serviço – Rede de gás', 'Serviço – Central e rede', 'Peças – Regulador e medidor', 'Serviço – Laudo e ART', 'Serviço – Estanqueidade']));
        nOp++;
        const sem = rnd() < 0.6;
        oportunidades.push({
          id: `OPP-${nOp}`, contaId: conta.id, ownerSF: prof.codSF!, tipo: 'pecas', descricao: o.item, valor: int(8, 90) * 100 + int(0, 99),
          desconto: sem ? 0 : pick([0.05, 0.1]), parcelas: sem ? int(1, 5) : int(1, 10), proposta: `PROP-${26000 + nOp}`, fechamento: fech, osRef: o.nr, sync: true,
        });
      }
    }
    // Segunda parcela: metade das pendências assina no mês seguinte
    for (const c of pendentes.filter(x => !x.assinado && x.criadoEm.slice(0, 7) < comp)) {
      if (rnd() < 0.5) { c.assinado = true; c.dataAssinatura = dia(comp); }
    }
    // % de ocorrências no prazo por equipe comercial
    for (const e of EQUIPES.filter(x => x.modulo === 'COM')) {
      (ocorrenciasSup[e.id] ??= {})[comp] = Math.round((0.89 + rnd() * 0.1) * 1000) / 1000;
    }
  });
  ocorrenciasSup['com-can'][COMP_ATUAL] = 0.912;
  ocorrenciasSup['com-bar'][COMP_ATUAL] = 0.968;

  // ---------- Pós-Vendas ----------
  const pv = PROFISSIONAIS.filter(p => p.cargo === 'consultor' && p.modulo === 'PV');
  comps.forEach((comp, i) => {
    for (const prof of pv) {
      const kg = 150000 + rnd() * 90000;
      const preco = 6.45 + rnd() * 0.45;
      const custo = 4.31;
      const fatorMeta = prof.id === 'murilo' && i === comps.length - 1 ? 1.22 : 0.82 + rnd() * 0.32;
      const lucro = kg * (preco - custo);
      faturamento.push({ codRepres: prof.codTotvs!, mes: comp, kg: Math.round(kg), valor: Math.round(kg * preco * 100) / 100, custo: Math.round(kg * custo * 100) / 100 });
      (metasPV[prof.id] ??= {})[comp] = Math.round((lucro / fatorMeta) * 100) / 100;
      const nAt = int(14, 22);
      const taxa = prof.id === 'otavio' && i === comps.length - 1 ? 0.86 : 0.91 + rnd() * 0.08;
      for (let k = 0; k < nAt; k++) {
        const conta = contas.length ? pick(contas.filter(c => c.baseId === prof.baseId)) : novaConta(prof.baseId!);
        novaOcorrencia(prof, conta, 'atendimento', dia(comp), { noPrazo: rnd() < taxa });
      }
      for (let k = 0; k < int(0, 3); k++) {
        const tipo = pick(['consumo_extra', 'reativacao', 'indicacao', 'fid_contasim', 'fid_pitstop', 'fid_granel', 'comodato'] as TipoOcorrencia[]);
        const conta = pick(contas.filter(c => c.baseId === prof.baseId));
        const precoKg = Math.round((7.8 + rnd() * 1.2) * 10000) / 10000;
        novaOcorrencia(prof, conta, tipo, dia(comp), {
          baseKg: tipo === 'consumo_extra' ? int(5, 30) * 100 : tipo === 'reativacao' ? int(3, 20) * 100 : tipo === 'indicacao' ? pick([190, 500, 1000, 2000]) : int(5, 50) * 100,
          precoKg, valor: tipo === 'comodato' ? int(15, 80) * 100 : undefined,
        });
      }
      if (rnd() < 0.35) {
        const conta = pick(contas.filter(c => c.baseId === prof.baseId));
        const fech = dia(comp);
        const o = novaOS(conta.codTotvs!, null, 1, fech, prof.codTotvs!, 12, 'Peças – Regulador e medidor');
        nOp++;
        const sem = rnd() < 0.5;
        oportunidades.push({ id: `OPP-${nOp}`, contaId: conta.id, ownerSF: prof.codSF!, tipo: 'pecas', descricao: o.item, valor: int(5, 40) * 100 + int(0, 99), desconto: sem ? 0 : 0.05, parcelas: sem ? 1 : 3, proposta: `PROP-${26000 + nOp}`, fechamento: fech, osRef: o.nr, sync: true });
      }
    }
  });

  // ---------- Situações plantadas em novembro ----------
  const P = (id: string) => PROFISSIONAIS.find(p => p.id === id)!;
  const nov = COMP_ATUAL;
  // Giro baixo industrial (Barueri)
  const ind = novaConta('bar', 'Empresa', 'Frigorífico Vale Real S/A');
  novaCaptacao(P('bruno'), ind, 'B4000', 1, 1600, nov, { criadoEm: '2026-11-06', contratoMeses: 60 });
  novaOS(ind.codTotvs!, 'B4000', 1, '2026-11-12', P('bruno').codTotvs!);
  // Duplicidade: cliente pago em setembro reaparece em novembro
  const dupSet = captacoes.find(c => c.vendedorSF === P('gustavo').codSF && c.criadoEm.startsWith('2026-09') && c.novaCaptacao && c.assinado && c.nf)!;
  const contaDup = contas.find(c => c.id === dupSet.contaId)!;
  novaCaptacao(P('gustavo'), contaDup, dupSet.recipiente, dupSet.qtd, dupSet.consumo, nov, { criadoEm: '2026-11-09', contratoMeses: dupSet.contratoMeses });
  novaOS(contaDup.codTotvs!, dupSet.recipiente, dupSet.qtd, '2026-11-14', P('gustavo').codTotvs!);
  // Registro duplicado na mesma carga
  const cd = novaConta('pob', 'Condomínio', 'Condomínio Residencial Mirante Sul');
  const capA = novaCaptacao(P('priscila'), cd, 'B1000', 1, 900, nov, { criadoEm: '2026-11-10', contratoMeses: 60 });
  novaCaptacao(P('priscila'), cd, 'B1000', 1, 900, nov, { criadoEm: '2026-11-10', contratoMeses: 60, nf: capA.nf });
  novaOS(cd.codTotvs!, 'B1000', 1, '2026-11-18', P('priscila').codTotvs!);
  // Divergência de quantidade Salesforce × TOTVS
  const dv = novaConta('can', 'Empresa', 'Hotel Estrela Azul Ltda');
  novaCaptacao(P('vanessa'), dv, 'B500', 2, 800, nov, { criadoEm: '2026-11-04' });
  novaOS(dv.codTotvs!, 'B500', 1, '2026-11-11', P('vanessa').codTotvs!);
  // Vendedor do Salesforce diferente do representante da OS
  const dv2 = novaConta('pob', 'Empresa', 'Padaria Pão Dourado ME');
  novaCaptacao(P('eduardo'), dv2, 'B190', 3, 520, nov, { criadoEm: '2026-11-05' });
  novaOS(dv2.codTotvs!, 'B190', 3, '2026-11-13', P('mateus').codTotvs!);
  // Sem nota fiscal
  const snf = novaConta('ara', 'Pessoa Física', 'Helena Siqueira');
  novaCaptacao(P('renata'), snf, 'P45', 6, 160, nov, { criadoEm: '2026-11-07', nf: null, dataNf: null });
  novaOS(snf.codTotvs!, 'P45', 6, '2026-11-16', P('renata').codTotvs!);
  // Vendedor sem matrícula (código do Salesforce não cadastrado)
  const sm = novaConta('can', 'Empresa', 'Lavanderia Canto Verde Ltda');
  nCap++;
  captacoes.push({ id: `CAP-${String(nCap).padStart(5, '0')}`, contaId: sm.id, vendedorSF: 'SF-9917', recipiente: 'B500', qtd: 1, consumo: 520, contratoMeses: 48, nf: '889917', dataNf: '2026-11-08', assinado: true, dataAssinatura: '2026-11-08', novaCaptacao: true, criadoEm: '2026-11-08', sync: true });
  novaOS(sm.codTotvs!, 'B500', 1, '2026-11-19', '79917');
  // Transferido com B60000 (bug 5 da planilha)
  const g = novaConta('pob', 'Empresa', 'Indústria Atlântico S/A');
  novaOcorrencia(P('priscila'), g, 'transferencia', '2026-11-17', { recipiente: 'B60000', qtd: 1 });
  // Transferido sem equipamento identificado
  const se = novaConta('bar', 'Empresa', 'Pizzaria Bom Gosto Ltda');
  novaOcorrencia(P('felipe'), se, 'transferencia', '2026-11-20', { recipiente: null, qtd: 1 });
  // Peça com OS ainda aberta
  const pa = novaConta('ara', 'Condomínio', 'Condomínio Edifício Torres do Lago');
  const osAb = novaOS(pa.codTotvs!, null, 1, null, P('gustavo').codTotvs!, 12, 'Serviço – Central e rede');
  nOp++;
  oportunidades.push({ id: `OPP-${nOp}`, contaId: pa.id, ownerSF: P('gustavo').codSF!, tipo: 'pecas', descricao: osAb.item, valor: 6400, desconto: 0, parcelas: 2, proposta: `PROP-${26000 + nOp}`, fechamento: '2026-11-21', osRef: osAb.nr, sync: true });
  // Novo negócio repetido no Pós-Vendas
  const nnPrev = ocorrencias.find(o => o.ownerSF === P('tatiane').codSF && o.tipo === 'consumo_extra' && o.conclusao && o.conclusao < '2026-11')
    ?? novaOcorrencia(P('tatiane'), pick(contas.filter(c => c.baseId === 'ara')), 'consumo_extra', '2026-08-12', { baseKg: 1200, precoKg: 8.4 });
  novaOcorrencia(P('tatiane'), contas.find(c => c.id === nnPrev.contaId)!, 'consumo_extra', '2026-11-22', { baseKg: nnPrev.baseKg, precoKg: nnPrev.precoKg });
  // Consumo extra de referência (planilha de novembro): B4000 no lugar de 7× B190
  const ce = novaConta('ara', 'Empresa', 'Churrascaria Ponte Alta Ltda');
  novaOcorrencia(P('henrique'), ce, 'consumo_extra', '2026-11-24', { baseKg: 2670, precoKg: 8.5451 });

  // Registros novos ainda não sincronizados (aparecem ao clicar em Sincronizar)
  const naoSinc = novaConta('bar', 'Empresa', 'Restaurante Serra Azul Ltda');
  novaCaptacao(P('larissa'), naoSinc, 'B2000', 1, 1700, nov, { criadoEm: '2026-11-28', contratoMeses: 60, sync: false });
  const o1 = novaOS(naoSinc.codTotvs!, 'B2000', 1, '2026-11-29', P('larissa').codTotvs!); o1.sync = false;
  const naoSinc2 = novaConta('can', 'Condomínio', 'Residencial Costa Azul');
  novaCaptacao(P('rafael'), naoSinc2, 'B1000', 1, 950, nov, { criadoEm: '2026-11-27', contratoMeses: 72, sync: false });
  const o2 = novaOS(naoSinc2.codTotvs!, 'B1000', 1, '2026-11-29', P('rafael').codTotvs!); o2.sync = false;
  const t3 = novaOcorrencia(P('eduardo'), naoSinc2, 'transferencia', '2026-11-29', { recipiente: 'B1000', qtd: 1 }); t3.sync = false;

  const representantes: TotvsRepresentante[] = PROFISSIONAIS.filter(p => p.codTotvs).map(p => ({
    cod: p.codTotvs!, nome: p.nome.toUpperCase(), ativo: !p.desligado, departamento: p.modulo === 'PV' ? 'Pós-Vendas' : 'Comercial',
    supervisorCod: p.equipeId ? PROFISSIONAIS.find(s => s.id === EQUIPES.find(e => e.id === p.equipeId)!.supervisorId)?.codTotvs ?? null : null,
  }));

  // Gerador separado (semente própria) para não alterar os dados acima, que são a base dos testes.
  const r2nd = prng(20261204);
  const rint = (a: number, b: number) => a + Math.floor(r2nd() * (b - a + 1));
  // Consumo mensal nas reativações (define 12% ou 20% · aditivo cláusula 2.2)
  for (const oc of ocorrencias) if (oc.tipo === 'reativacao') oc.consumoKgMes = r2nd() < 0.3 ? rint(50, 120) * 100 : rint(5, 45) * 100;
  // Acordos comerciais ESOS0306 (peças/serviços de condomínio)
  const acordos: TotvsAcordo[] = [];
  let nAc = 0;
  const consAcordo = PROFISSIONAIS.filter(x => x.cargo === 'consultor' && x.modulo === 'COM' && x.codTotvs);
  for (const comp of comps) {
    const [a, m] = comp.split('-').map(Number); const ult = new Date(Date.UTC(a, m, 0)).getUTCDate();
    for (const prof of consAcordo) {
      if (prof.desligado) continue;
      const condos = contas.filter(c => c.baseId === prof.baseId && c.segmento === 'Condomínio' && c.codTotvs);
      if (!condos.length) continue;
      for (let k = 0, n = rint(0, 2); k < n; k++) {
        const cli = condos[Math.floor(r2nd() * condos.length)];
        const fechado = comp < COMP_ATUAL || r2nd() < 0.8;
        acordos.push({
          nr: `AC${String(70000 + ++nAc)}`, codCliente: cli.codTotvs!, situacao: fechado ? 'Atendida' : 'Aberta',
          dtConclusao: fechado ? `${comp}-${String(rint(1, comp === COMP_ATUAL ? 29 : ult)).padStart(2, '0')}` : null,
          valor: rint(30, 300) * 10, codRepres: prof.codTotvs!, sync: true,
        });
      }
    }
    // Um acordo por mês de representante sem equipe (aparece em "não considerados")
    const cli = contas.find(c => c.segmento === 'Condomínio' && c.codTotvs);
    if (cli) acordos.push({ nr: `AC${String(70000 + ++nAc)}`, codCliente: cli.codTotvs!, situacao: 'Atendida', dtConclusao: `${comp}-15`, valor: rint(30, 120) * 10, codRepres: '9999', sync: true });
  }

  return {
    regionais: REGIONAIS, bases: BASES, equipes: EQUIPES, profissionais: [...PROFISSIONAIS, ...PESSOAS_REV_LIC],
    contas, captacoes, oportunidades, ocorrencias, os, representantes, faturamento, metasPV, ocorrenciasSup, acordos,
    ...dadosRevendaLicDemo(),
  };
}

/** Revenda (Canoas, out/2026) e Licitações no mesmo formato das tabelas de entrada. Tudo fictício. */
function dadosRevendaLicDemo(): Partial<Dataset> {
  const d = dadosRevendaDemo(); const comp = d.competencia; const est = 'can';
  return {
    vendasRevenda: gerarVendasRevenda().map(l => ({ ...l, codEstabel: est })),
    revendaEquipe: d.equipe.map(e => ({ ...e, nome: ({ '7100': 'Rogério Batista', '7001': 'Luciana Prates', '91001': 'Henrique Dalla' } as Record<string, string>)[e.codRep] ?? e.nome, codEstabel: est, ativo: true, chave: `${est}|${e.codRep}` })),
    revendaMetas: [{ chave: `${comp}|${est}`, competencia: comp, codEstabel: est, ...d.metas!, metaIndKg: d.metas!.metaIndKg ?? null, margemRealP13: d.metas!.margemRealP13 ?? null, margemRealInd: d.metas!.margemRealInd ?? null }],
    revendaMetasConsultor: Object.entries(d.metasConsultor ?? {}).map(([codRep, m]) => ({ chave: `${comp}|${codRep}`, competencia: comp, codRep, P13: m.P13 ?? 0, P20: m.P20 ?? 0, P45: m.P45 ?? 0, P90: (m as { P90?: number }).P90 ?? 0 })),
    revendaLancamentos: d.lancamentos.map((x, i) => ({ chave: `${comp}|${x.codRep}|${x.tipo}|${i}`, competencia: comp, codRep: x.codRep, tipo: x.tipo, seq: i, quantidade: x.quantidade, valor: x.valor, classe: x.classe ?? null })),
    dsrLocalidade: { 'Canoas-RS': { '2026-11': 0.3043 } },
    licitacaoEquipe: [
      { matricula: '9301', nome: 'Patrícia Moura', papel: 'analista' }, { matricula: '9302', nome: 'Bruno Seixas', papel: 'assistente' }, { matricula: '9303', nome: 'Simone Arantes', papel: 'supervisora' },
    ],
  };
}
