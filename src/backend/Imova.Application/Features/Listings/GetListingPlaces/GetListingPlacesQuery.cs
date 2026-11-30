using Imova.Contracts.Listings;
using MediatR;

namespace Imova.Application.Features.Listings.GetListingPlaces;

// Where the site's Active listings are, by place (see ListingPlaces), busiest first — the home
// page's map, which used to load every listing just to count them.
public record GetListingPlacesQuery : IRequest<IReadOnlyList<ListingPlaceDto>>;
