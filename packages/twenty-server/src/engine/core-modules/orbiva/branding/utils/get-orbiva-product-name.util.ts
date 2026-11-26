// For code without DI (constants, pure helpers). OrbivaProductBrandService exports the configured
// name to the environment at boot; before that (unit tests) the upstream name is kept.
export const getOrbivaProductName = (): string =>
  process.env.ORBIVA_PRODUCT_NAME?.trim() || 'Twenty';

export const buildOrbivaTotpIssuer = (
  workspaceDisplayName: string | null | undefined,
): string =>
  `${getOrbivaProductName()}${workspaceDisplayName ? ` - ${workspaceDisplayName}` : ''}`;
