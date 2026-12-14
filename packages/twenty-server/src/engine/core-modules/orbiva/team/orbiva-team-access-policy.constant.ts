import { type AccessPolicy } from 'src/engine/guards/types/access-policy.type';

// A person: their own session (also when the agency impersonates them) or an app acting on
// their behalf. Never an API key, an OAuth client, an app without a user or an agent.
export const ORBIVA_TEAM_ACCESS_POLICY: AccessPolicy = {
  authPrincipals: {
    userSession: {
      standard: true,
      impersonated: true,
      playground: false,
      workspaceAgnostic: false,
    },
    apiKey: false,
    oauthClient: false,
    application: { withUser: true, withoutUser: false },
  },
  requiredPermissionFlags: [],
};
