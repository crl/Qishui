# Windows Desktop Player Implementation Plan

Goal: A double-clickable player for local audio and explicitly labeled public Qishui previews.
Architecture: React UI, sandboxed preload, Electron main process, opaque media tokens, range-streamed audio.
Tech stack: TypeScript / React / Vite / Electron / esbuild / electron-builder.
Spec: User-approved plan in this chat, 2026-10-10.

- [x] Test and implement safe share parsing, separate playback source, range responses and settings persistence.
- [x] Implement restricted IPC, file dialog/drop imports, demo registration and network media proxy.
- [x] Implement Chinese dark player UI with queue, seeking, volume, loop and one source refresh.
- [x] Verify real Electron playback, settings restoration, decoding failures and source refresh.
- [x] Build Windows portable and NSIS artifacts, launch packaged application and document evidence.

Constraints: no login/download; no claim of full playback for previews; no Node access in renderer; no credential logs; preserve unrelated files.
