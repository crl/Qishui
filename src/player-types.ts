export interface QueueItem {
  id: string; kind: 'local' | 'share'; title: string; artist?: string;
  path?: string; shareUrl?: string; demo?: boolean;
}
export interface Settings { volume: number; loop: boolean; queue: QueueItem[] }
export interface PlaybackSource { url: string; kind: 'local' | 'preview' | 'unverified'; title: string; artist?: string }
export interface PlayerApi {
  load(): Promise<Settings>;
  save(value: Settings): Promise<void>;
  importFiles(): Promise<QueueItem[]>;
  importDropped(files: File[]): Promise<QueueItem[]>;
  demo(): Promise<QueueItem[]>;
  resolve(item: QueueItem): Promise<PlaybackSource>;
  inspect(input: string): Promise<QueueItem>;
  openShare(url: string): Promise<void>;
}
