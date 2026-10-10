# 汽水 · 本地音乐播放器

Windows 桌面播放器，使用 Electron + React + TypeScript。支持本地歌曲及汽水音乐公开分享音源。汽水分享页可能只提供试听，界面会明确标注，并使用实际媒体时长显示进度。

## 直接使用

打包输出位于 release：

- Qishui-Player-0.1.0-portable.exe：双击启动，无需安装 Node.js。
- Qishui-Player-0.1.0-setup.exe：Windows x64 安装包。

打开后点击“播放演示”即可听随项目分发的两段原创合成旋律。它们是 12 秒演示音频，不是《Poker Face》或其他商业歌曲。首次打开不自动播放。

点击“导入歌曲”选择 MP3、WAV、M4A、FLAC 文件，也可将文件拖入窗口。点击歌曲序号或双击歌曲即可播放；底部可暂停、切歌、拖动进度、调音量和开启单曲循环。本地歌曲可断网播放。

汽水分享：粘贴链接或整段文案，点击“添加并播放”。这需要联网及分享页提供可用音源。无法连接时可以重试或打开官方分享页。本应用不包含账号登录、歌曲下载或汽水完整歌曲权限接入。用户自行提供本地音频。

曲库、音量和循环设置保存在 Electron 用户数据目录的 player-settings.json（通常在 %APPDATA%\Qishui Player）。重启恢复曲库但不自动播放。文件移动或删除后需重新导入；清空曲库不会删除文件。

## 开发与验证

需要 Node.js 22.18+（建议 24 LTS）。

```powershell
npm install
npm start
npm test
npm run typecheck
npm run test:desktop
npm run dist
```

npm start / npm run dev 会先构建，再打开 Electron 窗口。桌面测试使用隔离设置目录，不修改正常曲库。测试截图和结果写入 test-results。

原分享页验证工具仍可使用：

```powershell
npm run probe -- "https://qishui.douyin.com/s/iXCnGGvc/"
node src/probe.ts --html tests/fixtures/poker-face-share.html "https://music.douyin.com/qishui/share/track?track_id=6732372936646199297"
```

验证报告不包含临时音源地址或凭据。直接运行验证工具时，退出码 2 表示解析完成但未证明完整播放，1 表示请求或输入失败。

## 实现说明

主进程负责官方分享请求、文件注册、设置保存和媒体读取；预加载层只暴露指定操作。渲染界面没有 Node.js 权限。本地媒体地址使用歌曲标识，不允许界面直接请求任意磁盘路径。媒体支持范围读取，在线音源仅允许指定官方媒体域名并逐次校验跳转。

页面解析结果与主进程使用的音源分开。在线播放失败时最多刷新一次；本地文件解码失败提示重新导入。具体编码支持由 Electron 解码器决定，扩展名匹配不能保证文件可解码。

历史分享页验证见 VERIFICATION.md；本次桌面验证结果见 DESKTOP-VERIFICATION.md。当前网络环境下《Poker Face》在线试听未验证成功，不能据此承诺汽水歌曲能播放。
