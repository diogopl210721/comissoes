// Quem pode gravar cada tipo de evento. O servidor confere aqui: a tela esconde botões,
// mas a regra que vale é esta. Devolve null (pode) ou a mensagem de recusa.
// `quem` é o profissional da sessão (já no formato da plataforma); `ds` é o dataset atual.

const GESTORES = ['supervisor', 'regional', 'gg'];
// Eventos que só existem no simulador ou na administração
const SO_ADM = new Set(['regra', 'importar', 'autoSync', 'reset', 'sincronizar', 'criarConta', 'criarCaptacao', 'assinarContrato',
  'informarNF', 'criarOS', 'concluirOS', 'criarOportunidade', 'criarOcorrencia', 'toggleRepresentante', 'completar']);

const equipeDe = (ds, id) => (ds.equipes ?? []).find(e => e.id === String(id));

export function autorizarEvento(tipo, dados, quem, ds) {
  if (!quem) return 'Usuário sem cadastro na plataforma';
  if (quem.desligado) return 'Usuário desligado: acesso bloqueado';
  const c = quem.cargo;
  const adm = c === 'admin';
  const d = dados ?? {};

  if (SO_ADM.has(tipo)) return adm ? null : 'Somente o administrador';

  switch (tipo) {
    case 'contestar':
      // O consultor contesta só os próprios lançamentos; gestores podem registrar pela equipe.
      if (c === 'consultor' && String(d.profId) !== quem.id) return 'Você só pode contestar os seus lançamentos';
      return null;

    case 'aprovacao': {
      const [, eqId] = String(d.chave ?? '').split('|');
      const eq = equipeDe(ds, eqId);
      if (!eq) return 'Equipe não encontrada';
      const etapa = d.evento?.etapa;
      if (adm) return null;
      if (etapa === 'supervisor') return c === 'supervisor' && eq.supervisorId === quem.id ? null : 'Só o supervisor da equipe aprova esta etapa';
      if (etapa === 'regional') return c === 'regional' && eq.regionalId === quem.regionalId ? null : 'Só o gerente regional da equipe aprova esta etapa';
      if (etapa === 'geral') return c === 'gg' && eq.modulo === quem.modulo ? null : 'Só o gerente geral do módulo aprova esta etapa';
      if (etapa === 'devolucao') return (c === 'regional' && eq.regionalId === quem.regionalId) || (c === 'gg' && eq.modulo === quem.modulo) ? null : 'Somente gerentes devolvem para correção';
      if (etapa === 'reabertura') return 'Somente o administrador reabre um fechamento';
      return 'Etapa de aprovação inválida';
    }

    case 'informarOcorrencias': {
      if (adm || c === 'regional' || c === 'gg') return null;
      const eq = equipeDe(ds, d.equipeId);
      return c === 'supervisor' && eq && eq.supervisorId === quem.id ? null : 'Só o supervisor da equipe informa as ocorrências';
    }

    case 'responderContestacao':
    case 'ajuste':
      return adm || GESTORES.includes(c) ? null : 'Somente gestores';

    case 'rh':
    case 'confirmarPagamento':
      return adm || c === 'gg' ? null : 'Somente o gerente geral ou o administrador';

    default:
      return 'Tipo de evento não permitido';
  }
}

/** Grava quem fez a ação a partir da sessão, nunca do que o navegador mandou. */
export function carimbarAutor(tipo, dados, quem) {
  const d = { ...(dados ?? {}) };
  if (tipo === 'aprovacao' && d.evento) d.evento = { ...d.evento, userId: quem.id };
  return d;
}
