# orbiva-core

Fork of [Twenty](https://github.com/twentyhq/twenty) used as the core of Orbiva.
Licensed under the same terms as upstream (AGPLv3, see `LICENSE`).

- Upstream base: tag `twenty/v2.63.0`
- Branch: `orbiva/main`
- Policy: stay as close to upstream as possible. Product code lives outside this repository
  (Twenty Apps and external services that use the published API).

## Changes to upstream code

| # | Change | File |
|---|---|---|
| 1 | Removed the self-hosted limit of 5 workspaces (authorized by Twenty; see ADR 002 in the Orbiva repository) | `packages/twenty-server/src/engine/core-modules/auth/constants/max-workspaces-without-organization-key.constant.ts` |

Every change must also be listed in `orbiva/check-patches.sh`, which fails when one is missing
(for example after an upstream merge):

```bash
bash orbiva/check-patches.sh
```

## Building the image

```bash
bash orbiva/build-image.sh 2.63.0-orbiva.1
```

The tag is required and must start with the upstream version of the checked-out source.
Bump the `orbiva.N` suffix on every change to this fork; never rebuild over a tag in use.
