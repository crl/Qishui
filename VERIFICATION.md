# 第一阶段验证报告

日期：2026-10-10，Asia/Shanghai。

## 结论

样例《Poker Face》分享页能解析出准确的歌曲信息和封面，但提供的音源对应试听。尚不能实现在自建播放器中完整播放。按已批准计划的阶段门槛，暂停第二阶段；本次交付验证工具、测试、脱敏样例及证据报告。

## 可复查证据

短链接成功跳转至官方 `music.douyin.com/qishui/share/track` 页面，`track_id=6732372936646199297`，成功响应 HTTP 200。官方页面 `_ROUTER_DATA.loaderData.track_page.audioWithLyricsOption` 的相关字段：

| 字段 | 值 |
| --- | --- |
| `trackName` / `artistName` | Poker Face / Lady Gaga |
| `trackInfo.album.name` | The Fame |
| `duration` / `trackInfo.duration` | 237.2 秒 / 237200 毫秒 |
| `vid` | `v10ad6g50000d6t8egvog65trfvke6qg` |
| `trackInfo.audition_info.vid` | `v10ad6g50000d6t8egvog65trfvke6qg` |
| `trackInfo.vid` | `v10ad6g50000cl2glvvog65icdshajl0` |
| `offsetDuration` | 29.002 秒 |
| `previewStart` / `previewEnd` | 113.088 / 142.09 秒 |
| `trackInfo.audition_info.duration_ms` | 29002 毫秒 |
| `group_playable_level` | `pay` |

页面音源 ID 与试听音源 ID 相同，而与完整歌曲 ID 不同，足以将本次页面音源判定为试听；这里的时长来自页面元数据。

官方来源：[样例单曲分享页](https://music.douyin.com/qishui/share/track?track_id=6732372936646199297)。页面会变化，已保存最小脱敏数据以供复查。音源地址替换为占位地址，不能用测试样例播放音频。

## 未验证项目及原因

- 实际媒体时长、完整播放、拖动能力：ffprobe 对页面音源的网络探测失败，没有取得有效媒体结果。
- 音源有效期及刷新：未实测，不推测签名地址参数含义。
- 登录后完整音源：尚无已验证的官方独立播放登录 / 音源接口；未操作用户账号或读取现有登录凭据。
- 浏览器播放及登录入口：内置浏览器访问短链接失败，报 `ERR_CONNECTION_CLOSED`；命令行访问也出现间歇性的 TLS 握手错误。
- Electron 窗口、React 界面、队列控制和安装包：第一阶段未通过，依计划未实施。

## 后续所需证据

通过官方可用渠道验证用户有权限的完整音源能供独立播放器使用；如果需要账号，由用户完成官方登录，并在不记录凭据的前提下验证登录会话。仅有扫码登录成功、歌曲元数据、试听直链或官方应用内播放，均不足以进入第二阶段。
