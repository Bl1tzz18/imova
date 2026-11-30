using Imova.Application.Features.Listings.GetListingPlaces;
using MediatR;

namespace Imova.Api.Features.Listings.GetListingPlaces;

public static class GetListingPlacesEndpoint
{
    // Public: how many Active listings each place has (the home page's map).
    public static void MapGetListingPlaces(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/listings/places", async (ISender sender, CancellationToken cancellationToken) =>
            Results.Ok(await sender.Send(new GetListingPlacesQuery(), cancellationToken)));
    }
}
