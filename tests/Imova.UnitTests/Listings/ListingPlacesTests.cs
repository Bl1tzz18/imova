using Imova.Application.Features.Listings.GetListingPlaces;
using static Imova.Application.Features.Listings.GetListingPlaces.ListingPlaces;

namespace Imova.UnitTests.Listings;

public class ListingPlacesTests
{
    private static readonly Guid Chisinau = Guid.NewGuid();
    private static readonly Guid Orhei = Guid.NewGuid();
    private static readonly Guid Durlesti = Guid.NewGuid();
    private static readonly Guid OrheiTown = Guid.NewGuid();
    private static readonly Guid Peresecina = Guid.NewGuid();

    private static readonly Dictionary<Guid, (string Code, Name Name)> Raions = new()
    {
        [Chisinau] = ("0100", new Name("Chișinău", "Кишинэу")),
        [Orhei] = ("6400", new Name("Orhei", "Орхей")),
    };

    private static readonly Dictionary<Guid, Name> Localities = new()
    {
        [Durlesti] = new Name("Durlești", "Дурлешть"),
        [OrheiTown] = new Name("Orhei", "Орхей"),
        [Peresecina] = new Name("Peresecina", "Пересечина"),
    };

    [Theory]
    [InlineData("0100", true)]
    [InlineData("0300", true)]
    [InlineData("0500", true)]
    [InlineData("1000", false)]
    [InlineData("6400", false)]
    public void IsMunicipality_IsTheCuatmCodesUnder1000(string code, bool expected) =>
        Assert.Equal(expected, IsMunicipality(code));

    [Fact]
    public void Group_CountsAMunicipalityAsAWholeWithItsSuburbs()
    {
        var places = Group(
            [new(Chisinau, null, 47.0, 28.8), new(Chisinau, Durlesti, 47.02, 28.76), new(Chisinau, null, 47.04, 28.84)],
            Raions,
            Localities);

        var place = Assert.Single(places);
        Assert.Equal((RaionKind, Chisinau, Chisinau, "Chișinău", "Кишинэу", 3), (place.Kind, place.Id, place.RaionId, place.NameRo, place.NameRu, place.Count));
        Assert.Equal(47.02, place.Latitude!.Value, 6);
        Assert.Equal(28.8, place.Longitude!.Value, 6);
    }

    [Fact]
    public void Group_SplitsOtherRaionsByLocality()
    {
        var places = Group(
            [new(Orhei, OrheiTown, 47.38, 28.82), new(Orhei, OrheiTown, 47.38, 28.82), new(Orhei, Peresecina, 47.25, 28.77)],
            Raions,
            Localities);

        Assert.Equal(
            [(LocalitateKind, OrheiTown, Orhei, 2), (LocalitateKind, Peresecina, Orhei, 1)],
            places.Select(p => (p.Kind, p.Id, p.RaionId, p.Count)));
    }

    [Fact]
    public void Group_PutsAListingWithoutALocalityUnderItsRaion()
    {
        var place = Assert.Single(Group([new(Orhei, null, null, null)], Raions, Localities));

        Assert.Equal((RaionKind, Orhei, "Orhei"), (place.Kind, place.Id, place.NameRo));
    }

    [Fact]
    public void Group_PlacesOnlyByListingsWithCoordinates()
    {
        var some = Group([new(Orhei, OrheiTown, null, null), new(Orhei, OrheiTown, 47.4, 28.8)], Raions, Localities).Single();
        var none = Group([new(Orhei, Peresecina, null, null)], Raions, Localities).Single();

        Assert.Equal((2, 47.4, 28.8), (some.Count, some.Latitude!.Value, some.Longitude!.Value));
        Assert.Null(none.Latitude);
        Assert.Null(none.Longitude);
    }

    [Fact]
    public void Group_SortsBusiestFirstThenByName()
    {
        var places = Group(
            [new(Orhei, Peresecina, null, null), new(Orhei, OrheiTown, null, null), new(Chisinau, null, null, null), new(Chisinau, null, null, null)],
            Raions,
            Localities);

        Assert.Equal(["Chișinău", "Orhei", "Peresecina"], places.Select(p => p.NameRo));
    }

    [Fact]
    public void Group_LeavesOutAPlaceWhoseNameIsUnknown()
    {
        Assert.Empty(Group([new(Guid.NewGuid(), null, 47, 28), new(Orhei, Guid.NewGuid(), 47, 28)], Raions, Localities));
    }
}
