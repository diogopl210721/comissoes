// "Dá pra ganhar mais": o que o consultor ainda pode receber neste mês se resolver as pendências
// ou alcançar o próximo prêmio. Usa as mesmas funções de cálculo do motor.
import type { Dataset, Params, ResultadoCompetencia, Lancamento } from './engine/types';
import { calcCaptacao, calcPecas, faixaLB, type SituacaoCaptacao } from './engine/calculos';

export interface ItemPotencial {
  id: string; tipo: 'pendencia' | 'premio' | 'dica';
  titulo: string; detalhe: string; valor: number; rota: string;
}

export function potencialConsultor(ds: Dataset, r: ResultadoCompetencia, hist: ResultadoCompetencia[], p: Params, profId: string): { itens: ItemPotencial[]; total: number; dsrPct: number } {
  const itens: ItemPotencial[] = [];
  const eu = r.resultados.find(x => x.profId === profId);
  const prof = ds.profissionais.find(x => x.id === profId);
  const dsrPct = eu?.dsrPct ?? r.resultados[0]?.dsrPct ?? 0;
  const capById = new Map(ds.captacoes.map(c => [c.id, c]));
  const contaById = new Map(ds.contas.map(c => [c.id, c]));
  const meus = (l: Lancamento) => l.profId === profId;
  const valorCap = (capId: string, sit: SituacaoCaptacao) => {
    const c = capById.get(capId); if (!c) return 0;
    const conta = contaById.get(c.contaId);
    return calcCaptacao({ recipiente: c.recipiente, qtd: c.qtd, consumo: c.consumo, contratoMeses: c.contratoMeses, segmento: conta?.segmento ?? 'Empresa', situacao: sit }, p).valor;
  };

  if (prof?.modulo === 'COM') {
    let kgPendente = 0;
    for (const l of r.lancamentos.filter(meus)) {
      const capId = l.origemIds?.[0];
      // 1. Instalação pendente (OS de tanque, central ou nova instalação)
      if (l.tipo === 'captacao' && l.situacao === 'Aguardando OS' && capId) {
        const c = capById.get(capId);
        if (!c) continue;
        const sit: SituacaoCaptacao = !c.novaCaptacao ? 'Captação em outra linha' : c.assinado ? 'Captação Completa' : 'Captação c/ Pendência';
        const v = valorCap(capId, sit);
        kgPendente += calcCaptacao({ recipiente: c.recipiente, qtd: c.qtd, consumo: c.consumo, contratoMeses: c.contratoMeses, segmento: 'Empresa', situacao: sit }, p).kgRanking;
        if (v > 0) itens.push({ id: l.id, tipo: 'pendencia', titulo: `Concluir a instalação · ${l.clienteNome ?? ''}`, detalhe: l.motivos[0]?.includes('central') ? 'Falta a OS de central ou de nova instalação no TOTVS' : 'Falta a OS de instalação concluída no TOTVS', valor: v, rota: 'vendas' });
      }
      // 2. Nota fiscal faltando
      if (l.tipo === 'captacao' && l.classificacao === 'bloqueado' && l.motivos.some(m => m.includes('nota fiscal')) && capId && l.situacao) {
        const v = valorCap(capId, l.situacao as SituacaoCaptacao);
        if (v > 0) itens.push({ id: l.id, tipo: 'pendencia', titulo: `Informar a nota fiscal · ${l.clienteNome ?? ''}`, detalhe: 'A captação está bloqueada até a NF aparecer', valor: v, rota: 'comissoes?cls=bloqueado' });
      }
      // 3. Peças com OS ainda aberta
      if (l.tipo === 'pecas' && l.classificacao === 'bloqueado' && l.motivos.some(m => m.includes('sem conclusão'))) {
        const op = ds.oportunidades.find(o => o.id === l.origemIds?.[0]);
        if (op) { const v = calcPecas(op.valor, op.desconto, op.parcelas, p).valor; if (v > 0) itens.push({ id: l.id, tipo: 'pendencia', titulo: `Concluir a OS da venda de peças · ${l.clienteNome ?? ''}`, detalhe: `Proposta ${op.proposta}`, valor: v, rota: 'vendas' }); }
      }
    }
    // 4. Contratos sem assinatura: 2ª parcela (50%) liberada quando assinar
    const pendAssin = [r, ...hist].flatMap(x => x.lancamentos).filter(l => meus(l) && l.tipo === 'captacao' && l.situacao === 'Captação c/ Pendência' && l.classificacao !== 'bloqueado');
    const vistos = new Set<string>();
    for (const l of pendAssin) {
      const capId = l.origemIds?.[0]; if (!capId || vistos.has(capId)) continue; vistos.add(capId);
      const c = capById.get(capId); if (!c || c.assinado) continue;
      const v = valorCap(capId, 'Receber Diferença Ass.');
      if (v > 0) itens.push({ id: `ass-${capId}`, tipo: 'pendencia', titulo: `Pegar a assinatura do contrato · ${l.clienteNome ?? ''}`, detalhe: 'Libera os outros 50% da captação', valor: v, rota: 'vendas' });
    }
    // 5. Prêmio meta
    const kg = eu?.kgRanking ?? 0, meta = eu?.metaKg ?? p.com.metaKg;
    if (kg < meta) {
      const falta = meta - kg;
      itens.push({ id: 'meta', tipo: 'premio', titulo: `Faltam ${Math.ceil(falta).toLocaleString('pt-BR')} kg para o prêmio de meta`, detalhe: kgPendente >= falta ? 'As instalações pendentes já completam a meta' : `Com as instalações pendentes, faltariam ${Math.max(0, Math.ceil(falta - kgPendente)).toLocaleString('pt-BR')} kg`, valor: p.com.premioMetaValor, rota: 'vendas' });
    } else {
      itens.push({ id: 'meta+', tipo: 'dica', titulo: 'Meta batida', detalhe: `Cada 1.000 kg a mais soma ${(p.com.premioMetaValor / p.com.metaKg * 1000).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} ao prêmio`, valor: 0, rota: 'vendas' });
    }
    // 6. Prêmio granel
    const g = eu?.granel ?? 0;
    if (g < p.com.granelMinimo) {
      const falta = p.com.granelMinimo - g;
      itens.push({ id: 'granel', tipo: 'premio', titulo: `Mais ${falta} captaç${falta > 1 ? 'ões' : 'ão'} granel para o prêmio`, detalhe: `Com ${p.com.granelMinimo} captações granel no mês você recebe R$ ${p.com.granelValor} por captação`, valor: p.com.granelMinimo * p.com.granelValor, rota: 'vendas' });
    } else {
      itens.push({ id: 'granel+', tipo: 'dica', titulo: 'Prêmio granel liberado', detalhe: `Cada captação granel a mais soma R$ ${p.com.granelValor}`, valor: 0, rota: 'vendas' });
    }
  } else if (prof?.modulo === 'PV' && eu) {
    const pa = eu.pctLB ?? 0, metaLB = eu.metaLB ?? 0;
    const atual = faixaLB(pa, p.pv.faixas);
    const prox = [...p.pv.faixas].sort((a, b) => a.min - b.min).find(f => f.min > pa);
    if (prox && metaLB > 0) {
      const falta = prox.min * metaLB - (eu.lucroBruto ?? 0);
      itens.push({ id: 'faixa', tipo: 'premio', titulo: `Faltam ${falta.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })} de lucro bruto para a próxima faixa`, detalhe: `Faixa de ${Math.round(prox.min * 100)}% paga ${prox.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`, valor: prox.valor - atual.valor, rota: 'vendas' });
    }
    const at = eu.atendimento ?? 0;
    if (at < p.pv.ocorrenciaMinimo && atual.valor > 0) {
      const perda = atual.valor - (atual.valor * at) / p.pv.ocorrenciaMinimo;
      itens.push({ id: 'ocorr', tipo: 'pendencia', titulo: `Ocorrências no prazo: ${Math.round(at * 100)}% (mínimo ${Math.round(p.pv.ocorrenciaMinimo * 100)}%)`, detalhe: 'Fechar as ocorrências em aberto dentro do prazo devolve a comissão cheia', valor: Math.round(perda * 100) / 100, rota: 'vendas' });
    }
  }
  const total = itens.reduce((s, i) => s + i.valor, 0);
  return { itens: itens.sort((a, b) => (a.tipo === 'dica' ? 1 : 0) - (b.tipo === 'dica' ? 1 : 0) || b.valor - a.valor), total, dsrPct };
}
