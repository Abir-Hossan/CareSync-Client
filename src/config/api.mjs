export function apiBase() {
  const url = URL.parse(process.env.NEXT_PUBLIC_API_URL ?? '')
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
    throw Error('Set NEXT_PUBLIC_API_URL to the public API base URL')
  return url.href.replace(/\/$/,'')
}
