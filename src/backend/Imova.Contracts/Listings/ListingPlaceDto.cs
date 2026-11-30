namespace Imova.Contracts.Listings;

// One place on the home page's map of Moldova: a municipality (Chișinău, Bălți, Bender — Kind
// "raion", Id = RaionId, its suburbs included) or any other town or village (Kind "localitate").
// Count = Active listings there; Latitude/Longitude = where those with coordinates are, on average
// (null when none has any). The web app picks NameRu for Russian, NameRo otherwise.
public record ListingPlaceDto(
    string Kind,
    Guid Id,
    Guid RaionId,
    string NameRo,
    string? NameRu,
    int Count,
    double? Latitude,
    double? Longitude);
