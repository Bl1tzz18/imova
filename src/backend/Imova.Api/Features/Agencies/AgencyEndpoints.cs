using System.Security.Claims;
using Imova.Api.Common;
using Imova.Api.Features.Listings.ListingVisitors;
using Imova.Application.Common.Identity;
using Imova.Application.Features.Agencies;
using Imova.Application.Features.Agencies.Admin;
using Imova.Application.Features.Agencies.CreateAgency;
using Imova.Application.Features.Agencies.Lifecycle;
using Imova.Application.Features.Agencies.Stats;
using Imova.Application.Features.Agencies.Directory;
using Imova.Application.Features.Agencies.GetAgency;
using Imova.Application.Features.Agencies.Import;
using Imova.Application.Features.Agencies.Listings;
using Imova.Application.Features.Agencies.Logos;
using Imova.Application.Features.Agencies.UpdateAgency;
using Imova.Contracts.Agencies;
using Imova.Domain.Agencies;
using Imova.Domain.Properties;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Imova.Api.Features.Agencies;

public record AgencyProfileRequest(
    string Name,
    string Phone,
    string? Email,
    string? Bio,
    string? Website,
    string? Address,
    Guid? RaionId);

public record DeleteAgencyRequest(string? ConfirmName);

public record AdminDeleteAgencyRequest(string? ConfirmName, string? Reason);

public static class AgencyEndpoints
{
    public static void MapAgencyEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/v1/agencies", async (
            AgencyProfileRequest request,
            ClaimsPrincipal user,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var agency = await sender.Send(
                new CreateAgencyCommand(
                    user.GetUserId(), request.Name, request.Phone, request.Email, request.Bio, request.Website, request.Address, request.RaionId),
                cancellationToken);
            return Results.Created($"/api/v1/agencies/{agency.Id}", agency);
        }).RequireAuthorization();

        app.MapGet("/api/v1/users/me/agencies", async (ClaimsPrincipal user, ISender sender, CancellationToken cancellationToken) =>
            Results.Ok(await sender.Send(new GetMyAgenciesQuery(user.GetUserId()), cancellationToken)))
            .RequireAuthorization();

        app.MapGet("/api/v1/agencies/{id:guid}", async (
            Guid id,
            ClaimsPrincipal user,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var signedIn = user.Identity?.IsAuthenticated == true;
            var agency = await sender.Send(
                new GetAgencyQuery(id, signedIn ? user.GetUserId() : null, signedIn && user.IsInRole(Roles.Admin)),
                cancellationToken);
            return agency is null ? Results.NotFound() : Results.Ok(agency);
        });

        // The public directory: active agencies, verified first. pageSize at most 50.
        app.MapGet("/api/v1/agencies", async (
            string? q,
            Guid? raionId,
            bool? verified,
            int? page,
            int? pageSize,
            ISender sender,
            CancellationToken cancellationToken) =>
            Results.Ok(await sender.Send(
                new GetAgencyDirectoryQuery(
                    q,
                    raionId,
                    verified == true,
                    page ?? 1,
                    pageSize ?? GetAgencyDirectoryQuery.DefaultPageSize),
                cancellationToken)));

        // The public page's agency. A former slug (the agency was renamed) answers 301 with the current
        // slug — in Location and in the body, for a caller that doesn't follow redirects.
        app.MapGet("/api/v1/agencies/by-slug/{slug}", async (
            string slug,
            HttpContext httpContext,
            ClaimsPrincipal user,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var signedIn = user.Identity?.IsAuthenticated == true;
            var result = await sender.Send(
                new GetAgencyBySlugQuery(slug, signedIn ? user.GetUserId() : null, signedIn && user.IsInRole(Roles.Admin)),
                cancellationToken);

            if (result?.CurrentSlug is { } currentSlug)
            {
                httpContext.Response.Headers.Location = $"/api/v1/agencies/by-slug/{Uri.EscapeDataString(currentSlug)}";
                return Results.Json(new AgencySlugRedirectDto(currentSlug), statusCode: StatusCodes.Status301MovedPermanently);
            }

            return result?.Agency is { } agency ? Results.Ok(agency) : Results.NotFound();
        });

        // The agency's full phone number (the page only has its shape) — rate-limited per IP together
        // with listings' numbers.
        app.MapPost("/api/v1/agencies/{id:guid}/contact/phone", async (
            Guid id,
            HttpRequest httpRequest,
            ClaimsPrincipal user,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var signedIn = user.Identity?.IsAuthenticated == true;
            var phone = await sender.Send(
                new RevealAgencyPhoneQuery(
                    id,
                    signedIn ? user.GetUserId() : null,
                    signedIn && user.IsInRole(Roles.Admin),
                    httpRequest.Headers[ListingVisitorEndpoints.VisitorHeader].FirstOrDefault()),
                cancellationToken);
            return phone is null ? Results.NotFound() : Results.Ok(phone);
        }).RequireRateLimiting(ListingVisitorRateLimiting.PhoneRevealPolicy);

        // Its listings in every status, for the management page — members (an Agent: their own) and
        // admins. One page of one tab: ?group=active|unpublished|ended&q=&sort=&page=&pageSize= (≤ 60).
        app.MapGet("/api/v1/agencies/{id:guid}/listings", async (
            Guid id,
            string? group,
            string? q,
            string? sort,
            int? page,
            int? pageSize,
            ClaimsPrincipal user,
            ISender sender,
            CancellationToken ct) =>
        {
            var listings = await sender.Send(
                new GetAgencyListingsQuery(
                    id,
                    user.GetUserId(),
                    user.IsInRole(Roles.Admin),
                    group,
                    q,
                    sort,
                    page ?? 1,
                    pageSize ?? GetAgencyListingsQuery.DefaultPageSize),
                ct);
            return listings is null ? Results.NotFound() : Results.Ok(listings);
        }).RequireAuthorization();

        app.MapPut("/api/v1/agencies/{id:guid}", async (
            Guid id,
            AgencyProfileRequest request,
            ClaimsPrincipal user,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var agency = await sender.Send(
                new UpdateAgencyCommand(
                    id,
                    user.GetUserId(),
                    user.IsInRole(Roles.Admin),
                    request.Name,
                    request.Phone,
                    request.Email,
                    request.Bio,
                    request.Website,
                    request.Address,
                    request.RaionId),
                cancellationToken);
            return agency is null ? Results.NotFound() : Results.Ok(agency);
        }).RequireAuthorization();

        app.MapPost("/api/v1/agencies/{id:guid}/logo", async (
            Guid id,
            IFormFile file,
            ClaimsPrincipal user,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            await using var stream = file.OpenReadStream();
            using var buffer = new MemoryStream();
            await stream.CopyToAsync(buffer, cancellationToken);

            var agency = await sender.Send(
                new UploadAgencyLogoCommand(id, user.GetUserId(), user.IsInRole(Roles.Admin), buffer.ToArray()), cancellationToken);
            return agency is null ? Results.NotFound() : Results.Ok(agency);
        }).RequireAuthorization().DisableAntiforgery();

        // Its statistics over Moldovan days ?from=&to= (yyyy-MM-dd; default the last 30; at most 365) —
        // members (an Agent: their own listings) and admins.
        app.MapGet("/api/v1/agencies/{id:guid}/stats", async (
            Guid id, DateOnly? from, DateOnly? to, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
        {
            var stats = await sender.Send(new GetAgencyStatsQuery(id, user.GetUserId(), user.IsInRole(Roles.Admin), from, to), ct);
            return stats is null ? Results.NotFound() : Results.Ok(stats);
        }).RequireAuthorization();

        // --- CSV import: site admins only (importing an agency's listings is done by IMOVA, by hand) ---

        // The template for one property type: header + one example row (semicolon-separated, UTF-8 BOM).
        app.MapGet("/api/v1/agencies/{id:guid}/import/template", async (
            Guid id, PropertyType propertyType, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
        {
            var file = await sender.Send(new GetImportTemplateQuery(id, user.IsInRole(Roles.Admin), propertyType), ct);
            return file is null ? Results.NotFound() : Results.File(file.Content, file.ContentType, file.FileName);
        }).RequireAdmin();

        // The same columns described (kind, required, accepted values, example), for the import page's guide.
        app.MapGet("/api/v1/agencies/{id:guid}/import/columns", async (
            Guid id, PropertyType propertyType, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
        {
            var columns = await sender.Send(new GetImportColumnsQuery(id, user.IsInRole(Roles.Admin), propertyType), ct);
            return columns is null ? Results.NotFound() : Results.Ok(columns);
        }).RequireAdmin();

        // Upload a CSV (multipart "file", ≤ 5 MB): checked at once (header, size), then imported by the
        // Worker → 202 with the job to poll. A verified, active agency only; one import at a time (409).
        app.MapPost("/api/v1/agencies/{id:guid}/import", async (
            Guid id, IFormFile? file, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
        {
            var content = Array.Empty<byte>();
            if (file is not null)
            {
                await using var stream = file.OpenReadStream();
                using var buffer = new MemoryStream();
                await stream.CopyToAsync(buffer, ct);
                content = buffer.ToArray();
            }

            var job = await sender.Send(
                new UploadListingImportCommand(id, user.GetUserId(), user.IsInRole(Roles.Admin), file?.FileName ?? "import.csv", content), ct);
            return job is null ? Results.NotFound() : Results.Accepted($"/api/v1/agencies/{id}/import/{job.Id}", job);
        }).RequireAdmin().DisableAntiforgery();

        // The agency's imports, newest first (the latest 20).
        app.MapGet("/api/v1/agencies/{id:guid}/import", async (Guid id, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
        {
            var jobs = await sender.Send(new GetListingImportsQuery(id, user.IsInRole(Roles.Admin)), ct);
            return jobs is null ? Results.NotFound() : Results.Ok(jobs);
        }).RequireAdmin();

        // One import — polled while it runs (ProcessedRows of TotalRows).
        app.MapGet("/api/v1/agencies/{id:guid}/import/{jobId:guid}", async (
            Guid id, Guid jobId, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
        {
            var job = await sender.Send(new GetListingImportQuery(id, jobId, user.IsInRole(Roles.Admin)), ct);
            return job is null ? Results.NotFound() : Results.Ok(job);
        }).RequireAdmin();

        // Its rows in file order (?problems=true: only those with errors or warnings), paged.
        app.MapGet("/api/v1/agencies/{id:guid}/import/{jobId:guid}/rows", async (
            Guid id, Guid jobId, bool? problems, int? page, int? pageSize, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
        {
            var rows = await sender.Send(
                new GetListingImportRowsQuery(id, jobId, user.IsInRole(Roles.Admin), problems ?? false, page ?? 1, pageSize ?? 100), ct);
            return rows is null ? Results.NotFound() : Results.Ok(rows);
        }).RequireAdmin();

        // The problems as a CSV (codes + English text) — for scripts and spreadsheets.
        app.MapGet("/api/v1/agencies/{id:guid}/import/{jobId:guid}/report.csv", async (
            Guid id, Guid jobId, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
        {
            var rows = await sender.Send(
                new GetListingImportRowsQuery(id, jobId, user.IsInRole(Roles.Admin), OnlyProblems: true, Page: 1, PageSize: ListingImportJob.MaxRows), ct);
            return rows is null
                ? Results.NotFound()
                : Results.File(ListingImportDtos.ReportCsv(rows.Items), ImportTemplate.ContentType, $"imova-import-{jobId:N}-report.csv");
        }).RequireAdmin();

        // Hide the agency and all its listings from the public, or show them again — Owners/Admins.
        app.MapPost("/api/v1/agencies/{id:guid}/deactivate", (Guid id, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
            SetActiveAsync(id, active: false, user, sender, ct)).RequireAuthorization();

        app.MapPost("/api/v1/agencies/{id:guid}/reactivate", (Guid id, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
            SetActiveAsync(id, active: true, user, sender, ct)).RequireAuthorization();

        // Delete for good — an Owner or a site admin, with the agency's exact name; its listings become
        // their authors' private listings.
        app.MapDelete("/api/v1/agencies/{id:guid}", async (
            Guid id,
            [FromBody] DeleteAgencyRequest request,
            ClaimsPrincipal user,
            ISender sender,
            CancellationToken ct) =>
            await sender.Send(new DeleteAgencyCommand(id, user.GetUserId(), user.IsInRole(Roles.Admin), request.ConfirmName), ct)
                ? Results.NoContent()
                : Results.NotFound()).RequireAuthorization();

        // --- Site admins ---

        var admin = app.MapGroup("/api/v1/admin/agencies").RequireAdmin();

        admin.MapGet("", async (string? q, bool? verified, int? page, int? pageSize, ISender sender, CancellationToken ct) =>
            Results.Ok(await sender.Send(
                new GetAdminAgenciesQuery(q, verified, page ?? 1, pageSize ?? GetAdminAgenciesQuery.DefaultPageSize), ct)));

        admin.MapPost("/{id:guid}/verify", (Guid id, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
            SetVerifiedAsync(id, verified: true, user, sender, ct));

        admin.MapPost("/{id:guid}/unverify", (Guid id, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
            SetVerifiedAsync(id, verified: false, user, sender, ct));

        // Founding partners: first in the directory, with a badge (audited).
        admin.MapPost("/{id:guid}/founding-partner", (Guid id, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
            SetFoundingPartnerAsync(id, foundingPartner: true, user, sender, ct));

        admin.MapPost("/{id:guid}/not-founding-partner", (Guid id, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
            SetFoundingPartnerAsync(id, foundingPartner: false, user, sender, ct));

        // Delete for good, with its exact name and a reason (emailed to the members, audited). Same
        // removal as an Owner's delete: its listings become their authors' private listings.
        admin.MapDelete("/{id:guid}", async (
            Guid id,
            [FromBody] AdminDeleteAgencyRequest request,
            ClaimsPrincipal user,
            HttpContext httpContext,
            ISender sender,
            CancellationToken ct) =>
            await sender.Send(
                new AdminDeleteAgencyCommand(
                    id, user.GetUserId(), request.ConfirmName, request.Reason, httpContext.Connection.RemoteIpAddress?.ToString()),
                ct)
                ? Results.NoContent()
                : Results.NotFound());

        app.MapDelete("/api/v1/agencies/{id:guid}/logo", async (
            Guid id,
            ClaimsPrincipal user,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var agency = await sender.Send(new RemoveAgencyLogoCommand(id, user.GetUserId(), user.IsInRole(Roles.Admin)), cancellationToken);
            return agency is null ? Results.NotFound() : Results.Ok(agency);
        }).RequireAuthorization();
    }

    private static async Task<IResult> SetActiveAsync(Guid id, bool active, ClaimsPrincipal user, ISender sender, CancellationToken ct)
    {
        var agency = await sender.Send(new SetAgencyActiveCommand(id, user.GetUserId(), user.IsInRole(Roles.Admin), active), ct);
        return agency is null ? Results.NotFound() : Results.Ok(agency);
    }

    private static async Task<IResult> SetVerifiedAsync(Guid id, bool verified, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
        await sender.Send(new SetAgencyVerifiedCommand(id, user.GetUserId(), verified), ct) ? Results.NoContent() : Results.NotFound();

    private static async Task<IResult> SetFoundingPartnerAsync(
        Guid id, bool foundingPartner, ClaimsPrincipal user, ISender sender, CancellationToken ct) =>
        await sender.Send(new SetAgencyFoundingPartnerCommand(id, user.GetUserId(), foundingPartner), ct)
            ? Results.NoContent()
            : Results.NotFound();
}
