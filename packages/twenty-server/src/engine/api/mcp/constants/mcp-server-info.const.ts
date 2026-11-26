import { getOrbivaProductName } from 'src/engine/core-modules/orbiva/branding/utils/get-orbiva-product-name.util';

export const MCP_SERVER_INFO = {
  get name() {
    return `${getOrbivaProductName()} MCP Server`;
  },
  version: '0.1.0',
};
