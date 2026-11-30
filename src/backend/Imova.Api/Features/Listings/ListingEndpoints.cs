using Imova.Api.Features.Listings.CreateListing;
using Imova.Api.Features.Listings.DeleteListing;
using Imova.Api.Features.Listings.GetListingById;
using Imova.Api.Features.Listings.GetListingPlaces;
using Imova.Api.Features.Listings.GetMyListings;
using Imova.Api.Features.Listings.GetPendingReviewListings;
using Imova.Api.Features.Listings.GetSimilarListings;
using Imova.Api.Features.Listings.ListingVisitors;
using Imova.Api.Features.Listings.RejectListing;
using Imova.Api.Features.Listings.ReportListing;
using Imova.Api.Features.Listings.SearchListings;
using Imova.Api.Features.Listings.SuspendListing;
using Imova.Api.Features.Listings.Transitions;
using Imova.Api.Features.Listings.UpdateListing;

namespace Imova.Api.Features.Listings;

public static class ListingEndpoints
{
    public static void MapListingEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapSearchListings();
        app.MapGetListingPlaces();
        app.MapGetListingById();
        app.MapGetSimilarListings();
        app.MapListingVisitorEndpoints();
        app.MapGetMyListings();
        app.MapCreateListing();
        app.MapUpdateListing();
        app.MapDeleteListing();

        // Lifecycle — see Listing.SubmitForReview/Approve/Reject/Suspend/Reinstate/Archive/Publish/...
        app.MapListingTransitions();
        app.MapRejectListing();
        app.MapSuspendListing();
        app.MapGetPendingReviewListings();
        app.MapReportListing();
    }
}
