// integracao/gerar-exemplo.ts
import fs from "node:fs";

// src/engine/calendario.ts
function proximaComp(comp) {
  const [a, m] = comp.split("-").map(Number);
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
}
function compsEntre(ini, fim) {
  const r = [];
  let c = ini;
  while (c <= fim) {
    r.push(c);
    c = proximaComp(c);
  }
  return r;
}

// src/sim/seed.ts
var COMP_INICIAL = "2025-12";
var COMP_ATUAL = "2026-11";
var HOJE = "2026-11-30";
function prng(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var REGIONAIS = [
  { id: "r1", nome: "Regional 1 \xB7 SP/PR" },
  { id: "r2", nome: "Regional 2 \xB7 SC/RS" }
];
var BASES = [
  { id: "bar", nome: "Barueri", uf: "SP", regionalId: "r1" },
  { id: "ara", nome: "Arauc\xE1ria", uf: "PR", regionalId: "r1" },
  { id: "pob", nome: "Porto Belo", uf: "SC", regionalId: "r2" },
  { id: "can", nome: "Canoas", uf: "RS", regionalId: "r2" }
];
var CIDADES = {
  bar: [["Barueri", "Osasco", "Santana de Parna\xEDba", "Carapicu\xEDba"], "064"],
  ara: [["Arauc\xE1ria", "Curitiba", "Campo Largo", "S\xE3o Jos\xE9 dos Pinhais"], "837"],
  pob: [["Porto Belo", "Itapema", "Balne\xE1rio Cambori\xFA", "Bombinhas"], "883"],
  can: [["Canoas", "Porto Alegre", "Esteio", "Sapucaia do Sul"], "924"]
};
var pessoa = (x) => ({ ativo: true, ...x });
var mail = (nome) => nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(" ").filter((_, i, a) => i === 0 || i === a.length - 1).join(".") + "@demo.test";
var PROFISSIONAIS = [
  pessoa({ id: "pres", nome: "Ricardo Almeida Prado", matricula: "0001", cargo: "presidente", email: "presidente@demo.test", titulo: "Presidente" }),
  pessoa({ id: "dir", nome: "Gilberto Nunes Ferreira", matricula: "0002", cargo: "presidente", email: "diretor@demo.test", titulo: "Diretor de Tecnologia" }),
  pessoa({ id: "ggc", nome: "Fernanda Costa Lima", matricula: "0010", cargo: "gg", modulo: "COM", email: "gg.comercial@demo.test", titulo: "Gerente Geral Comercial" }),
  pessoa({ id: "ggp", nome: "Marcos Vin\xEDcius Teles", matricula: "0011", cargo: "gg", modulo: "PV", email: "gg.posvendas@demo.test", titulo: "Gerente Geral de P\xF3s-Vendas" }),
  pessoa({ id: "reg1", nome: "Paulo Henrique Duarte", matricula: "0101", cargo: "regional", regionalId: "r1", email: "regional1@demo.test", titulo: "Gerente Regional 1 (Barueri e Arauc\xE1ria)" }),
  pessoa({ id: "reg2", nome: "Juliana Ferraz", matricula: "0102", cargo: "regional", regionalId: "r2", email: "regional2@demo.test", titulo: "Gerente Regional 2 (Porto Belo e Canoas)" }),
  pessoa({ id: "sup-bar", nome: "Andr\xE9 Nogueira", matricula: "1101", cargo: "supervisor", modulo: "COM", baseId: "bar", regionalId: "r1", equipeId: "com-bar", email: "sup.barueri@demo.test", titulo: "Supervisor Comercial \xB7 Barueri", codSF: "SF-1101", codTotvs: "71101" }),
  pessoa({ id: "sup-ara", nome: "Camila Rocha", matricula: "1102", cargo: "supervisor", modulo: "COM", baseId: "ara", regionalId: "r1", equipeId: "com-ara", email: "sup.araucaria@demo.test", titulo: "Supervisora Comercial \xB7 Arauc\xE1ria", codSF: "SF-1102", codTotvs: "71102" }),
  pessoa({ id: "sup-pob", nome: "Thiago Martins", matricula: "1103", cargo: "supervisor", modulo: "COM", baseId: "pob", regionalId: "r2", equipeId: "com-pob", email: "sup.portobelo@demo.test", titulo: "Supervisor Comercial \xB7 Porto Belo", codSF: "SF-1103", codTotvs: "71103" }),
  pessoa({ id: "sup-can", nome: "Luciana Becker", matricula: "1104", cargo: "supervisor", modulo: "COM", baseId: "can", regionalId: "r2", equipeId: "com-can", email: "sup.canoas@demo.test", titulo: "Supervisora Comercial \xB7 Canoas", codSF: "SF-1104", codTotvs: "71104" }),
  pessoa({ id: "sup-pv1", nome: "Roberto S\xE1", matricula: "1201", cargo: "supervisor", modulo: "PV", regionalId: "r1", equipeId: "pv-r1", email: "sup.pv1@demo.test", titulo: "Supervisor de P\xF3s-Vendas \xB7 Regional 1", codSF: "SF-1201", codTotvs: "71201" }),
  pessoa({ id: "sup-pv2", nome: "Aline Schmitt", matricula: "1202", cargo: "supervisor", modulo: "PV", regionalId: "r2", equipeId: "pv-r2", email: "sup.pv2@demo.test", titulo: "Supervisora de P\xF3s-Vendas \xB7 Regional 2", codSF: "SF-1202", codTotvs: "71202" }),
  ...[
    ["bruno", "Bruno Carvalho", "bar", "2311"],
    ["larissa", "Larissa Mendes", "bar", "2312"],
    ["felipe", "Felipe Ara\xFAjo", "bar", "2313"],
    ["gustavo", "Gustavo Pereira", "ara", "2321"],
    ["renata", "Renata Kowalski", "ara", "2322"],
    ["eduardo", "Eduardo Silveira", "pob", "2331"],
    ["priscila", "Priscila Hoffmann", "pob", "2332"],
    ["mateus", "Mateus Koch", "pob", "2333"],
    ["vanessa", "Vanessa Lopes", "can", "2341"],
    ["rafael", "Rafael Moreira", "can", "2342"]
  ].map(([id, nome, b, mat2]) => pessoa({
    id,
    nome,
    matricula: mat2,
    cargo: "consultor",
    modulo: "COM",
    baseId: b,
    regionalId: BASES.find((x) => x.id === b).regionalId,
    equipeId: `com-${b}`,
    email: mail(nome),
    titulo: `Consultor(a) Comercial \xB7 ${BASES.find((x) => x.id === b).nome}`,
    codSF: `SF-${mat2}`,
    codTotvs: `7${mat2}`
  })),
  pessoa({ id: "sergio", nome: "S\xE9rgio Lima", matricula: "2343", cargo: "consultor", modulo: "COM", baseId: "can", regionalId: "r2", equipeId: "com-can", email: "sergio.lima@demo.test", titulo: "Consultor Comercial \xB7 Canoas (desligado em out/26)", codSF: "SF-2343", codTotvs: "72343", desligado: true, ativo: false }),
  ...[
    ["daniela", "Daniela Ribeiro", "bar", "3311"],
    ["leonardo", "Leonardo Faria", "bar", "3312"],
    ["tatiane", "Tatiane Wolff", "ara", "3321"],
    ["henrique", "Henrique Bastos", "ara", "3322"],
    ["carolina", "Carolina Zanella", "pob", "3331"],
    ["murilo", "Murilo Fontana", "pob", "3332"],
    ["isabela", "Isabela Krause", "can", "3341"],
    ["otavio", "Ot\xE1vio Schneider", "can", "3342"]
  ].map(([id, nome, b, mat2]) => {
    const reg = BASES.find((x) => x.id === b).regionalId;
    return pessoa({
      id,
      nome,
      matricula: mat2,
      cargo: "consultor",
      modulo: "PV",
      baseId: b,
      regionalId: reg,
      equipeId: `pv-${reg}`,
      email: mail(nome),
      titulo: `Consultor(a) de P\xF3s-Vendas \xB7 ${BASES.find((x) => x.id === b).nome}`,
      codSF: `SF-${mat2}`,
      codTotvs: `7${mat2}`
    });
  }),
  pessoa({ id: "admin", nome: "Administrador TI", matricula: "9000", cargo: "admin", email: "admin@demo.test", titulo: "Administrador da plataforma (TI)" })
];
var EQUIPES = [
  { id: "com-bar", nome: "Comercial Barueri", modulo: "COM", baseId: "bar", regionalId: "r1", supervisorId: "sup-bar", posicoes: 3 },
  { id: "com-ara", nome: "Comercial Arauc\xE1ria", modulo: "COM", baseId: "ara", regionalId: "r1", supervisorId: "sup-ara", posicoes: 3 },
  { id: "com-pob", nome: "Comercial Porto Belo", modulo: "COM", baseId: "pob", regionalId: "r2", supervisorId: "sup-pob", posicoes: 3 },
  { id: "com-can", nome: "Comercial Canoas", modulo: "COM", baseId: "can", regionalId: "r2", supervisorId: "sup-can", posicoes: 3 },
  { id: "pv-r1", nome: "P\xF3s-Vendas Regional 1", modulo: "PV", regionalId: "r1", supervisorId: "sup-pv1", posicoes: 4 },
  { id: "pv-r2", nome: "P\xF3s-Vendas Regional 2", modulo: "PV", regionalId: "r2", supervisorId: "sup-pv2", posicoes: 4 }
];
var PREFIXOS_EMP = ["Restaurante", "Padaria", "Pizzaria", "Lavanderia", "Hotel", "Ind\xFAstria", "Frigor\xEDfico", "Panificadora", "Churrascaria", "Cozinha Industrial", "Latic\xEDnios", "Pousada", "Lanchonete", "Metal\xFArgica", "Hospital", "Academia"];
var NOMES_EMP = ["Sabor do Sul", "P\xE3o Dourado", "Bela Vista", "Monte Verde", "Tr\xEAs Irm\xE3os", "Boa Mesa", "Estrela Azul", "Vale Real", "Recanto", "Nova Era", "Santa Clara", "Primavera", "Horizonte", "Ponte Alta", "Bom Gosto", "Serra Azul", "Morada", "Atl\xE2ntico", "Ip\xEA Amarelo", "Pinheiral", "Vila Rica", "S\xE3o Jorge", "Canto Verde", "Lago Claro"];
var SUFIXOS = ["Ltda", "ME", "Eireli", "S/A", "Ltda"];
var CONDS = ["Condom\xEDnio Residencial", "Condom\xEDnio Edif\xEDcio", "Residencial", "Condom\xEDnio Village"];
var NOMES_COND = ["Jardim das Flores", "Parque das \xC1guas", "Solar dos Pinheiros", "Torres do Lago", "Vista Mar", "Bosque Imperial", "Alto da Serra", "Mirante Sul", "Recanto Verde", "Porto Seguro", "Villa Toscana", "Costa Azul"];
var PF_NOMES = ["Ant\xF4nio", "Maria", "Jos\xE9", "Ana", "Carlos", "Luiza", "Paulo", "Helena", "Marcelo", "S\xF4nia", "Rog\xE9rio", "Cl\xE1udia"];
var PF_SOBRENOMES = ["Bianchi", "Moreira", "Teixeira", "Fagundes", "Pires", "Duarte", "Brand\xE3o", "Siqueira", "Lemos", "Vargas"];
var RUAS = ["Rua das Palmeiras", "Avenida Brasil", "Rua XV de Novembro", "Rua Sete de Setembro", "Avenida das Ind\xFAstrias", "Rua Jo\xE3o Pessoa", "Rua Marechal Deodoro", "Avenida Beira Mar", "Rua dos Pinheiros", "Rua Tiradentes", "Rua Santos Dumont", "Avenida Get\xFAlio Vargas"];
function gerarDataset() {
  const rnd = prng(20261203);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const comps = compsEntre(COMP_INICIAL, COMP_ATUAL);
  const dia = (comp, a = 1, b = 28) => `${comp}-${String(int(a, b)).padStart(2, "0")}`;
  const contas = [];
  const captacoes = [];
  const oportunidades = [];
  const ocorrencias = [];
  const os = [];
  const faturamento = [];
  const metasPV = {};
  const ocorrenciasSup = {};
  let nConta = 0, nCap = 0, nOS = 0, nOc = 0, nOp = 0;
  const novaConta = (baseId, seg, nomeFixo) => {
    const segmento = seg ?? (rnd() < 0.58 ? "Empresa" : rnd() < 0.62 ? "Condom\xEDnio" : "Pessoa F\xEDsica");
    const [cidades, cep] = CIDADES[baseId];
    const nome = nomeFixo ?? (segmento === "Empresa" ? `${pick(PREFIXOS_EMP)} ${pick(NOMES_EMP)} ${pick(SUFIXOS)}` : segmento === "Condom\xEDnio" ? `${pick(CONDS)} ${pick(NOMES_COND)}` : `${pick(PF_NOMES)} ${pick(PF_SOBRENOMES)}`);
    nConta++;
    const c = {
      id: `ACC-${String(nConta).padStart(5, "0")}`,
      codTotvs: String(4e5 + nConta * 7),
      nome,
      documento: segmento === "Pessoa F\xEDsica" ? `***.${int(100, 999)}.${int(100, 999)}-**` : `${int(10, 99)}.${int(100, 999)}.${int(100, 999)}/0001-${int(10, 99)}`,
      segmento,
      tipoRegistro: segmento === "Condom\xEDnio" ? rnd() < 0.35 ? "Conta Sim" : "Coletivo" : void 0,
      cidade: pick(cidades),
      baseId,
      endereco: `${pick(RUAS)}, ${int(10, 3999)}`,
      cep: `${cep}${int(10, 99)}-${int(100, 999)}`
    };
    contas.push(c);
    return c;
  };
  const novaOS = (codCliente, recipiente, qt, conclusao, codRepres, motivo = 46, item) => {
    nOS++;
    const o = {
      nr: String(52e5 + nOS * 13),
      codCliente,
      motivo,
      situacao: conclusao ? rnd() < 0.8 ? "Atendida" : "Executada" : "Aberta",
      dtConclusao: conclusao,
      item: item ?? (recipiente ? `Tanque ${recipiente} \u2013 Entrega de Ativos` : "Servi\xE7o"),
      recipiente,
      qt,
      codRepres,
      sync: true
    };
    os.push(o);
    return o;
  };
  const novaCaptacao = (prof, conta, recipiente, qtd, consumo, comp, extra = {}) => {
    nCap++;
    const criadoEm = extra.criadoEm ?? dia(comp, 1, 20);
    const c = {
      id: `CAP-${String(nCap).padStart(5, "0")}`,
      contaId: conta.id,
      vendedorSF: prof.codSF,
      recipiente,
      qtd,
      consumo,
      contratoMeses: pick([36, 48, 60, 60, 60, 72]),
      nf: String(88e4 + nCap),
      dataNf: criadoEm,
      assinado: true,
      dataAssinatura: criadoEm,
      novaCaptacao: true,
      criadoEm,
      sync: true,
      ...extra
    };
    captacoes.push(c);
    return c;
  };
  const novaOcorrencia = (prof, conta, tipo, conclusao, extra = {}) => {
    nOc++;
    const o = {
      id: `OC-${nOc}`,
      numero: String(34e5 + nOc * 3),
      contaId: conta.id,
      ownerSF: prof.codSF,
      tipo,
      abertura: conclusao ? conclusao.slice(0, 8) + "01" : HOJE,
      conclusao,
      noPrazo: true,
      sync: true,
      ...extra
    };
    ocorrencias.push(o);
    return o;
  };
  const consultoresCom = PROFISSIONAIS.filter((p) => p.cargo === "consultor" && p.modulo === "COM");
  const alvo = (id, i) => {
    const n = comps.length;
    switch (id) {
      case "eduardo":
        return i === n - 1 ? 4800 : 3400 + 300 * Math.sin(i);
      case "rafael":
        return i === n - 1 ? 1900 : 2600 + 200 * Math.cos(i);
      case "larissa":
        return i < n - 6 ? 2200 : 2300 + (i - (n - 6)) * 380;
      case "mateus":
        return i < n - 3 ? 3500 : 3500 - (i - (n - 4)) * 650;
      case "sergio":
        return i <= n - 3 ? 2400 : 0;
      default:
        return 2600 + rnd() * 1400;
    }
  };
  const RECIPS = [["P45", 0.18], ["B190", 0.3], ["B500", 0.2], ["B1000", 0.17], ["B2000", 0.1], ["B4000", 0.05]];
  const sorteiaRecip = () => {
    let x = rnd();
    for (const [r, w] of RECIPS) {
      if ((x -= w) < 0) return r;
    }
    return "B190";
  };
  const CAP = { P45: 45, B190: 190, B500: 500, B1000: 1e3, B2000: 2e3, B4000: 4e3 };
  const capsPorProf = {};
  const pendentes = [];
  comps.forEach((comp, i) => {
    for (const prof of consultoresCom) {
      let falta = alvo(prof.id, i);
      let guard = 0;
      while (falta > 150 && guard++ < 14) {
        const recip = sorteiaRecip();
        const qtd = recip === "P45" ? int(4, 12) : recip === "B190" ? int(1, 4) : recip === "B4000" ? 1 : int(1, 2);
        const kg = CAP[recip] * qtd;
        if (kg > falta * 1.6 && guard < 12) continue;
        const conta = novaConta(prof.baseId);
        const giro = recip === "B4000" && rnd() < 0.4 ? 0.3 + rnd() * 0.3 : 0.75 + rnd() * 0.9;
        const assinado = rnd() > 0.12;
        const cap = novaCaptacao(prof, conta, recip, qtd, Math.round(kg * giro), comp, { assinado, dataAssinatura: assinado ? void 0 : null });
        if (assinado) cap.dataAssinatura = cap.criadoEm;
        else pendentes.push(cap);
        const concl = rnd() < 0.92 ? dia(comp, Number(cap.criadoEm.slice(8)), 28) : null;
        const cOS = concl ?? (i < comps.length - 1 ? dia(comps[i + 1], 1, 10) : null);
        novaOS(conta.codTotvs, recip, qtd, cOS, prof.codTotvs);
        if (rnd() < 0.3) novaOS(conta.codTotvs, null, 1, cOS, prof.codTotvs, pick([1, 2, 3, 29, 45]), "Central de GLP \u2013 Instala\xE7\xE3o");
        if (rnd() < 0.09 && recip !== "P45") {
          const r2 = recip === "B190" ? "B500" : "B190";
          const q2 = int(1, 2);
          novaCaptacao(prof, conta, r2, q2, Math.round(CAP[r2] * q2 * (0.8 + rnd() * 0.6)), comp, { criadoEm: cap.criadoEm, novaCaptacao: false });
          novaOS(conta.codTotvs, r2, q2, cOS, prof.codTotvs);
          falta -= CAP[r2] * q2;
        }
        falta -= giro < 0.7 && kg > 1e3 ? kg / 2 : kg;
        (capsPorProf[prof.id] ??= []).push(cap);
      }
      const anteriores = capsPorProf[prof.id] ?? [];
      if (alvo(prof.id, i) > 0) for (let k = 0; k < int(1, 4); k++) {
        const ref = anteriores.length ? pick(anteriores) : null;
        const conta = ref ? contas.find((c) => c.id === ref.contaId) : novaConta(prof.baseId);
        novaOcorrencia(prof, conta, "transferencia", dia(comp), { recipiente: ref?.recipiente ?? "B190", qtd: ref?.qtd ?? 1 });
      }
      if (alvo(prof.id, i) > 0 && rnd() < 0.7) for (let k = 0; k < int(1, 2); k++) {
        const refP = anteriores.length ? pick(anteriores) : null;
        const conta = refP ? contas.find((c) => c.id === refP.contaId) : novaConta(prof.baseId);
        const fech = dia(comp);
        const o = novaOS(conta.codTotvs, null, 1, fech, prof.codTotvs, 12, pick(["Servi\xE7o \u2013 Rede de g\xE1s", "Servi\xE7o \u2013 Central e rede", "Pe\xE7as \u2013 Regulador e medidor", "Servi\xE7o \u2013 Laudo e ART", "Servi\xE7o \u2013 Estanqueidade"]));
        nOp++;
        const sem = rnd() < 0.6;
        oportunidades.push({
          id: `OPP-${nOp}`,
          contaId: conta.id,
          ownerSF: prof.codSF,
          tipo: "pecas",
          descricao: o.item,
          valor: int(8, 90) * 100 + int(0, 99),
          desconto: sem ? 0 : pick([0.05, 0.1]),
          parcelas: sem ? int(1, 5) : int(1, 10),
          proposta: `PROP-${26e3 + nOp}`,
          fechamento: fech,
          osRef: o.nr,
          sync: true
        });
      }
    }
    for (const c of pendentes.filter((x) => !x.assinado && x.criadoEm.slice(0, 7) < comp)) {
      if (rnd() < 0.5) {
        c.assinado = true;
        c.dataAssinatura = dia(comp);
      }
    }
    for (const e of EQUIPES.filter((x) => x.modulo === "COM")) {
      (ocorrenciasSup[e.id] ??= {})[comp] = Math.round((0.89 + rnd() * 0.1) * 1e3) / 1e3;
    }
  });
  ocorrenciasSup["com-can"][COMP_ATUAL] = 0.912;
  ocorrenciasSup["com-bar"][COMP_ATUAL] = 0.968;
  const pv = PROFISSIONAIS.filter((p) => p.cargo === "consultor" && p.modulo === "PV");
  comps.forEach((comp, i) => {
    for (const prof of pv) {
      const kg = 15e4 + rnd() * 9e4;
      const preco = 6.45 + rnd() * 0.45;
      const custo = 4.31;
      const fatorMeta = prof.id === "murilo" && i === comps.length - 1 ? 1.22 : 0.82 + rnd() * 0.32;
      const lucro = kg * (preco - custo);
      faturamento.push({ codRepres: prof.codTotvs, mes: comp, kg: Math.round(kg), valor: Math.round(kg * preco * 100) / 100, custo: Math.round(kg * custo * 100) / 100 });
      (metasPV[prof.id] ??= {})[comp] = Math.round(lucro / fatorMeta * 100) / 100;
      const nAt = int(14, 22);
      const taxa = prof.id === "otavio" && i === comps.length - 1 ? 0.86 : 0.91 + rnd() * 0.08;
      for (let k = 0; k < nAt; k++) {
        const conta = contas.length ? pick(contas.filter((c) => c.baseId === prof.baseId)) : novaConta(prof.baseId);
        novaOcorrencia(prof, conta, "atendimento", dia(comp), { noPrazo: rnd() < taxa });
      }
      for (let k = 0; k < int(0, 3); k++) {
        const tipo = pick(["consumo_extra", "reativacao", "indicacao", "fid_contasim", "fid_pitstop", "fid_granel", "comodato"]);
        const conta = pick(contas.filter((c) => c.baseId === prof.baseId));
        const precoKg = Math.round((7.8 + rnd() * 1.2) * 1e4) / 1e4;
        novaOcorrencia(prof, conta, tipo, dia(comp), {
          baseKg: tipo === "consumo_extra" ? int(5, 30) * 100 : tipo === "reativacao" ? int(3, 20) * 100 : tipo === "indicacao" ? pick([190, 500, 1e3, 2e3]) : int(5, 50) * 100,
          precoKg,
          valor: tipo === "comodato" ? int(15, 80) * 100 : void 0
        });
      }
      if (rnd() < 0.35) {
        const conta = pick(contas.filter((c) => c.baseId === prof.baseId));
        const fech = dia(comp);
        const o = novaOS(conta.codTotvs, null, 1, fech, prof.codTotvs, 12, "Pe\xE7as \u2013 Regulador e medidor");
        nOp++;
        const sem = rnd() < 0.5;
        oportunidades.push({ id: `OPP-${nOp}`, contaId: conta.id, ownerSF: prof.codSF, tipo: "pecas", descricao: o.item, valor: int(5, 40) * 100 + int(0, 99), desconto: sem ? 0 : 0.05, parcelas: sem ? 1 : 3, proposta: `PROP-${26e3 + nOp}`, fechamento: fech, osRef: o.nr, sync: true });
      }
    }
  });
  const P = (id) => PROFISSIONAIS.find((p) => p.id === id);
  const nov = COMP_ATUAL;
  const ind = novaConta("bar", "Empresa", "Frigor\xEDfico Vale Real S/A");
  novaCaptacao(P("bruno"), ind, "B4000", 1, 1600, nov, { criadoEm: "2026-11-06", contratoMeses: 60 });
  novaOS(ind.codTotvs, "B4000", 1, "2026-11-12", P("bruno").codTotvs);
  const dupSet = captacoes.find((c) => c.vendedorSF === P("gustavo").codSF && c.criadoEm.startsWith("2026-09") && c.novaCaptacao && c.assinado && c.nf);
  const contaDup = contas.find((c) => c.id === dupSet.contaId);
  novaCaptacao(P("gustavo"), contaDup, dupSet.recipiente, dupSet.qtd, dupSet.consumo, nov, { criadoEm: "2026-11-09", contratoMeses: dupSet.contratoMeses });
  novaOS(contaDup.codTotvs, dupSet.recipiente, dupSet.qtd, "2026-11-14", P("gustavo").codTotvs);
  const cd = novaConta("pob", "Condom\xEDnio", "Condom\xEDnio Residencial Mirante Sul");
  const capA = novaCaptacao(P("priscila"), cd, "B1000", 1, 900, nov, { criadoEm: "2026-11-10", contratoMeses: 60 });
  novaCaptacao(P("priscila"), cd, "B1000", 1, 900, nov, { criadoEm: "2026-11-10", contratoMeses: 60, nf: capA.nf });
  novaOS(cd.codTotvs, "B1000", 1, "2026-11-18", P("priscila").codTotvs);
  const dv = novaConta("can", "Empresa", "Hotel Estrela Azul Ltda");
  novaCaptacao(P("vanessa"), dv, "B500", 2, 800, nov, { criadoEm: "2026-11-04" });
  novaOS(dv.codTotvs, "B500", 1, "2026-11-11", P("vanessa").codTotvs);
  const dv2 = novaConta("pob", "Empresa", "Padaria P\xE3o Dourado ME");
  novaCaptacao(P("eduardo"), dv2, "B190", 3, 520, nov, { criadoEm: "2026-11-05" });
  novaOS(dv2.codTotvs, "B190", 3, "2026-11-13", P("mateus").codTotvs);
  const snf = novaConta("ara", "Pessoa F\xEDsica", "Helena Siqueira");
  novaCaptacao(P("renata"), snf, "P45", 6, 160, nov, { criadoEm: "2026-11-07", nf: null, dataNf: null });
  novaOS(snf.codTotvs, "P45", 6, "2026-11-16", P("renata").codTotvs);
  const sm = novaConta("can", "Empresa", "Lavanderia Canto Verde Ltda");
  nCap++;
  captacoes.push({ id: `CAP-${String(nCap).padStart(5, "0")}`, contaId: sm.id, vendedorSF: "SF-9917", recipiente: "B500", qtd: 1, consumo: 520, contratoMeses: 48, nf: "889917", dataNf: "2026-11-08", assinado: true, dataAssinatura: "2026-11-08", novaCaptacao: true, criadoEm: "2026-11-08", sync: true });
  novaOS(sm.codTotvs, "B500", 1, "2026-11-19", "79917");
  const g = novaConta("pob", "Empresa", "Ind\xFAstria Atl\xE2ntico S/A");
  novaOcorrencia(P("priscila"), g, "transferencia", "2026-11-17", { recipiente: "B60000", qtd: 1 });
  const se = novaConta("bar", "Empresa", "Pizzaria Bom Gosto Ltda");
  novaOcorrencia(P("felipe"), se, "transferencia", "2026-11-20", { recipiente: null, qtd: 1 });
  const pa = novaConta("ara", "Condom\xEDnio", "Condom\xEDnio Edif\xEDcio Torres do Lago");
  const osAb = novaOS(pa.codTotvs, null, 1, null, P("gustavo").codTotvs, 12, "Servi\xE7o \u2013 Central e rede");
  nOp++;
  oportunidades.push({ id: `OPP-${nOp}`, contaId: pa.id, ownerSF: P("gustavo").codSF, tipo: "pecas", descricao: osAb.item, valor: 6400, desconto: 0, parcelas: 2, proposta: `PROP-${26e3 + nOp}`, fechamento: "2026-11-21", osRef: osAb.nr, sync: true });
  const nnPrev = ocorrencias.find((o) => o.ownerSF === P("tatiane").codSF && o.tipo === "consumo_extra" && o.conclusao && o.conclusao < "2026-11") ?? novaOcorrencia(P("tatiane"), pick(contas.filter((c) => c.baseId === "ara")), "consumo_extra", "2026-08-12", { baseKg: 1200, precoKg: 8.4 });
  novaOcorrencia(P("tatiane"), contas.find((c) => c.id === nnPrev.contaId), "consumo_extra", "2026-11-22", { baseKg: nnPrev.baseKg, precoKg: nnPrev.precoKg });
  const ce = novaConta("ara", "Empresa", "Churrascaria Ponte Alta Ltda");
  novaOcorrencia(P("henrique"), ce, "consumo_extra", "2026-11-24", { baseKg: 2670, precoKg: 8.5451 });
  const naoSinc = novaConta("bar", "Empresa", "Restaurante Serra Azul Ltda");
  novaCaptacao(P("larissa"), naoSinc, "B2000", 1, 1700, nov, { criadoEm: "2026-11-28", contratoMeses: 60, sync: false });
  const o1 = novaOS(naoSinc.codTotvs, "B2000", 1, "2026-11-29", P("larissa").codTotvs);
  o1.sync = false;
  const naoSinc2 = novaConta("can", "Condom\xEDnio", "Residencial Costa Azul");
  novaCaptacao(P("rafael"), naoSinc2, "B1000", 1, 950, nov, { criadoEm: "2026-11-27", contratoMeses: 72, sync: false });
  const o2 = novaOS(naoSinc2.codTotvs, "B1000", 1, "2026-11-29", P("rafael").codTotvs);
  o2.sync = false;
  const t3 = novaOcorrencia(P("eduardo"), naoSinc2, "transferencia", "2026-11-29", { recipiente: "B1000", qtd: 1 });
  t3.sync = false;
  const representantes = PROFISSIONAIS.filter((p) => p.codTotvs).map((p) => ({
    cod: p.codTotvs,
    nome: p.nome.toUpperCase(),
    ativo: !p.desligado,
    departamento: p.modulo === "PV" ? "P\xF3s-Vendas" : "Comercial",
    supervisorCod: p.equipeId ? PROFISSIONAIS.find((s) => s.id === EQUIPES.find((e) => e.id === p.equipeId).supervisorId)?.codTotvs ?? null : null
  }));
  return {
    regionais: REGIONAIS,
    bases: BASES,
    equipes: EQUIPES,
    profissionais: PROFISSIONAIS,
    contas,
    captacoes,
    oportunidades,
    ocorrencias,
    os,
    representantes,
    faturamento,
    metasPV,
    ocorrenciasSup
  };
}

// src/engine/regras.ts
var RECIPIENTES_PADRAO = {
  P13: 13,
  P20: 20,
  P45: 45,
  B100: 100,
  B190: 190,
  B500: 500,
  B640: 640,
  B1000: 1e3,
  B2000: 2e3,
  B2500: 2500,
  B4000: 4e3,
  B10000: 1e4,
  B20000: 2e4,
  B60000: 6e4
};
var PARAMS_PADRAO = {
  com: {
    fatorBase: 0.35,
    kgLimiteGiro: 1e3,
    giroMinimo: 0.7,
    reducaoGiroBaixo: 0.5,
    adCompletaCond: 400,
    adCompletaDemais: 250,
    adReduzidoCond: 200,
    adReduzidoDemais: 125,
    adOutraLinhaGiroBaixo: 0,
    transferidoPorKg: 0.25,
    metaKg: 3e3,
    premioMetaValor: 500,
    granelMinimo: 5,
    granelValor: 100,
    pecasPctCheio: 0.2,
    pecasPctReduzido: 0.1,
    pecasMaxParcelas: 5,
    pecasDescontoMax: 0.2,
    supPctEquipe: 0.4,
    supPctPecas: 0.2,
    supBonusValor: 1e3,
    supBonusMinimo: 0.93
  },
  pv: {
    faixas: [
      { min: 0, valor: 0 },
      { min: 0.9, valor: 2e3 },
      { min: 1, valor: 3e3 },
      { min: 1.1, valor: 3750 },
      { min: 1.2, valor: 4500 }
    ],
    ocorrenciaMinimo: 0.92,
    pctConsumoExtra: 0.12,
    pctReativacao: 0.12,
    pctIndicacao: 0.08,
    pctFidelizacao: 0.1,
    pctComodato: 0.02,
    supPct: 0.2
  },
  dsr: { modo: "auto", manual: {} },
  recipientes: { ...RECIPIENTES_PADRAO }
};

// integracao/gerar-exemplo.ts
var ds = gerarDataset();
var mat = new Map(ds.profissionais.map((p) => [p.id, p.matricula]));
var T = {
  regionais: ds.regionais.map((r) => ({ id: r.id, nome: r.nome })),
  bases: ds.bases.map((b) => ({ id: b.id, nome: b.nome, uf: b.uf, regional_id: b.regionalId })),
  equipes: ds.equipes.map((e) => ({ id: e.id, nome: e.nome, modulo: e.modulo, base_id: e.baseId ?? null, regional_id: e.regionalId, supervisor_matricula: mat.get(e.supervisorId), posicoes: e.posicoes })),
  profissionais: ds.profissionais.filter((p) => p.matricula).map((p) => ({ matricula: p.matricula, nome: p.nome, cargo: p.cargo, modulo: p.modulo ?? null, titulo: p.titulo, base_id: p.baseId ?? null, regional_id: p.regionalId ?? null, equipe_id: p.equipeId ?? null, usuario_salesforce: p.codSF ?? null, codigo_representante: p.codTotvs ?? null, email: p.email, ativo: p.ativo && !p.desligado, data_desligamento: p.desligado ? "2026-10-31" : null })),
  contas: ds.contas.map((c) => ({ id: c.id, codigo_cliente_totvs: c.codTotvs, nome: c.nome, documento: c.documento, segmento: c.segmento, tipo_registro: c.tipoRegistro ?? null, endereco: c.endereco, cep: c.cep, cidade: c.cidade, base_id: c.baseId })),
  captacoes: ds.captacoes.filter((c) => c.sync).map((c) => ({ id: c.id, conta_id: c.contaId, vendedor_salesforce: c.vendedorSF, recipiente: c.recipiente, quantidade: c.qtd, consumo_kg_mes: c.consumo, contrato_meses: c.contratoMeses, nova_captacao: c.novaCaptacao, nf_numero: c.nf, nf_data: c.dataNf, assinado: c.assinado, data_assinatura: c.dataAssinatura, criado_em: c.criadoEm })),
  ordens_servico: ds.os.filter((o) => o.sync).map((o) => ({ numero: o.nr, codigo_cliente: o.codCliente, motivo: o.motivo, situacao: o.situacao, data_conclusao: o.dtConclusao, item: o.item, recipiente: o.recipiente, quantidade: o.qt, codigo_representante: o.codRepres })),
  representantes: ds.representantes.map((r) => ({ codigo: r.cod, nome: r.nome, ativo: r.ativo, departamento: r.departamento, codigo_supervisor: r.supervisorCod })),
  oportunidades_pecas: ds.oportunidades.filter((o) => o.sync).map((o) => ({ id: o.id, conta_id: o.contaId, vendedor_salesforce: o.ownerSF, descricao: o.descricao, valor: o.valor, desconto_pct: o.desconto, parcelas: o.parcelas, proposta: o.proposta, data_fechamento: o.fechamento, os_numero: o.osRef })),
  ocorrencias: ds.ocorrencias.filter((o) => o.sync).map((o) => ({ id: o.id, numero: o.numero, conta_id: o.contaId, proprietario_salesforce: o.ownerSF, tipo: o.tipo, abertura: o.abertura, conclusao: o.conclusao, no_prazo: o.noPrazo, recipiente: o.recipiente ?? null, quantidade: o.qtd ?? null, base_kg: o.baseKg ?? null, preco_kg: o.precoKg ?? null, valor: o.valor ?? null })),
  ocorrencias_equipe: Object.entries(ds.ocorrenciasSup).flatMap(([eq, m]) => Object.entries(m).map(([c, v]) => ({ equipe_id: eq, competencia: c, pct_no_prazo: v }))),
  recipientes: Object.entries(PARAMS_PADRAO.recipientes).map(([k, v]) => ({ codigo: k, capacidade_kg: v })),
  faturamento: ds.faturamento.map((f) => ({ codigo_representante: f.codRepres, competencia: f.mes, kg: f.kg, valor: f.valor, custo: f.custo })),
  metas_pv: Object.entries(ds.metasPV).flatMap(([p, m]) => Object.entries(m).map(([c, v]) => ({ matricula: mat.get(p) ?? p, competencia: c, meta_lucro_bruto: v }))).filter((x) => x.matricula)
};
var lit = (v) => v === null || v === void 0 ? "null" : typeof v === "boolean" ? v ? "true" : "false" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
var sql = "-- Carga de exemplo (dados FICT\xCDCIOS do simulador) no formato do contrato de dados. PostgreSQL.\n-- Rode depois de 01_entrada.sql. Apaga e recarrega as tabelas de entrada.\nbegin;\n";
for (const t of Object.keys(T).reverse()) sql += `delete from entrada.${t};
`;
var csvDir = new URL("./exemplo-csv/", import.meta.url).pathname;
fs.mkdirSync(csvDir, { recursive: true });
var csvv = (v) => v === null || v === void 0 ? "" : typeof v === "boolean" ? v ? "1" : "0" : /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
for (const [t, linhas] of Object.entries(T)) {
  if (!linhas.length) continue;
  const cols = Object.keys(linhas[0]);
  for (let i = 0; i < linhas.length; i += 200) {
    sql += `insert into entrada.${t} (${cols.join(", ")}) values
` + linhas.slice(i, i + 200).map((l) => `(${cols.map((c) => lit(l[c])).join(", ")})`).join(",\n") + ";\n";
  }
  fs.writeFileSync(`${csvDir}${t}.csv`, "\uFEFF" + [cols.join(";"), ...linhas.map((l) => cols.map((c) => csvv(l[c])).join(";"))].join("\n") + "\n");
}
sql += "commit;\n";
fs.mkdirSync(new URL("../sql/exemplo/", import.meta.url).pathname, { recursive: true });
fs.writeFileSync(new URL("../sql/exemplo/03_carga_exemplo.sql", import.meta.url).pathname, sql);
console.log(Object.entries(T).map(([t, l]) => `${t}: ${l.length}`).join(" \xB7 "));
