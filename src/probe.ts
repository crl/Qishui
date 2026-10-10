import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile } from 'node:fs/promises';
import { extractShareUrl, parseSharePage, resolveShare } from './source.ts';
import type { PageResponse } from './source.ts';

const run = promisify(execFile);
const marker = '\nQISHUI_PROBE_RESPONSE\n';

// No credentials, cookies, TLS bypass or automatic redirects. Redirects are
// validated by resolveShare before each request. Raw stderr stays out of logs.
async function request(url: string): Promise<PageResponse> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { stdout } = await run(process.platform === 'win32' ? 'curl.exe' : 'curl', [
        '--silent', '--show-error', '--proto', '=https', '--connect-timeout', '8',
        '--max-time', '15', '--write-out', `${marker}%{http_code}\n%{redirect_url}`, url,
      ], { encoding: 'utf8', timeout: 17000, maxBuffer: 4 * 1024 * 1024 });
      const split = stdout.lastIndexOf(marker);
      if (split < 0) throw new Error('invalid response');
      const [status, redirectUrl] = stdout.slice(split + marker.length).split('\n');
      return { status: Number(status), redirectUrl: redirectUrl?.trim(), body: stdout.slice(0, split) };
    } catch {
      if (attempt === 1) throw new Error('网络请求失败或超时（已尝试两次）；请检查连接以及系统 curl 是否可用。');
    }
  }
  throw new Error('网络请求失败。');
}

async function main() {
  const args = process.argv.slice(2);
  const offline = args[0] === '--html';
  const input = offline ? args[2] : args[0];
  if (!input || (offline && !args[1])) {
    console.error('用法：npm run probe -- "分享链接或文案"\n离线：npm run probe -- --html 页面文件 "最终单曲页面链接"');
    process.exitCode = 1;
    return;
  }
  const outputIndex = args.indexOf('--output');
  if (outputIndex >= 0 && !args[outputIndex + 1]) throw new Error('--output 需要指定报告路径。');
  const result = offline ? parseSharePage(await readFile(args[1], 'utf8'), extractShareUrl(input))
    : await resolveShare(input, request);
  const report = {
    checkedAt: new Date().toISOString(), mode: offline ? 'saved-page' : 'live-share-page',
    ...result,
    limitations: ['未测得实际媒体时长、拖动能力或地址有效期。',
      '未验证登录会话或登录后完整播放权限。',
      '报告不含临时音源地址、Cookie、请求头或登录凭据。'],
  };
  const text = JSON.stringify(report, null, 2) + '\n';
  if (outputIndex >= 0) await writeFile(args[outputIndex + 1], text, 'utf8');
  console.log(text);
  // An identified song/preview is not a successful full-playback verification.
  process.exitCode = 2;
}
main().catch(error => {
  console.error(error instanceof Error ? error.message : '验证失败。');
  process.exitCode = 1;
});
