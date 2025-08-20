// Notion page and block fetch logic using @notionhq/client

import { Client } from "@notionhq/client";

export interface NotionCredentials {
  auth: string; // Notion API key
}

export interface NormalizedBlock {
  index: number;
  id: string;
  type: string;
  content: string | null;
  imageUrl?: string;
  children?: NormalizedBlock[];
}

/**
 * Fetches a Notion page and all its blocks recursively.
 * @param pageId Notion page ID
 * @param credentials Notion API credentials
 * @returns Promise<NormalizedBlock[]>
 */
export async function fetchNotionPageWithBlocks(
  pageId: string,
  credentials: NotionCredentials
): Promise<NormalizedBlock[]> {
  const notion = new Client({ auth: credentials.auth });
  // The page itself is a block, but we usually want its children
  return fetchNotionBlocksRecursively(pageId, notion, 0);
}

/**
 * Recursively fetches all child blocks for a given block ID.
 * @param blockId Block or page ID
 * @param notion Notion Client instance
 * @param startIndex Index offset for blocks (default 0)
 * @returns Promise<NormalizedBlock[]>
 */
async function fetchNotionBlocksRecursively(
  blockId: string,
  notion: Client,
  startIndex: number = 0
): Promise<NormalizedBlock[]> {
  const blocks: NormalizedBlock[] = [];
  let cursor: string | undefined = undefined;
  let index = startIndex;

  do {
    const response = await notion.blocks.children.list({
      block_id: blockId,
      start_cursor: cursor,
      page_size: 100,
    });

    for (const block of response.results) {
      // Only process full BlockObjectResponse (not Partial)
      if (block.object === "block" && "type" in block) {
        const normalized: NormalizedBlock = {
          index: index++,
          id: block.id,
          type: block.type,
          content: extractBlockContent(block),
        };

        // If block is an image, extract image URL
        if (
          block.type === "image" &&
          block.image &&
          (block.image.type === "external" || block.image.type === "file")
        ) {
          normalized.imageUrl =
            block.image.type === "external"
              ? block.image.external.url
              : block.image.file?.url;
        }

        // If block has children, fetch recursively
        if ("has_children" in block && block.has_children) {
          normalized.children = await fetchNotionBlocksRecursively(
            block.id,
            notion,
            0
          );
        }

        blocks.push(normalized);
      }
    }

    cursor = response.has_more ? response.next_cursor ?? undefined : undefined;
  } while (cursor);

  return blocks;
}

/**
 * Extracts the main content from a Notion block.
 * @param block Notion block object
 * @returns string | null
 */
function extractBlockContent(block: any): string | null {
  // Handle common block types with text content
  if (block.type && block[block.type]?.rich_text) {
    return block[block.type].rich_text
      .map((t: any) => t.plain_text)
      .join("");
  }
  // For other types, return null or a summary
  if (block.type === "image" && block.image) {
    return block.image.caption
      ? block.image.caption.map((t: any) => t.plain_text).join("")
      : null;
  }
  return null;
}