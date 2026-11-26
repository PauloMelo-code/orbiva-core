import { type OrbivaLink, resolveOrbivaLinkUrl } from 'twenty-shared/orbiva';

import { getOrbivaBrandOrNull } from '@/orbiva/brand/utils/getOrbivaBrand';

// null means the link must be hidden.
export const getOrbivaLinkUrl = (
  link: OrbivaLink,
  upstreamUrl: string | null,
): string | null =>
  resolveOrbivaLinkUrl(getOrbivaBrandOrNull(), link, upstreamUrl);
