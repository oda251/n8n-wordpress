// Image extraction, download, and metadata logic for Notion image blocks

import axios from "axios";
import { fromBuffer } from "file-type";
import sharp from "sharp";
import { NormalizedBlock } from "./notionPage";
import * as path from "path";
import * as os from "os";
import * as fs from "fs/promises";

export interface ImageBlockInfo {
  index: number;
  id: string;
  imageUrl: string;
  caption: string | null;
}

export interface ImageAssetMetadata {
  filename: string;
  extension: string;
  mimeType: string;
  width: number;
  height: number;
  size: number; // bytes
}

/**
 * Recursively extracts all image blocks from a list of NormalizedBlocks.
 * Returns an array of image block info (index, id, imageUrl, caption).
 */
export function extractImageBlocks(blocks: NormalizedBlock[]): ImageBlockInfo[] {
  const images: ImageBlockInfo[] = [];
  for (const block of blocks) {
    if (block.type === "image" && block.imageUrl) {
      images.push({
        index: block.index,
        id: block.id,
        imageUrl: block.imageUrl,
        caption: block.content ?? null,
      });
    }
    if (block.children && block.children.length > 0) {
      images.push(...extractImageBlocks(block.children));
    }
  }
  return images;
}

/**
 * Downloads an image from a Notion image URL.
 * Returns a Buffer containing the image data.
 */
export async function downloadImageToBuffer(url: string): Promise<Buffer> {
  const response = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 15000,
    headers: {
      // Notion images may require headers, but public URLs usually work
    },
  });
  return Buffer.from(response.data);
}

/**
 * Downloads an image and saves it to a temporary file.
 * Returns the temp file path.
 */
export async function downloadImageToTempFile(url: string): Promise<string> {
  const buffer = await downloadImageToBuffer(url);
  const fileType = await fromBuffer(buffer);
  const ext = fileType?.ext || "bin";
  const tempDir = os.tmpdir();
  const filename = `notion-img-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const tempPath = path.join(tempDir, filename);
  await fs.writeFile(tempPath, buffer);
  return tempPath;
}

/**
 * Extracts image metadata (filename, extension, MIME type, dimensions, size).
 * Accepts either a Buffer or a file path.
 */
export async function extractImageMetadata(
  input: Buffer | string,
  originalUrl?: string
): Promise<ImageAssetMetadata> {
  let buffer: Buffer;
  let filename = "image";
  if (typeof input === "string") {
    buffer = await fs.readFile(input);
    filename = path.basename(input);
  } else {
    buffer = input;
    if (originalUrl) {
      filename = path.basename(new URL(originalUrl).pathname);
    }
  }

  const fileType = await fromBuffer(buffer);
  const ext = fileType?.ext || path.extname(filename).replace(/^\./, "") || "bin";
  const mimeType = fileType?.mime || "application/octet-stream";
  const size = buffer.length;

  let width = 0, height = 0;
  try {
    const meta = await sharp(buffer).metadata();
    width = meta.width || 0;
    height = meta.height || 0;
  } catch {
    // Not an image or unreadable
  }

  return {
    filename,
    extension: ext,
    mimeType,
    width,
    height,
    size,
  };
}