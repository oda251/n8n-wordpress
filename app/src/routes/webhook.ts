// Webhook endpoint using Hono
import { Hono } from 'hono';
import type { Context } from 'hono';

const app = new Hono();

app.post('/webhook', async (c: Context) => {
  // Validate Content-Type
  if (c.req.header('content-type') !== 'application/json') {
    return c.json({ error: 'Content-Type must be application/json' }, 415);
  }

  let body: {
    notionPageId?: string;
    notionApiKey?: string;
    wpApiUrl?: string;
    wpAuth?: { username?: string; password?: string; token?: string };
    geminiApiKey?: string;
    promptContext?: string;
    [key: string]: unknown;
  };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  // Validate required fields
  if (!body.notionPageId || typeof body.notionPageId !== 'string') {
    return c.json({ error: 'Missing or invalid Notion page ID' }, 400);
  }

  // Gather credentials and config (prefer body, fallback to env)
  const notionApiKey = body.notionApiKey || process.env.NOTION_API_KEY;
  const wpApiUrl = body.wpApiUrl || process.env.WP_API_URL;
  let wpAuth: { username: string; password: string } | { token: string } | undefined;
  if (body.wpAuth && typeof body.wpAuth === 'object') {
    if (typeof body.wpAuth.token === 'string') {
      wpAuth = { token: body.wpAuth.token };
    } else if (typeof body.wpAuth.username === 'string' && typeof body.wpAuth.password === 'string') {
      wpAuth = { username: body.wpAuth.username, password: body.wpAuth.password };
    }
  } else if (process.env.WP_AUTH_TOKEN) {
    wpAuth = { token: process.env.WP_AUTH_TOKEN };
  } else if (process.env.WP_AUTH_USER && process.env.WP_AUTH_PASS) {
    wpAuth = { username: process.env.WP_AUTH_USER, password: process.env.WP_AUTH_PASS };
  }
  const geminiApiKey = body.geminiApiKey || process.env.GEMINI_API_KEY;
  const promptContext = body.promptContext || "Convert the following Notion page data into a well-structured WordPress HTML post. Embed images using their URLs. Use semantic HTML.";

  if (!notionApiKey) {
    return c.json({ error: 'Missing Notion API key' }, 400);
  }
  if (!wpApiUrl) {
    return c.json({ error: 'Missing WordPress API URL' }, 400);
  }
  if (
    !wpAuth ||
    (('token' in wpAuth && !wpAuth.token) ||
     ('username' in wpAuth && (!wpAuth.username || !wpAuth.password)))
  ) {
    return c.json({ error: 'Missing WordPress authentication' }, 400);
  }
  if (!geminiApiKey) {
    return c.json({ error: 'Missing Gemini API key' }, 400);
  }

  // Import helpers
  const { fetchNotionPageWithBlocks } = await import('../entities/notionPage');
  const { extractImageBlocks, downloadImageToBuffer, extractImageMetadata } = await import('../entities/imageAsset');
  const { uploadMediaToWordPress, createWordPressPost } = await import('../entities/wpPost');
  const { generateHtmlWithGemini } = await import('../entities/geminiHtmlGenerator');

  try {
    // 1. Fetch Notion page blocks
    const notionBlocks = await fetchNotionPageWithBlocks(body.notionPageId, { auth: notionApiKey });

    // 2. Extract image blocks
    const imageBlocks = extractImageBlocks(notionBlocks);

    // 3. Download images, extract metadata, upload to WordPress
    const uploadedImages: { id: number; url: string; meta: any; caption: string | null }[] = [];
    for (const img of imageBlocks) {
      try {
        const buffer = await downloadImageToBuffer(img.imageUrl);
        const meta = await extractImageMetadata(buffer, img.imageUrl);
        const uploaded = await uploadMediaToWordPress({
          image: buffer,
          filename: meta.filename,
          wpApiUrl: wpApiUrl.replace(/\/$/, '') + '/media',
          auth: wpAuth,
        });
        uploadedImages.push({ id: uploaded.id, url: uploaded.url, meta, caption: img.caption });
      } catch (imgErr: any) {
        // Continue on image upload errors, but log
        console.error(`Image upload failed for ${img.imageUrl}:`, imgErr);
      }
    }

    // 4. Generate HTML using Gemini (PaLM)
    const notionDataWithImageUrls = JSON.parse(JSON.stringify(notionBlocks));
    // Optionally, attach uploaded image URLs to blocks
    if (uploadedImages.length > 0) {
      // Map Notion image block IDs to WordPress URLs
      const idToWpUrl: Record<string, string> = {};
      uploadedImages.forEach(img => { idToWpUrl[img.id] = img.url; });
      function attachWpUrls(blocks: any[]) {
        for (const block of blocks) {
          if (block.type === "image" && block.id && idToWpUrl[block.id]) {
            block.wpImageUrl = idToWpUrl[block.id];
          }
          if (block.children) attachWpUrls(block.children);
        }
      }
      attachWpUrls(notionDataWithImageUrls);
    }
    const html = await generateHtmlWithGemini(notionDataWithImageUrls, promptContext, geminiApiKey);

    // 5. Use Notion page title as post title (extract from first heading or fallback)
    let postTitle = "Untitled Notion Page";
    const findTitle = (blocks: any[]): string | null => {
      for (const block of blocks) {
        if (block.type && block.content && /heading|title/i.test(block.type)) {
          return block.content;
        }
        if (block.children) {
          const t = findTitle(block.children);
          if (t) return t;
        }
      }
      return null;
    };
    postTitle = findTitle(notionBlocks) || postTitle;

    // 6. Create WordPress post
    const post = await createWordPressPost({
      title: postTitle,
      content: html,
      media: uploadedImages.map(img => img.id),
      wpApiUrl: wpApiUrl.replace(/\/$/, '') + '/posts',
      auth: wpAuth,
    });

    // 7. Respond with post URL and status
    return c.json({
      status: 'success',
      postUrl: post.url,
      postId: post.id,
      uploadedImages: uploadedImages.map(img => ({ id: img.id, url: img.url, caption: img.caption })),
    }, 201);

  } catch (err: any) {
    console.error("Webhook processing error:", err);
    return c.json({ error: err.message || "Internal server error" }, 500);
  }
});

export default app;