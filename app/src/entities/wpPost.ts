import type { AxiosRequestConfig } from "axios";

/**
 * Uploads an image to the WordPress REST API media endpoint.
 * @param params Object containing:
 *   - image: Buffer or Uint8Array of the image data
 *   - filename: string (e.g., "photo.jpg")
 *   - wpApiUrl: string (base URL, e.g., "https://example.com/wp-json/wp/v2/media")
 *   - auth: { username: string, password: string } | { token: string }
 * @returns {Promise<{ id: number, url: string, width?: number, height?: number, [key: string]: any }>}
 */
export async function uploadMediaToWordPress(params: {
  image: Buffer | Uint8Array;
  filename: string;
  wpApiUrl: string;
  auth: { username: string; password: string } | { token: string };
}): Promise<{
  id: number;
  url: string;
  width?: number;
  height?: number;
  [key: string]: any;
}> {
  const { image, filename, wpApiUrl, auth } = params;

  let headers: Record<string, string> = {
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Content-Type": "image/jpeg", // You may want to detect MIME type
  };

  if ("username" in auth && "password" in auth) {
    const encoded = Buffer.from(`${auth.username}:${auth.password}`).toString(
      "base64"
    );
    headers["Authorization"] = `Basic ${encoded}`;
  } else if ("token" in auth) {
    headers["Authorization"] = `Bearer ${auth.token}`;
  }

  try {
    const response = await httpClient.post(wpApiUrl, image, {
      headers,
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
    } as AxiosRequestConfig);

    if (
      !response ||
      !response.data ||
      !response.data.id ||
      !response.data.source_url
    ) {
      throw new Error("Invalid response from WordPress media API");
    }

    return {
      id: response.data.id,
      url: response.data.source_url,
      width: response.data.media_details?.width,
      height: response.data.media_details?.height,
      ...response.data,
    };
  } catch (error: any) {
    if (error.response) {
      throw new Error(
        `WordPress media upload failed: ${error.response.status} ${
          error.response.statusText
        } - ${JSON.stringify(error.response.data)}`
      );
    }
    throw new Error(`WordPress media upload error: ${error.message}`);
  }
}
/**
 * Creates a new WordPress post via the REST API.
 * @param params Object containing:
 *   - title: string (post title)
 *   - content: string (HTML content)
 *   - media: number[] | string[] (media IDs or URLs, optional)
 *   - wpApiUrl: string (base URL, e.g., "https://example.com/wp-json/wp/v2/posts")
 *   - auth: { username: string, password: string } | { token: string }
 * @returns {Promise<{ id: number, url: string }>}
 */
export async function createWordPressPost(params: {
  title: string;
  content: string;
  media?: number[] | string[];
  wpApiUrl: string;
  auth: { username: string; password: string } | { token: string };
}): Promise<{ id: number; url: string }> {
  const { title, content, media, wpApiUrl, auth } = params;

  let headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if ("username" in auth && "password" in auth) {
    const encoded = Buffer.from(`${auth.username}:${auth.password}`).toString(
      "base64"
    );
    headers["Authorization"] = `Basic ${encoded}`;
  } else if ("token" in auth) {
    headers["Authorization"] = `Bearer ${auth.token}`;
  }

  const postData: Record<string, any> = {
    title,
    content,
    status: "publish",
  };

  // Attach media if provided (featured_media for ID, or custom field for URLs)
  if (media && media.length > 0) {
    if (typeof media[0] === "number") {
      // Set the first media ID as featured image
      postData.featured_media = media[0];
    } else if (typeof media[0] === "string") {
      // Optionally, add media URLs as a custom field or in content
      postData.meta = { media_urls: media };
    }
  }

  try {
    const response = await httpClient.post(wpApiUrl, JSON.stringify(postData), {
      headers,
    } as AxiosRequestConfig);

    if (
      !response ||
      !response.data ||
      !response.data.id ||
      !response.data.link
    ) {
      throw new Error("Invalid response from WordPress post API");
    }

    return {
      id: response.data.id,
      url: response.data.link,
    };
  } catch (error: any) {
    if (error.response) {
      throw new Error(
        `WordPress post creation failed: ${error.response.status} ${
          error.response.statusText
        } - ${JSON.stringify(error.response.data)}`
      );
    }
    throw new Error(`WordPress post creation error: ${error.message}`);
  }
}
