// Reads a link to one YouTube or Vimeo video, in the forms the server takes (Evarmedia/stechad-talent-hub#148), and
// answers with the player's address. It is built from the video's id alone: a pasted link never becomes an address.
const YOUTUBE = /^\/(?:embed|shorts|live)\/([\w-]{11})\/?$/, VIMEO = /^\/(?:(?:channels\/[\w-]+|groups\/[\w-]+\/videos)\/)?(\d+)(?:\/([\da-f]+))?\/?$/;
export function videoPlayer(link = ""): string | null {
  if (!/^https?:\/\/\S+$/i.test(link)) return null;
  let url: URL;
  try { url = new URL(link); } catch { return null; }
  const { pathname, searchParams } = url, host = url.hostname.replace(/^(?:www|m)\./, "");
  const youtube = host === "youtu.be" ? /^\/([\w-]{11})\/?$/.exec(pathname)?.[1]
    : host === "youtube.com" && pathname === "/watch" ? /^[\w-]{11}$/.exec(searchParams.get("v") ?? "")?.[0]
    : host === "youtube.com" || host === "youtube-nocookie.com" ? YOUTUBE.exec(pathname)?.[1] : undefined;
  if (youtube) return `https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1&rel=0`;
  const vimeo = host === "vimeo.com" ? VIMEO.exec(pathname) : host === "player.vimeo.com" ? /^\/video\/(\d+)\/?$/.exec(pathname) : null;
  if (!vimeo) return null;
  // An unlisted video plays only with the code in its link: after the id, or as h= on the player's own address.
  const code = vimeo[2] ?? /^[\da-f]+$/.exec(searchParams.get("h") ?? "")?.[0];
  return `https://player.vimeo.com/video/${vimeo[1]}?${code ? `h=${code}&` : ""}autoplay=1&dnt=1`;
}
