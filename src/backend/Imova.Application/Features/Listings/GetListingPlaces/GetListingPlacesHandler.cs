using Imova.Application.Common.Interfaces;
using Imova.Contracts.Listings;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace Imova.Application.Features.Listings.GetListingPlaces;

// One small row per public listing (raion, locality, coordinates), grouped in memory, then the
// names of just the places found.
public class GetListingPlacesHandler(IApplicationDbContext dbContext)
    : IRequestHandler<GetListingPlacesQuery, IReadOnlyList<ListingPlaceDto>>
{
    public async Task<IReadOnlyList<ListingPlaceDto>> Handle(GetListingPlacesQuery request, CancellationToken cancellationToken)
    {
        var locations = await (
                from listing in dbContext.Listings.AsNoTracking().WherePublic(dbContext)
                join property in dbContext.Properties.AsNoTracking() on listing.PropertyId equals property.Id
                join location in dbContext.PropertyLocations.AsNoTracking() on property.LocationId equals location.Id
                select new ListingPlaces.Location(location.RaionId, location.LocalitateId, location.Latitude, location.Longitude))
            .ToListAsync(cancellationToken);

        var raionIds = locations.Select(l => l.RaionId).Distinct().ToList();
        var raions = await dbContext.Raioane.AsNoTracking()
            .Where(r => raionIds.Contains(r.Id))
            .ToDictionaryAsync(r => r.Id, r => (r.Code, new ListingPlaces.Name(r.NameRo, r.NameRu)), cancellationToken);

        var localitateIds = locations.Where(l => l.LocalitateId is not null).Select(l => l.LocalitateId!.Value).Distinct().ToList();
        var localities = await dbContext.Localitati.AsNoTracking()
            .Where(l => localitateIds.Contains(l.Id))
            .ToDictionaryAsync(l => l.Id, l => new ListingPlaces.Name(l.NameRo, l.NameRu), cancellationToken);

        return ListingPlaces.Group(locations, raions, localities);
    }
}
