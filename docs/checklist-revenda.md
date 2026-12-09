# Checklist · módulo Revenda (REV)

Itens para somar ao "Checklist dos 3 arquivos" (planilha em `docs/`) na próxima edição dela. Status em 09/12/2026.

| Origem | Item | Status | Como está na plataforma | Próximo passo |
|---|---|---|---|---|
| E-mail 07/12 | Vendedor interno: R$ por unidade, bônus de meta P13 e Industrial, padronização | Pronto | `calcInterno`; caso Canoas out/2026 bate (R$ 1.115,33) | Comparar com o fechamento real |
| E-mail 07/12 | Consultor de expansão: tabela por produto e tipo de loja, expansão e N.N | Parcial | `calcConsultor`; classe do cliente e grupo N.N ainda não vêm do TOTVS | R7, R9 |
| E-mail 07/12 | Supervisor: faixas 1 e 2, lucro bruto, vasilhame, plano de expansão e Gasbom | Parcial | `calcSupervisor`; margem vem digitada (Controladoria até o dia 10) | R19, R20 |
| Processo Canoas | DSR sobre o total, no fim | Pronto | `aplicarDSR`; percentual da localidade no mês do pagamento | Ligar a `dsr_localidade` |
| ESFT0015 | Volumes a partir das linhas do relatório | Pronto (com dados fictícios) | `apurarVolumes` e `entrada.vendas_revenda` | TI alimentar a tabela |
| ESFT0015 | Canais 902, 903 e 908 viram padronizada, não padronizada e vasilhame | Decisão | Mapeamento em `CANAL_TIPO` | R21: Fábio confirma 902 e 903 |
| ESFT0015 | Origem do Representante 2 | Falta | Campo `cod_rep2` opcional; vendas sem ele ficam em "não classificado" | Achar a origem no TOTVS |
| ESFT0015 | Códigos dos cilindros P20, P90 e de P2, P5, P90 | Falta | Só P13 e P45 mapeados | Consultar `item` |
| Processo Canoas | Vasilhame por faixa de preço | Parcial | Funções de faixa prontas; tela usa valor fictício | R18, quem fez o pedido |
| Plataforma | Relatório Excel da Revenda | Pronto | Botão "Excel" em Revenda: Resumo, Memória de cálculo e A confirmar | Validar o layout com a Gerência |
| Plataforma | Permissões da Revenda | Pronto | Tela de leitura para presidente, regional e admin; não grava eventos, então `server/permissoes.js` não muda | Rever se houver aprovação da Revenda |
| Plataforma | Aprovação e envio ao RH da Revenda | Falta | Ainda não existe fluxo | Decidir com o Diogo |
