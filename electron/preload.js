const { contextBridge, ipcRenderer } = require('electron');

console.log('Preload script loading...');

contextBridge.exposeInMainWorld('electronAPI', {
  // Terminal operations
  writeToTerminal: (terminalId, data) => ipcRenderer.send('terminal-write', { terminalId, data }),
  executeCommand: (terminalId, command) => ipcRenderer.send('terminal-execute', { terminalId, command }),
  clearTerminal: (terminalId) => ipcRenderer.send('terminal-clear', terminalId),
  resizeTerminal: (terminalId, cols, rows) => ipcRenderer.send('terminal-resize', { terminalId, cols, rows }),
  
  // Multi-terminal management
  createTerminal: () => ipcRenderer.send('terminal-create'),
  killTerminal: (terminalId) => {
    try {
      return ipcRenderer.send('terminal-kill', terminalId);
    } catch (error) {
      console.error('Failed to kill terminal:', error);
      return false;
    }
  },
  listTerminals: () => ipcRenderer.send('terminal-list'),
  
  // Terminal events
  onTerminalData: (callback) => {
    ipcRenderer.on('terminal-data', (event, { terminalId, data }) => callback(terminalId, data));
  },
  
  onTerminalExit: (callback) => {
    ipcRenderer.on('terminal-exit', (event, { terminalId, code }) => callback(terminalId, code));
  },
  
  onTerminalCreated: (callback) => {
    ipcRenderer.on('terminal-created', (event, terminalId) => callback(terminalId));
  },
  
  onTerminalKilled: (callback) => {
    ipcRenderer.on('terminal-killed', (event, { terminalId, success }) => callback(terminalId, success));
  },
  
  onTerminalListResponse: (callback) => {
    ipcRenderer.on('terminal-list-response', (event, terminals) => callback(terminals));
  },
  
  // Remove listeners
  removeTerminalListeners: () => {
    ipcRenderer.removeAllListeners('terminal-data');
    ipcRenderer.removeAllListeners('terminal-exit');
    ipcRenderer.removeAllListeners('terminal-created');
    ipcRenderer.removeAllListeners('terminal-killed');
    ipcRenderer.removeAllListeners('terminal-list-response');
  }
});

console.log('Preload script loaded');