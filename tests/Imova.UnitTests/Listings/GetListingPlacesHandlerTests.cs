using Imova.Application.Features.Listings.GetListingPlaces;
using Imova.Domain.Listings;
using Imova.Domain.Locations;
using Imova.Domain.Properties;
using Imova.Infrastructure;
using Imova.UnitTests.TestSupport;

namespace Imova.UnitTests.Listings;

public class GetListingPlacesHandlerTests
{
    private readonly ImovaDbContext _dbContext = TestDbContextFactory.Create();
    private readonly Guid _publisherId;
    private readonly Raion _chisinau = Raion.Create(Guid.NewGuid(), "0100", "Chișinău", "Кишинэу", LocalityLabel.Sector);
    private readonly Raion _cahul = Raion.Create(Guid.NewGuid(), "1700", "Cahul", "Кагул", LocalityLabel.Localitate);
    private readonly Localitate _cahulTown;

    public GetListingPlacesHandlerTests()
    {
        _publisherId = ListingTestData.AddIndividualPublisher(_dbContext).Id;
        _cahulTown = Localitate.Create(Guid.NewGuid(), _cahul.Id, null, "1701", "Cahul", "Кагул");
        _dbContext.Raioane.AddRange(_chisinau, _cahul);
        _dbContext.Localitati.Add(_cahulTown);
    }

    private Listing AddListing(Raion raion, Localitate? localitate, ListingStatus status = ListingStatus.Active)
    {
        var location = PropertyLocation.Create(
            "Moldova", raion.Id, raion.NameRo, localitate?.Id, localitate?.NameRo, null, null, 46.9, 28.2);
        var property = Property.Create(
            PropertyType.Apartment, 54m, 2005, null, location.Id, ListingTestData.TwoRoomApartment, null, null);
        _dbContext.PropertyLocations.Add(location);
        _dbContext.Properties.Add(property);
        return ListingTestData.AddListing(_dbContext, _publisherId, propertyId: property.Id).MoveTo(status);
    }

    private async Task<IReadOnlyList<Contracts.Listings.ListingPlaceDto>> PlacesAsync()
    {
        await _dbContext.SaveChangesAsync(CancellationToken.None);
        return await new GetListingPlacesHandler(_dbContext).Handle(new GetListingPlacesQuery(), CancellationToken.None);
    }

    [Fact]
    public async Task Handle_CountsActiveListingsPerPlace()
    {
        AddListing(_chisinau, null);
        AddListing(_chisinau, null);
        AddListing(_cahul, _cahulTown);
        AddListing(_cahul, _cahulTown, ListingStatus.PendingReview);
        AddListing(_cahul, _cahulTown, ListingStatus.Archived);

        var places = await PlacesAsync();

        Assert.Equal(
            [(ListingPlaces.RaionKind, _chisinau.Id, "Chișinău", "Кишинэу", 2), (ListingPlaces.LocalitateKind, _cahulTown.Id, "Cahul", "Кагул", 1)],
            places.Select(p => (p.Kind, p.Id, p.NameRo, p.NameRu, p.Count)));
        Assert.Equal(_cahul.Id, places[1].RaionId);
    }

    [Fact]
    public async Task Handle_IsEmptyWithoutActiveListings()
    {
        AddListing(_chisinau, null, ListingStatus.Draft);

        Assert.Empty(await PlacesAsync());
    }
}
