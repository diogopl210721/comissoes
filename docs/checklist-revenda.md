# Checklist · módulo Revenda (REV)

Itens para somar ao "Checklist dos 3 arquivos" (planilha em `docs/`) na próxima edição dela. Status em 09/12/2026 (noite).

| Origem | Item | Status | Como está na plataforma | Próximo passo |
|---|---|---|---|---|
| E-mail 07/12 | Vendedor interno: R$ por unidade, bônus de meta P13 e Industrial, padronização | Pronto | `calcInterno`; caso Canoas out/2026 bate (R$ 1.115,33) | Comparar com o fechamento real |
| E-mail 07/12 | Consultor de expansão: tabela por produto e tipo de loja, expansão e N.N | Parcial | `calcConsultor`; classe do cliente e grupo N.N ainda não vêm do TOTVS | R7, R9 |
| E-mail 07/12 | Supervisor: faixas 1 e 2, lucro bruto, vasilhame, plano de expansão e Gasbom | Parcial | `calcSupervisor`; margem em `revenda_metas` (Controladoria até o dia 10); faixa por indicador como na planilha do supervisor (R22); Gasbom R$ 1.000 por loja e 60% das campanhas | R19, R20, R22 |
| Processo Canoas | DSR sobre o total, no fim | Pronto | `aplicarDSR`; lido de `dsr_localidade` no mês do pagamento; sem a taxa, a tela pede para digitar | |
| ESFT0015 | Volumes a partir das linhas do relatório | Pronto | `apurarVolumes`; carga automática do Datasul grava `entrada.vendas_revenda` | Testar a conexão ODBC real |
| ESFT0015 | Canais 902, 903 e 908 viram padronizada, não padronizada e vasilhame | Decisão | Mapeamento em `CANAL_TIPO` | R21: Fábio confirma 902 e 903 |
| ESFT0015 | Origem do Representante 2 | Pronto | `ext-emitente."cod-repres-capta"` (ems2esp), na carga automática; o ADM completa quem vier sem | Fábio confirmar (R25) |
| ESFT0015 | Códigos dos cilindros P20, P90 e de P2, P5, P90 | Falta | Só P13 e P45 mapeados | Consultar `item` |
| Processo Canoas | Vasilhame por faixa de preço | Parcial | `vasilhameSupervisor` pelo preço unitário da nota; PI0008, P0013.000 e P0045.000 reconhecidos | R18 e R23: tabela de 2023 ainda vale? |
| Plataforma | Relatório Excel da Revenda | Pronto | Botão "Excel e Quadro RH": Quadro RH (layout da Folha), Resumo, Memória, Avisos e A confirmar | Validar o layout com a Gerência |
| Plataforma | Permissões da Revenda | Pronto | Tela de leitura para presidente, regional e admin; não grava eventos, então `server/permissoes.js` não muda | Rever se houver aprovação da Revenda |
| Plataforma | Aprovação e envio ao RH da Revenda | Falta | Ainda não existe fluxo | Decidir com o Diogo |
| Planilha do supervisor (Tiago, out/26) | Faixa escolhida por indicador | Pronto | `faixasDaBase`: P13 e Industrial podem cair em faixas diferentes | R22: confirmar com o Fábio |
| Planilha do supervisor (Tiago, out/26) | Equipe, metas individuais e lançamentos | Pronto | `revenda_equipe`, `revenda_metas_consultor`, `revenda_lancamentos` (ou importação pela tela do ADM) | Carregar a equipe à mão: o cargo do Datasul não separa interno de consultor |
