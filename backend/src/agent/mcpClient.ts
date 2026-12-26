
import {
  Client,
  StreamableHTTPClientTransport
} from "@modelcontextprotocol/client";

export async function connectUserMcpClient(accessToken: string) {
  if (!accessToken) {
    throw new Error("Authentication token is required.");
  }

  const mcpUrl =
    process.env.MCP_SERVER_URL || "http://localhost:5000/mcp";

  const client = new Client({
    name: "twiggy-genie-agent",
    version: "1.0.0"
  });

  const transport = new StreamableHTTPClientTransport(
    new URL(mcpUrl),
    {
      requestInit: {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    }
  );

  try {
    await client.connect(transport);
    return client;
  } catch (error) {
    await client.close().catch(() => {});
    throw error;
  }
}
