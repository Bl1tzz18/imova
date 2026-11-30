using System.Net;
using System.Net.Http.Json;
using Imova.Application.Features.Listings.GetListingPlaces;
using Imova.Contracts.Listings;
using Imova.Contracts.Locations;
using Imova.IntegrationTests.TestSupport;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Imova.IntegrationTests.Listings;

// GET /api/v1/listings/places — the home page's map. Works in a locality picked at random (not in
// the first raioane, which other tests' listings default to), so only this test's listings are there.
// Never in Bălți or Bender: a municipality counts as one place, not per locality (ListingPlaces).
public class ListingPlacesTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory = ListingApi.Configure(factory);

    [Fact]
    public async Task CountsOnlyActiveListings_ByLocality_ForAnonymousCallers()
    {
        var (owner, _) = await ListingApi.RegisterAsync(_factory);
        var admin = await ListingApi.RegisterAdminAsync(_factory);
        var anonymous = _factory.CreateClient();

        var raioane = (await anonymous.GetFromJsonAsync<List<RaionDto>>("/api/v1/locations/raioane"))!
            .Where(r => r.LocalityLabel == "Localitate" && !ListingPlaces.IsMunicipality(r.Code)).Skip(2).ToList();
        var raion = raioane[Random.Shared.Next(raioane.Count)];
        var localitati = (await anonymous.GetFromJsonAsync<List<LocalitateDto>>($"/api/v1/locations/raioane/{raion.Id}/localitati"))!;
        var localitate = localitati[Random.Shared.Next(localitati.Count)];

        var created = new List<Guid>();
        try
        {
            foreach (var approve in new[] { true, false })
            {
                var body = await ListingApi.ValidBodyAsync(owner);
                body["raionId"] = raion.Id;
                body["localitateId"] = localitate.Id;
                var response = await owner.PostAsJsonAsync("/api/v1/listings", body);
                Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
                var id = (await response.Content.ReadFromJsonAsync<ListingDto>())!.Id;
                created.Add(id);
                if (approve)
                {
                    (await admin.PostAsync($"/api/v1/listings/{id}/approve", null)).EnsureSuccessStatusCode();
                }
            }

            var places = await anonymous.GetAsync("/api/v1/listings/places");
            Assert.Equal(HttpStatusCode.OK, places.StatusCode);
            var place = Assert.Single((await places.Content.ReadFromJsonAsync<List<ListingPlaceDto>>())!, p => p.Id == localitate.Id);
            Assert.Equal(("localitate", raion.Id, localitate.NameRo, 1), (place.Kind, place.RaionId, place.NameRo, place.Count));
        }
        finally
        {
            foreach (var id in created)
            {
                await owner.DeleteAsync($"/api/v1/listings/{id}");
            }
        }
    }
}
