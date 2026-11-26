// Messages that name Twenty on purpose, so they keep the name after rebranding:
// the MCP server the user installs is registered as "Twenty", the official ChatGPT app
// and Twenty Cloud are Twenty's own products, the DPA is signed by Twenty, the
// Organization key installs Twenty, apps target the Twenty server version, and the
// e-mail footer texts describe Twenty's own sites. Ids are lingui ids (e-mails use
// explicit ids, which are the English text).
export const ORBIVA_KEEP_TWENTY_MESSAGE_IDS: ReadonlySet<string> = new Set([
  // twenty-front: MCP setup page
  'rkbqAv', // Access your Twenty workspace through MCP
  'FKGcEL', // Add the Twenty MCP server as a remote context server in Zed.
  'iA2nHX', // Add the Twenty MCP server from Augment Code settings.
  'l+NzAk', // Add the Twenty MCP server from Raycast's MCP commands or settings.
  'j6G/yI', // Add the Twenty MCP server in Gemini CLI settings.
  '/OyhlM', // Add the Twenty MCP server to your LibreChat configuration file.
  'K0DXoj', // Add the Twenty remote server with LM Studio's install link.
  '4D/zWv', // Add Twenty as a Streamable HTTP extension in Goose.
  'g1/8jH', // Configure the Twenty MCP server manually in Cascade.
  'XiyvRh', // Configure the Twenty MCP server manually in Cline.
  'n0vVgf', // Open Claude with the Twenty connector name and MCP URL prefilled.
  '+n2jpB', // Open Cursor's MCP installer with the Twenty remote server config.
  'q170S2', // Open Replit with the Twenty remote server config.
  'sBd/cl', // Open Twenty's official ChatGPT integration for your workspace.
  // twenty-front: Twenty's own products and legal documents
  'UXtQTZ', // Twenty Cloud
  'Ya1wb4', // The PDF is pre-signed by Twenty and executed with your legal entity...
  '1WZTTl', // One subscription provides one Organization key ... install Twenty on a second server...
  // twenty-server
  'zISk4k', // This app requires a newer version of the Twenty server...
  // twenty-emails (explicit ids)
  'Twenty.com, Public Benefit Corporation',
  "Visit Twenty's developer documentation",
  "Visit Twenty's GitHub repository",
  "Read Twenty's user guide",
  "Visit Twenty's website",
]);
