# Dev-only image for running twenty-server unit specs without a local Node 26 toolchain.
# Build: bash orbiva/test.sh --build     Run one spec: bash orbiva/test.sh <path/to/file.spec.ts>
FROM orbiva-core-dev:server-deps

COPY ./jest.preset.js /app/
COPY ./packages/twenty-emails /app/packages/twenty-emails
COPY ./packages/twenty-shared /app/packages/twenty-shared
COPY ./packages/twenty-client-sdk /app/packages/twenty-client-sdk
COPY ./packages/twenty-server /app/packages/twenty-server

ENV THREADS_WORKER_INIT_TIMEOUT=120000

# Same preparation the production build does, minus the server build itself.
RUN npx nx run twenty-server:lingui:extract && \
    npx nx run twenty-server:lingui:compile && \
    npx nx run twenty-emails:lingui:extract && \
    npx nx run twenty-emails:lingui:compile
