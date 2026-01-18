/// <reference types="electron" />

declare global {
  interface Window {
    electronAPI: {
      // Window controls
      minimizeWindow: () => Promise<void>;
      maximizeWindow: () => Promise<void>;
      closeWindow: () => Promise<void>;
      
      // Dialog operations
      openDirectory: () => Promise<string | null>;
      openFile: () => Promise<string | null>;
      saveFile: (defaultPath?: string, defaultName?: string) => Promise<string | null>;
      
      // File system operations
      readFile: (filePath: string) => Promise<{
        success: boolean;
        content?: string;
        error?: string;
      }>;
      writeFile: (filePath: string, content: string) => Promise<{
        success: boolean;
        error?: string;
      }>;
      mkdir: (dirPath: string) => Promise<{
        success: boolean;
        error?: string;
      }>;
      readdir: (dirPath: string) => Promise<{
        success: boolean;
        files?: Array<{
          name: string;
          isDirectory: boolean;
          path: string;
        }>;
        error?: string;
      }>;
      delete: (targetPath: string) => Promise<{
        success: boolean;
        error?: string;
      }>;
      
      // Code execution
      runCode: (options: {
        command: string;
        args?: string[];
        cwd?: string;
      }) => Promise<{
        success: boolean;
        output: string;
        error: string;
        exitCode: number;
      }>;
      
      // App info
      getAppInfo: () => Promise<{
        name: string;
        version: string;
        platform: NodeJS.Platform;
        isDev: boolean;
        userDataPath: string;
        homePath: string;
        documentsPath: string;
      }>;
      
      // Event listeners
      onWindowStateChange: (
        callback: (event: any, isMaximized: boolean) => void
      ) => () => void;
    };
  }
}

export {};