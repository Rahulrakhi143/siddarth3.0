export {};

declare global {
  interface Window {
    electronAPI: {
      realTerminal: {
        sendCommand: (command: string) => void;
        executeCommand: (command: string) => void;
        clearTerminal: () => void;
        resizeTerminal: (cols: number, rows: number) => void;
        changeDirectory: (dir: string) => void;
        onTerminalData: (callback: (data: string) => void) => void;
        onTerminalExit: (callback: (code: number) => void) => void;
        removeListeners: () => void;
        getPlatform: () => Promise<string>;
        getHomeDir: () => Promise<string>;
      };
    };
  }
}