import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import { app, BrowserWindow, ipcMain } from 'electron';
import os from 'os';
import pty from 'node-pty';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;
let viteProcess;
let terminalProcesses = new Map(); // Store multiple terminal processes
let isViteReady = false;
let terminalCounter = 1;

function createWindow() {
  console.log('Creating main window...');
  
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 1000,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, 'icon.ico'),
    show: false
  });

  // Start first terminal
  startTerminal(mainWindow, 'terminal-1');

  // Try to load vite after a delay
  setTimeout(() => {
    if (!isViteReady) {
      console.log('Vite not ready yet, waiting...');
      checkViteAndLoad();
    }
  }, 1000);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    console.log('Window shown');
  });

  // Handle window close
  mainWindow.on('closed', () => {
    mainWindow = null;
    // Kill all terminal processes
    terminalProcesses.forEach(proc => {
      if (proc && proc.kill) proc.kill();
    });
    terminalProcesses.clear();
  });
}

function checkViteAndLoad() {
  const viteUrl = "http://localhost:5173";
  
  const tryLoad = () => {
    mainWindow.loadURL(viteUrl).then(() => {
      console.log('Successfully loaded Vite dev server');
      isViteReady = true;
    }).catch(err => {
      console.log('Failed to load Vite, retrying in 1 second...', err.message);
      setTimeout(tryLoad, 1000);
    });
  };
  
  tryLoad();
}

// main.js में startTerminal function को update करें

function startTerminal(window, terminalId) {
  console.log(`========== STARTING TERMINAL ${terminalId} ==========`);
  
  try {
    let shell;
    const platform = os.platform();
    
    // Windows पर PowerShell को proper way में start करें
    if (platform === 'win32') {
      shell = 'powershell.exe';
      console.log(`Using PowerShell for ${terminalId}`);
      
      // Windows के लिए specific options
      const ptyProcess = pty.spawn(shell, ['-NoLogo', '-NoExit'], {
        name: 'xterm-256color',
        cols: 80,
        rows: 30,
        cwd: process.env.HOME || process.env.USERPROFILE || process.cwd(),
        env: {
          ...process.env,
          TERM: 'xterm-256color',
          COLORTERM: 'truecolor'
        },
        // Windows के लिए important settings
        useConpty: false, // ConPTY को disable करें
        handleFlowControl: false
      });
      
      console.log(`Terminal ${terminalId} PID:`, ptyProcess.pid);
      
      // Store process reference
      terminalProcesses.set(terminalId, {
        process: ptyProcess,
        id: terminalId,
        windowId: window.id
      });
      
      // Handle terminal output
      ptyProcess.on('data', (data) => {
        if (window && !window.isDestroyed()) {
          window.webContents.send('terminal-data', { terminalId, data });
        }
      });
      
      // Handle process exit
      ptyProcess.on('exit', (code) => {
        console.log(`Terminal ${terminalId} process exited with code:`, code);
        
        // Process को map से remove करें
        if (terminalProcesses.has(terminalId)) {
          terminalProcesses.delete(terminalId);
        }
        
        if (window && !window.isDestroyed()) {
          window.webContents.send('terminal-exit', { terminalId, code });
        }
      });
      
      // Send welcome message after delay
      setTimeout(() => {
        if (ptyProcess && !ptyProcess.killed) {
          ptyProcess.write('cls\r');
          ptyProcess.write('echo "========================================="\r');
          ptyProcess.write(`echo "    HENU OS - TERMINAL ${terminalId}"\r`);
          ptyProcess.write('echo "========================================="\r');
          ptyProcess.write('echo.\r');
        }
      }, 800);
      
    } else {
      // Non-Windows platforms के लिए original code
      // ...
    }
    
  } catch (error) {
    console.error(`Failed to start terminal ${terminalId}:`, error);
  }
}

// killTerminal function को update करें
function killTerminal(terminalId) {
  const terminal = terminalProcesses.get(terminalId);
  if (terminal && terminal.process) {
    try {
      // Process को सही तरीके से kill करें
      terminal.process.kill();
      
      // थोड़ी देर wait करें
      setTimeout(() => {
        if (terminalProcesses.has(terminalId)) {
          terminalProcesses.delete(terminalId);
        }
      }, 100);
      
      console.log(`Terminal ${terminalId} killed`);
      return true;
    } catch (error) {
      console.error(`Error killing terminal ${terminalId}:`, error);
      return false;
    }
  }
  return false;
}

// IPC Handlers
ipcMain.on('terminal-write', (event, { terminalId, data }) => {
  console.log(`IPC: Writing to terminal ${terminalId}:`, data);
  const terminal = terminalProcesses.get(terminalId);
  if (terminal && terminal.process && terminal.process.write) {
    terminal.process.write(data);
  }
});

ipcMain.on('terminal-execute', (event, { terminalId, command }) => {
  console.log(`IPC: Executing command in terminal ${terminalId}:`, command);
  const terminal = terminalProcesses.get(terminalId);
  if (terminal && terminal.process && terminal.process.write) {
    terminal.process.write(command + '\r\n');
  }
});

ipcMain.on('terminal-clear', (event, terminalId) => {
  console.log(`IPC: Clearing terminal ${terminalId}`);
  const terminal = terminalProcesses.get(terminalId);
  if (terminal && terminal.process && terminal.process.write) {
    if (os.platform() === 'win32') {
      terminal.process.write('cls\r\n');
    } else {
      terminal.process.write('clear\r\n');
    }
  }
});

ipcMain.on('terminal-resize', (event, { terminalId, cols, rows }) => {
  const terminal = terminalProcesses.get(terminalId);
  if (terminal && terminal.process && terminal.process.resize) {
    terminal.process.resize(cols, rows);
  }
});

ipcMain.on('terminal-create', (event) => {
  terminalCounter++;
  const newTerminalId = `terminal-${terminalCounter}`;
  startTerminal(BrowserWindow.fromWebContents(event.sender), newTerminalId);
  
  // Send new terminal info to renderer
  event.sender.send('terminal-created', newTerminalId);
});

ipcMain.on('terminal-kill', (event, terminalId) => {
  const killed = killTerminal(terminalId);
  event.sender.send('terminal-killed', { terminalId, success: killed });
});

ipcMain.on('terminal-list', (event) => {
  const terminals = Array.from(terminalProcesses.keys());
  event.sender.send('terminal-list-response', terminals);
});

// App events
app.whenReady().then(() => {
  console.log('Electron app ready...');
  
  createWindow();
  
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // Kill all terminal processes
    terminalProcesses.forEach(proc => {
      if (proc.process && proc.process.kill) {
        proc.process.kill();
      }
    });
    terminalProcesses.clear();
    app.quit();
  }
});

app.on('before-quit', () => {
  terminalProcesses.forEach(proc => {
    if (proc.process && proc.process.kill) {
      proc.process.kill();
    }
  });
  terminalProcesses.clear();
});