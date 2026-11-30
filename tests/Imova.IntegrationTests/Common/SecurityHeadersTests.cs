using System.Net;
using Imova.Api.Common;
using Imova.IntegrationTests.TestSupport;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Imova.IntegrationTests.Common;

// Every API response carries the security headers — also the ones the exception handler writes
// (it clears a failed response's headers first) and the ones refused before any endpoint runs.
// Kestrel's Server header can't be checked here: the test server isn't Kestrel.
public class SecurityHeadersTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public SecurityHeadersTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory.WithWebHostBuilder(builder =>
            builder.UseSetting("ConnectionStrings:Default", ListingApi.ConnectionString));
    }

    public static TheoryData<string, HttpStatusCode> Responses => new()
    {
        { "/health", HttpStatusCode.OK },
        // Refused by authentication, before any endpoint code.
        { "/api/v1/users/me/listings", HttpStatusCode.Unauthorized },
        // Written by the exception handler.
        { $"/api/v1/listings/{Guid.NewGuid()}", HttpStatusCode.NotFound },
    };

    [Theory]
    [MemberData(nameof(Responses))]
    public async Task EveryResponse_CarriesTheSecurityHeaders(string path, HttpStatusCode expectedStatus)
    {
        var response = await _factory.CreateClient().GetAsync(path);

        Assert.Equal(expectedStatus, response.StatusCode);
        foreach (var (name, value) in SecurityHeaders.Values)
        {
            Assert.True(response.Headers.TryGetValues(name, out var values), $"{name} missing on {path}");
            Assert.Equal(value, Assert.Single(values));
        }
    }

    [Fact]
    public void ThePolicyForbidsEverything_TheApiServesNoPages()
    {
        Assert.Equal("default-src 'none'; frame-ancestors 'none'", SecurityHeaders.Values["Content-Security-Policy"]);
        Assert.Equal("nosniff", SecurityHeaders.Values["X-Content-Type-Options"]);
    }
}
