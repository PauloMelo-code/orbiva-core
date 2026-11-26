export type OrbivaWorkspaceCreatedDto = {
  workspaceId: string;
  subdomainUrl: string;
  ownerUserId: string;
  ownerCreated: boolean;
  passwordSetupUrl: string | null;
  supportUserId: string | null;
};
