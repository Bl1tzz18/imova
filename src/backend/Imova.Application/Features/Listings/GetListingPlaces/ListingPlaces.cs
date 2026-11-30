using Imova.Contracts.Listings;

namespace Imova.Application.Features.Listings.GetListingPlaces;

// Groups listing locations into the places people name a home by: a municipality as a whole
// (Chișinău with Durlești, Codru, …; Bălți with Elizaveta; Bender), otherwise the town or village.
// A listing outside a municipality with no locality picked counts under its raion. Pure.
public static class ListingPlaces
{
    public const string RaionKind = "raion";
    public const string LocalitateKind = "localitate";

    public record Location(Guid RaionId, Guid? LocalitateId, double? Latitude, double? Longitude);

    public record Name(string Ro, string? Ru);

    // CUATM codes the municipalities' top-level units 0100, 0300, 0500 — every other raion starts
    // from 1000.
    public static bool IsMunicipality(string raionCode) => raionCode.StartsWith('0');

    public static IReadOnlyList<ListingPlaceDto> Group(
        IEnumerable<Location> locations,
        IReadOnlyDictionary<Guid, (string Code, Name Name)> raions,
        IReadOnlyDictionary<Guid, Name> localities)
    {
        var places = new List<ListingPlaceDto>();
        foreach (var group in locations.GroupBy(l => KeyOf(l, raions)))
        {
            var (kind, id, raionId) = group.Key;
            Name? name = kind == LocalitateKind
                ? localities.GetValueOrDefault(id)
                : raions.TryGetValue(id, out var raion) ? raion.Name : null;
            if (name is null) continue;

            var placed = group.Where(l => l.Latitude is not null && l.Longitude is not null).ToList();
            places.Add(new ListingPlaceDto(
                kind,
                id,
                raionId,
                name.Ro,
                name.Ru,
                group.Count(),
                placed.Count > 0 ? placed.Average(l => l.Latitude!.Value) : null,
                placed.Count > 0 ? placed.Average(l => l.Longitude!.Value) : null));
        }

        return places
            .OrderByDescending(p => p.Count)
            .ThenBy(p => p.NameRo, StringComparer.InvariantCulture)
            .ToList();
    }

    private static (string Kind, Guid Id, Guid RaionId) KeyOf(Location location, IReadOnlyDictionary<Guid, (string Code, Name Name)> raions)
    {
        var municipality = raions.TryGetValue(location.RaionId, out var raion) && IsMunicipality(raion.Code);
        return !municipality && location.LocalitateId is { } localitateId
            ? (LocalitateKind, localitateId, location.RaionId)
            : (RaionKind, location.RaionId, location.RaionId);
    }
}
