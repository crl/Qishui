export interface PageResponse { status: number; body: string; redirectUrl?: string }
export type PageRequest = (url: string) => Promise<PageResponse>;
export interface VerificationResult {
  status: 'preview' | 'login_required' | 'unavailable' | 'unverified';
  fullPlaybackVerified: false;
  reason: string;
  track: { id: string; title: string; artist: string; album: string;
    coverUrl: string; durationSeconds: number };
  evidence: { hasSourceUrl: boolean; sourceMatchesPreview: boolean;
    sourceMatchesFullTrack: boolean; previewSeconds: number;
    previewStartSeconds: number; offsetSeconds: number; playableLevel: string };
}

/** Only single-track official share pages may be fetched, including redirects. */
export function extractShareUrl(input: string): string {
  const normalized = input.replaceAll('https\\:', 'https:');
  const candidates = normalized.match(/https?:\/\/[^\s<>"“”]+/g) ?? [];
  for (const candidate of candidates) {
    const url = new URL(candidate.replace(/[，。；！、）)]+$/, ''));
    if (url.protocol !== 'https:' || url.username || url.password || url.port) continue;
    if (url.hostname === 'qishui.douyin.com' && /^\/s\/[A-Za-z0-9]+\/?$/.test(url.pathname)) return url.href;
    if (url.hostname === 'music.douyin.com' && url.pathname === '/qishui/share/track'
      && /^\d+$/.test(url.searchParams.get('track_id') ?? '')) return url.href;
  }
  throw new Error('未找到有效的汽水单曲分享链接。');
}

type Dict = Record<string, unknown>;
function object(value: unknown): Dict {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Dict : {};
}
function string(value: unknown): string { return typeof value === 'string' ? value : ''; }
function seconds(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

/** Read JSON only. Never evaluate JavaScript received from the share page. */
export function parseSharePage(html: string, pageUrl: string): VerificationResult {
  const expected = new URL(extractShareUrl(pageUrl)).searchParams.get('track_id');
  const embedded = html.match(/<script[^>]*\bid=["']__MODERN_ROUTER_DATA__["'][^>]*>([\s\S]*?)<\/script>/)?.[1];
  const assigned = html.match(/(?:window\.)?_ROUTER_DATA\s*=\s*(\{[\s\S]*?\});\s*(?:function|<\/script>)/)?.[1];
  let raw: unknown;
  try { raw = JSON.parse(embedded ?? assigned ?? ''); }
  catch { throw new Error('分享页没有可识别的 JSON 数据，或页面结构已变化。'); }
  const page = object(object(object(raw).loaderData).track_page);
  const option = object(page.audioWithLyricsOption);
  const track = object(option.trackInfo);
  const id = string(option.track_id);
  if (!expected || !id || id !== expected || (track.id !== undefined && string(track.id) !== expected)
    || (page.track_id !== undefined && string(page.track_id) !== expected)) {
    throw new Error('歌曲标识缺失或与分享链接不一致，无法确认歌曲版本。');
  }
  const audition = object(track.audition_info);
  const preview = object(track.preview);
  const sourceVid = string(option.vid);
  const sourceMatchesPreview = !!sourceVid && [string(audition.vid), string(preview.vid)].includes(sourceVid);
  const fullSeconds = seconds(track.duration) / 1000 || seconds(option.duration);
  const offsetSeconds = seconds(option.offsetDuration);
  const isPreview = sourceMatchesPreview || (offsetSeconds > 0 && fullSeconds > 0 && offsetSeconds < fullSeconds - 1);
  const hasSourceUrl = /^https:\/\//.test(string(option.url));
  const needsLogin = option.need_login === true || page.need_login === true;
  const status = !hasSourceUrl ? (needsLogin ? 'login_required' : 'unavailable') : isPreview ? 'preview' : 'unverified';
  const reasons = {
    preview: '分享页提供的是试听片段，未取得完整歌曲音源。',
    login_required: '分享页明确要求登录；登录后完整播放能力尚未验证。',
    unavailable: '分享页未提供可用音源；不能据此判断登录是否可解决。',
    unverified: '发现音源候选，但尚未验证媒体时长及独立完整播放。',
  };
  return {
    status, fullPlaybackVerified: false, reason: reasons[status],
    track: { id, title: string(option.trackName) || string(track.name),
      artist: string(option.artistName), album: string(object(track.album).name),
      coverUrl: string(option.coverURL), durationSeconds: fullSeconds },
    evidence: { hasSourceUrl, sourceMatchesPreview,
      sourceMatchesFullTrack: !!sourceVid && sourceVid === string(track.vid),
      previewSeconds: seconds(audition.duration_ms) / 1000 || seconds(preview.duration) / 1000,
      previewStartSeconds: seconds(audition.start_time_ms) / 1000 || seconds(preview.start) / 1000,
      offsetSeconds, playableLevel: string(option.group_playable_level) },
  };
}

export async function resolveShare(input: string, request: PageRequest): Promise<VerificationResult> {
  let url = extractShareUrl(input);
  for (let hops = 0; hops <= 5; hops++) {
    const response = await request(url);
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      if (!response.redirectUrl) throw new Error('分享链接跳转地址缺失。');
      if (hops === 5) throw new Error('分享链接跳转次数过多。');
      url = extractShareUrl(new URL(response.redirectUrl, url).href);
      continue;
    }
    if (response.status !== 200) throw new Error(`分享页面请求失败（HTTP ${response.status}）。`);
    return parseSharePage(response.body, url);
  }
  throw new Error('分享链接跳转次数过多。');
}
