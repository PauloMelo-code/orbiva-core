export type OrbivaAdminWorkspaceDto = {
  id: string;
  displayName: string | null;
  subdomain: string;
  customDomain: string | null;
  isCustomDomainEnabled: boolean;
  isPublicInviteLinkEnabled: boolean;
  activationStatus: string;
  memberCount: number;
  createdAt: string;
};
