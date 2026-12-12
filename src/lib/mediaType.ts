/** File extensions that are treated as video everywhere: posts, stories, chat, SEO and caching. */
const VIDEO_URL = /\.(mp4|webm|mov|m4v)(\?.*)?$/i;

export function isVideoUrl(url?: string | null): boolean {
  return !!url && VIDEO_URL.test(url);
}
