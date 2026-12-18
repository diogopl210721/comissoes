// Quem pode gravar cada tipo de evento. O servidor confere aqui: a tela esconde botões, mas a regra que vale é esta.
// Devolve null (pode) ou a mensagem de recusa. "quem" é o profissional da sessão; "ds" é o dataset atual.
using System.Text.Json.Nodes;
using static Zaka.Api.Features.Acesso.Escopo;

namespace Zaka.Api.Features.Acesso;

public static class Permissoes
{
    private static readonly HashSet<string> Gestores = ["supervisor", "regional", "gg"];
    // Eventos que só existem no simulador ou na administração
    private static readonly HashSet<string> SoAdm =
    [
        "regra", "importar", "autoSync", "reset", "sincronizar", "criarConta", "criarCaptacao", "assinarContrato",
        "informarNF", "criarOS", "concluirOS", "criarOportunidade", "criarOcorrencia", "toggleRepresentante", "completar",
    ];

    private static JsonObject? EquipeDe(JsonObject ds, string? id) => Lista(ds, "equipes").FirstOrDefault(e => Txt(e, "id") == id);
    private static string? Valor(JsonNode? n) => n switch { null => null, JsonValue v when v.TryGetValue<string>(out var s) => s, _ => n.ToJsonString() };

    /// <summary>Gestor responde pela pessoa? Admin e gerente geral: todos. Supervisor: a si e à equipe que supervisiona.
    /// Regional: quem é da própria regional. Consultor: só a si mesmo.</summary>
    public static bool Alcanca(JsonObject quem, string? alvoId, JsonObject ds)
    {
        var c = Txt(quem, "cargo"); var id = Txt(quem, "id");
        if (c is "admin" or "gg") return true;
        if (alvoId is null) return false;
        if (alvoId == id) return true;
        var alvo = Lista(ds, "profissionais").FirstOrDefault(p => Txt(p, "id") == alvoId);
        if (alvo is null) return false;
        if (c == "supervisor") return EquipeDe(ds, Txt(alvo, "equipeId")) is { } eq && Txt(eq, "supervisorId") == id;
        if (c == "regional") return Txt(alvo, "regionalId") is { } r && r == Txt(quem, "regionalId");
        return false;
    }

    /// <param name="profIdDaContestacao">Acha de quem é a contestação respondida (pelo uid gravado).</param>
    public static string? Autorizar(string tipo, JsonObject? dados, JsonObject? quem, JsonObject ds, Func<string?, string?>? profIdDaContestacao = null)
    {
        if (quem is null) return "Usuário sem cadastro na plataforma";
        if (quem["desligado"] is JsonValue dv && dv.TryGetValue<bool>(out var desl) && desl) return "Usuário desligado: acesso bloqueado";
        var c = Txt(quem, "cargo");
        var adm = c == "admin";
        var d = dados ?? new JsonObject();
        var id = Txt(quem, "id");

        if (SoAdm.Contains(tipo)) return adm ? null : "Somente o administrador";

        switch (tipo)
        {
            case "contestar":
                // O consultor contesta só os próprios lançamentos; gestores registram só pela equipe deles.
                if (c == "consultor" && Valor(d["profId"]) != id) return "Você só pode contestar os seus lançamentos";
                return Alcanca(quem, Valor(d["profId"]), ds) ? null : "Fora da sua equipe";

            case "aprovacao":
            {
                var partes = (Valor(d["chave"]) ?? "").Split('|');
                var eq = EquipeDe(ds, partes.Length > 1 ? partes[1] : "undefined");
                if (eq is null) return "Equipe não encontrada";
                var etapa = Valor((d["evento"] as JsonObject)?["etapa"]);
                if (adm) return null;
                return etapa switch
                {
                    "supervisor" => c == "supervisor" && Txt(eq, "supervisorId") == id ? null : "Só o supervisor da equipe aprova esta etapa",
                    "regional" => c == "regional" && Txt(eq, "regionalId") == Txt(quem, "regionalId") ? null : "Só o gerente regional da equipe aprova esta etapa",
                    "geral" => c == "gg" && Txt(eq, "modulo") == Txt(quem, "modulo") ? null : "Só o gerente geral do módulo aprova esta etapa",
                    "devolucao" => (c == "regional" && Txt(eq, "regionalId") == Txt(quem, "regionalId")) || (c == "gg" && Txt(eq, "modulo") == Txt(quem, "modulo"))
                        ? null : "Somente gerentes devolvem para correção",
                    "reabertura" => "Somente o administrador reabre um fechamento",
                    _ => "Etapa de aprovação inválida",
                };
            }

            case "informarOcorrencias":
            {
                if (adm || c is "regional" or "gg") return null;
                var eq = EquipeDe(ds, Valor(d["equipeId"]));
                return c == "supervisor" && eq is not null && Txt(eq, "supervisorId") == id ? null : "Só o supervisor da equipe informa as ocorrências";
            }

            case "ajuste":
                if (!(adm || (c is not null && Gestores.Contains(c)))) return "Somente gestores";
                return Alcanca(quem, Valor(d["profId"]), ds) ? null : "Fora da sua equipe";

            case "responderContestacao":
            {
                if (!(adm || (c is not null && Gestores.Contains(c)))) return "Somente gestores";
                var dono = profIdDaContestacao?.Invoke(Valor(d["id"]));
                if (dono is null) return adm ? null : "Contestação não encontrada";
                return Alcanca(quem, dono, ds) ? null : "Fora da sua equipe";
            }

            case "rh":
            case "confirmarPagamento":
                return adm || c == "gg" ? null : "Somente o gerente geral ou o administrador";

            default:
                return "Tipo de evento não permitido";
        }
    }

    /// <summary>Grava quem fez a ação a partir da sessão, nunca do que o navegador mandou.</summary>
    public static JsonObject CarimbarAutor(string tipo, JsonObject? dados, JsonObject quem)
    {
        var d = (JsonObject?)dados?.DeepClone() ?? new JsonObject();
        // autor e data vêm da sessão e do relógio do servidor, nunca do navegador
        d.Remove("autor"); d.Remove("data");
        if (tipo == "aprovacao" && d["evento"] is JsonObject ev) ev["userId"] = Txt(quem, "id");
        return d;
    }
}
