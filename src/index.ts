#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";

// Types for imgflip API
interface MemeTemplate {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
  box_count: number;
}

interface GetMemesResponse {
  success: boolean;
  data: {
    memes: MemeTemplate[];
  };
}

interface CaptionImageResponse {
  success: boolean;
  data?: {
    url: string;
    page_url: string;
  };
  error_message?: string;
}

// Cache for meme templates
let memesCache: MemeTemplate[] = [];
let cacheTimestamp = 0;
const CACHE_DURATION = 1000 * 60 * 60; // 1 hour

// Fetch meme templates from imgflip
async function fetchMemes(): Promise<MemeTemplate[]> {
  const now = Date.now();
  if (memesCache.length > 0 && now - cacheTimestamp < CACHE_DURATION) {
    return memesCache;
  }

  const response = await fetch("https://api.imgflip.com/get_memes");
  const data = (await response.json()) as GetMemesResponse;

  if (data.success) {
    memesCache = data.data.memes;
    cacheTimestamp = now;
    return memesCache;
  }

  throw new Error("Failed to fetch meme templates");
}

// Search memes by name (case insensitive)
function searchMemes(memes: MemeTemplate[], query: string): MemeTemplate[] {
  const lowerQuery = query.toLowerCase();
  return memes.filter((m) => m.name.toLowerCase().includes(lowerQuery));
}

// Create a meme using imgflip API
async function createMeme(
  templateId: string,
  username: string,
  password: string,
  texts: string[],
  font?: string,
  maxFontSize?: number
): Promise<{ url: string; pageUrl: string }> {
  const params = new URLSearchParams();
  params.append("template_id", templateId);
  params.append("username", username);
  params.append("password", password);

  // Add text boxes
  texts.forEach((text, index) => {
    params.append(`boxes[${index}][text]`, text);
  });

  if (font) {
    params.append("font", font);
  }

  if (maxFontSize) {
    params.append("max_font_size", maxFontSize.toString());
  }

  const response = await fetch("https://api.imgflip.com/caption_image", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  const data = (await response.json()) as CaptionImageResponse;

  if (data.success && data.data) {
    return {
      url: data.data.url,
      pageUrl: data.data.page_url,
    };
  }

  throw new Error(data.error_message || "Failed to create meme");
}

// Define MCP tools
const tools: Tool[] = [
  {
    name: "get_meme_templates",
    description:
      "Get a list of popular meme templates from imgflip. Returns template IDs, names, and the number of text boxes each template supports.",
    inputSchema: {
      type: "object",
      properties: {
        limit: {
          type: "number",
          description: "Maximum number of templates to return (default: 20)",
        },
      },
    },
  },
  {
    name: "search_meme_templates",
    description:
      "Search for meme templates by name. Useful when you know what meme you want to use.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search query to find meme templates by name",
        },
        limit: {
          type: "number",
          description: "Maximum number of results to return (default: 10)",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "create_meme",
    description:
      "Create a meme using an imgflip template. Requires imgflip credentials (set via IMGFLIP_USERNAME and IMGFLIP_PASSWORD environment variables).",
    inputSchema: {
      type: "object",
      properties: {
        template_id: {
          type: "string",
          description:
            "The template ID from imgflip (use get_meme_templates or search_meme_templates to find IDs)",
        },
        texts: {
          type: "array",
          items: { type: "string" },
          description:
            "Array of text strings for each text box in the template. Most memes have 2 boxes (top and bottom text).",
        },
        font: {
          type: "string",
          description:
            "Font to use (default: impact). Supports Google Fonts names.",
        },
        max_font_size: {
          type: "number",
          description: "Maximum font size in pixels (default: 50)",
        },
      },
      required: ["template_id", "texts"],
    },
  },
  {
    name: "quick_meme",
    description:
      "Quickly create a meme by searching for a template name and adding text in one step. Combines search and create for convenience.",
    inputSchema: {
      type: "object",
      properties: {
        template_name: {
          type: "string",
          description:
            "Name or partial name of the meme template (e.g., 'Drake', 'Distracted Boyfriend', 'Two Buttons')",
        },
        texts: {
          type: "array",
          items: { type: "string" },
          description: "Array of text strings for each text box in the meme",
        },
        font: {
          type: "string",
          description: "Font to use (default: impact)",
        },
      },
      required: ["template_name", "texts"],
    },
  },
];

// Create MCP server
const server = new Server(
  {
    name: "imgflip-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Handle list tools request
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "get_meme_templates": {
        const limit = (args?.limit as number) || 20;
        const memes = await fetchMemes();
        const result = memes.slice(0, limit).map((m) => ({
          id: m.id,
          name: m.name,
          box_count: m.box_count,
          preview_url: m.url,
        }));

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      case "search_meme_templates": {
        const query = args?.query as string;
        const limit = (args?.limit as number) || 10;

        if (!query) {
          throw new Error("Query parameter is required");
        }

        const memes = await fetchMemes();
        const results = searchMemes(memes, query).slice(0, limit);

        if (results.length === 0) {
          return {
            content: [
              {
                type: "text",
                text: `No meme templates found matching "${query}". Try a different search term.`,
              },
            ],
          };
        }

        const formatted = results.map((m) => ({
          id: m.id,
          name: m.name,
          box_count: m.box_count,
          preview_url: m.url,
        }));

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(formatted, null, 2),
            },
          ],
        };
      }

      case "create_meme": {
        const templateId = args?.template_id as string;
        const texts = args?.texts as string[];
        const font = args?.font as string | undefined;
        const maxFontSize = args?.max_font_size as number | undefined;

        const username = process.env.IMGFLIP_USERNAME;
        const password = process.env.IMGFLIP_PASSWORD;

        if (!username || !password) {
          throw new Error(
            "imgflip credentials not configured. Set IMGFLIP_USERNAME and IMGFLIP_PASSWORD environment variables."
          );
        }

        if (!templateId) {
          throw new Error("template_id is required");
        }

        if (!texts || texts.length === 0) {
          throw new Error("At least one text string is required");
        }

        const result = await createMeme(
          templateId,
          username,
          password,
          texts,
          font,
          maxFontSize
        );

        return {
          content: [
            {
              type: "text",
              text: `Meme created successfully!\n\nImage URL: ${result.url}\nPage URL: ${result.pageUrl}`,
            },
          ],
        };
      }

      case "quick_meme": {
        const templateName = args?.template_name as string;
        const texts = args?.texts as string[];
        const font = args?.font as string | undefined;

        const username = process.env.IMGFLIP_USERNAME;
        const password = process.env.IMGFLIP_PASSWORD;

        if (!username || !password) {
          throw new Error(
            "imgflip credentials not configured. Set IMGFLIP_USERNAME and IMGFLIP_PASSWORD environment variables."
          );
        }

        if (!templateName) {
          throw new Error("template_name is required");
        }

        if (!texts || texts.length === 0) {
          throw new Error("At least one text string is required");
        }

        // Search for the template
        const memes = await fetchMemes();
        const matches = searchMemes(memes, templateName);

        if (matches.length === 0) {
          throw new Error(
            `No meme template found matching "${templateName}". Try a different name.`
          );
        }

        // Use the first match
        const template = matches[0];

        // Create the meme
        const result = await createMeme(
          template.id,
          username,
          password,
          texts,
          font
        );

        return {
          content: [
            {
              type: "text",
              text: `Meme created using "${template.name}" template!\n\nImage URL: ${result.url}\nPage URL: ${result.pageUrl}`,
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      content: [
        {
          type: "text",
          text: `Error: ${message}`,
        },
      ],
      isError: true,
    };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("imgflip MCP server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
