namespace Zaka.Api.Features.Status;

internal static class StatusEndpoints
{
    internal static void MapStatus(this RouteGroupBuilder group)
    {
        group.MapGet("/status", () => TypedResults.Ok(new StatusResponse("ok")))
            .WithName("GetApiStatus");
    }

    private sealed record StatusResponse(string Status);
}
