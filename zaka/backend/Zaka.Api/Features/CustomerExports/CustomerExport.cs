using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;

namespace Zaka.Api.Features.CustomerExports;

public enum ExportResult
{
    Sent,
    Unauthenticated,
    Forbidden,
    DeliveryFailed
}

public sealed class CustomerExport(HttpClient client, IAuthorizationService authorization, IConfiguration config)
{
    public const string Policy = "CustomerExport";

    public async Task<ExportResult> SendAsync(ClaimsPrincipal user, string recipientId,
        IReadOnlyCollection<string> customerCodes, CancellationToken cancellationToken = default)
    {
        if (!user.Identities.Any(identity => identity.IsAuthenticated))
        {
            return ExportResult.Unauthenticated;
        }

        if (!(await authorization.AuthorizeAsync(user, Policy)).Succeeded ||
            string.IsNullOrWhiteSpace(recipientId) || recipientId.Contains(':') ||
            !Uri.TryCreate(config[$"CustomerExport:Recipients:{recipientId}"], UriKind.Absolute, out var destination) ||
            destination.Scheme != Uri.UriSchemeHttps || destination.UserInfo.Length > 0 ||
            destination.Query.Length > 0 || destination.Fragment.Length > 0)
        {
            return ExportResult.Forbidden;
        }

        var payload = customerCodes.Select(code => new { code });
        using var response = await client.PostAsJsonAsync(destination, payload, cancellationToken);
        return response.IsSuccessStatusCode ? ExportResult.Sent : ExportResult.DeliveryFailed;
    }
}
