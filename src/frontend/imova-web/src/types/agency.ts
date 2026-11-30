import type { Listing } from "@/types/listing";

export type AgencyRole = "Owner" | "Admin" | "Agent";

export type InvitationStatus = "Pending" | "Accepted" | "Declined" | "Revoked" | "Expired";

// An agency's profile (GET /api/v1/agencies/by-slug/{slug}). `phone` only for its members and admins;
// everyone else gets its shape (phonePrefix + phoneHiddenDigits) and asks for the number itself.
// logoUrl: 512 px square, logoThumbnailUrl: 128 px. myRole: the caller's role, null for a non-member.
export type Agency = {
  id: string;
  slug: string;
  name: string;
  logoUrl: string | null;
  logoThumbnailUrl: string | null;
  bio: string | null;
  phone: string | null;
  phonePrefix: string | null;
  phoneHiddenDigits: number | null;
  email: string;
  website: string | null;
  address: string | null;
  raionId: string | null;
  raionName: string | null;
  isVerified: boolean;
  verifiedAt: string | null;
  status: "Active" | "Deactivated";
  createdAt: string;
  memberCount: number;
  activeListingCount: number;
  myRole: AgencyRole | null;
  // One of IMOVA's first partner agencies: first in the directory, "Partener fondator" badge.
  isFoundingPartner: boolean;
};

// An agency in the public directory (GET /api/v1/agencies).
export type AgencyCard = {
  id: string;
  slug: string;
  name: string;
  logoThumbnailUrl: string | null;
  isVerified: boolean;
  raionName: string | null;
  activeListingCount: number;
  isFoundingPartner: boolean;
};

export type AgencyDirectoryPage = { items: AgencyCard[]; page: number; pageSize: number; totalCount: number };

// An agency the signed-in user belongs to (GET /api/v1/users/me/agencies). logoThumbnailUrl: 128 px.
export type MyAgency = {
  id: string;
  name: string;
  slug: string;
  logoThumbnailUrl: string | null;
  isVerified: boolean;
  status: "Active" | "Deactivated";
  role: AgencyRole;
};

// A member as the agency's other members see them (GET /api/v1/agencies/{id}/members). listingCount:
// the listings they wrote under the agency — what would be handed on if they left.
export type AgencyMember = {
  userId: string;
  name: string;
  email: string;
  pictureUrl: string | null;
  role: AgencyRole;
  joinedAt: string;
  listingCount: number;
};

// One page of the agency's management list (GET /api/v1/agencies/{id}/listings): the group shown,
// and every group's count + whether something in it waits on the owner (after the search).
export type AgencyListingGroupSummary = { count: number; needsAttention: boolean };

export type AgencyListingsPage = {
  items: Listing[];
  group: "Active" | "Unpublished" | "Ended";
  page: number;
  pageSize: number;
  totalCount: number;
  active: AgencyListingGroupSummary;
  unpublished: AgencyListingGroupSummary;
  ended: AgencyListingGroupSummary;
};

// An agency in the admins' list (GET /api/v1/admin/agencies). ownerName/ownerEmail: its
// longest-standing Owner.
export type AdminAgency = {
  id: string;
  slug: string;
  name: string;
  logoThumbnailUrl: string | null;
  isVerified: boolean;
  verifiedAt: string | null;
  status: "Active" | "Deactivated";
  raionName: string | null;
  memberCount: number;
  activeListingCount: number;
  createdAt: string;
  ownerName: string | null;
  ownerEmail: string | null;
  isFoundingPartner: boolean;
};

// GET /api/v1/agencies/{id}/stats — contacts = listing phone reveals + agency-page reveals + messages.
export type AgencyStatsTotals = {
  contacts: number;
  views: number;
  listingPhoneReveals: number;
  agencyPhoneReveals: number;
  messages: number;
  favorites: number;
};

export type AgencyStats = {
  from: string;
  to: string;
  totals: AgencyStatsTotals;
  previous: AgencyStatsTotals;
  daily: { day: string; views: number; contacts: number }[];
  topListings: {
    listingId: string;
    number: number;
    title: string;
    status: string;
    thumbnailUrl: string | null;
    views: number;
    phoneReveals: number;
    messages: number;
    favorites: number;
  }[];
  needsAttention: {
    listingId: string;
    number: number;
    title: string;
    reason: "FewPhotos" | "NoContacts" | "ExpiringSoon";
    views: number;
    expiresAt: string | null;
  }[];
};

// GET /api/v1/agencies/{id}/import/columns?propertyType= — one column of the CSV import, from the
// backend's own definition (ImportColumns).
export type ImportColumn = {
  name: string;
  kind: "Text" | "Integer" | "Decimal" | "YesNo" | "Choice" | "Date" | "List";
  requirement: "Required" | "Conditional" | "Optional";
  scope: "Both" | "Rent";
  choices: string[] | null;
  maxLength: number | null;
  example: string | null;
};

// GET /api/v1/agencies/{id}/import[/{jobId}] — one CSV import. failureCode (import.*): why a Failed
// import failed as a whole. notInFileCount: the agency's live listings with an external_ref the file
// didn't mention (nothing was done to them).
export type ListingImportJob = {
  id: string;
  fileName: string;
  status: "Pending" | "Processing" | "Completed" | "Failed";
  totalRows: number;
  processedRows: number;
  createdCount: number;
  updatedCount: number;
  failedCount: number;
  warningCount: number;
  notInFileCount: number;
  failureCode: string | null;
  uploadedByName: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  fileAvailable: boolean;
};

export type ListingImportProblem = {
  severity: "Error" | "Warning";
  column: string | null;
  code: string;
  params: Record<string, string> | null;
  message: string;
};

export type ListingImportRow = {
  rowNumber: number;
  externalRef: string | null;
  outcome: "Created" | "Updated" | "Failed";
  listingId: string | null;
  problems: ListingImportProblem[];
};

export type ListingImportRowsPage = { items: ListingImportRow[]; page: number; pageSize: number; totalCount: number };

export type AdminAgenciesPage = { items: AdminAgency[]; page: number; pageSize: number; totalCount: number };

// An open invitation as the agency's Owners/Admins see it (GET /api/v1/agencies/{id}/invitations).
// emailFailedAt: its latest email couldn't be sent — resend it.
export type AgencyInvitation = {
  id: string;
  email: string;
  role: AgencyRole;
  status: "Pending" | "Expired";
  lastSentAt: string;
  expiresAt: string;
  invitedByName: string | null;
  emailFailedAt: string | null;
};

// An invitation as its recipient sees it (GET /api/v1/invitations/{token}).
export type Invitation = {
  id: string;
  agencyId: string;
  agencyName: string;
  agencySlug: string;
  agencyLogoUrl: string | null;
  agencyIsVerified: boolean;
  // False while the agency is deactivated: it can still be joined, but isn't public for now.
  agencyIsActive: boolean;
  role: AgencyRole;
  invitedByName: string | null;
  email: string;
  status: InvitationStatus;
  expiresAt: string;
};
