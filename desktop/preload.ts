import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { PlayerApi } from '../src/player-types.ts';
const api:PlayerApi={
  load:()=>ipcRenderer.invoke('player:load'),save:value=>ipcRenderer.invoke('player:save',value),
  importFiles:()=>ipcRenderer.invoke('player:import'),
  importDropped:files=>ipcRenderer.invoke('player:drop',files.map(file=>webUtils.getPathForFile(file))),
  demo:()=>ipcRenderer.invoke('player:demo'),resolve:item=>ipcRenderer.invoke('player:resolve',item),
  inspect:input=>ipcRenderer.invoke('player:inspect',input),openShare:url=>ipcRenderer.invoke('player:open',url),
};
contextBridge.exposeInMainWorld('player',api);
