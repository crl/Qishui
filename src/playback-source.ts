import { parseSharePage } from './source.ts';
export function playbackFromPage(html: string, pageUrl: string) {
  const report=parseSharePage(html,pageUrl);
  const json=html.match(/<script[^>]*\bid=["']__MODERN_ROUTER_DATA__["'][^>]*>([\s\S]*?)<\/script>/)?.[1]
    ?? html.match(/(?:window\.)?_ROUTER_DATA\s*=\s*(\{[\s\S]*?\});\s*(?:function|<\/script>)/)?.[1];
  const data=JSON.parse(json!);
  const raw=data.loaderData.track_page.audioWithLyricsOption.url;
  if(typeof raw!=='string'||!raw.startsWith('https://'))throw new Error(report.reason);
  const url=new URL(raw);if(url.username||url.password||url.port)throw new Error('音源地址无效。');
  return {url:url.href,kind:report.status==='preview'?'preview' as const:'unverified' as const,track:report.track};
}
