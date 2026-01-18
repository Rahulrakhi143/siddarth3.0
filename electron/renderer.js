// Wait for DOM to load
document.addEventListener('DOMContentLoaded', () => {
  console.log('DOM loaded, initializing terminal...');
  
  // Load xterm CSS
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://cdn.jsdelivr.net/npm/xterm@4.19.0/css/xterm.css';
  document.head.appendChild(link);
  
  // Initialize terminal after CSS loads
  link.onload = initializeTerminal;
});

function initializeTerminal() {
  console.log('Initializing xterm...');
  
  // Dynamically load xterm
  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/npm/xterm@4.19.0/lib/xterm.min.js';
  script.onload = () => {
    const fitAddonScript = document.createElement('script');
    fitAddonScript.src = 'https://cdn.jsdelivr.net/npm/xterm-addon-fit@0.5.0/lib/xterm-addon-fit.min.js';
    fitAddonScript.onload = setupTerminal;
    document.head.appendChild(fitAddonScript);
  };
  document.head.appendChild(script);
}

function setupTerminal() {
  try {
    // Create terminal
    const term = new window.Terminal({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: 'Consolas, "Courier New", monospace',
      theme: {
        background: '#0c0c0c',
        foreground: '#ffffff'
      }
    });
    
    // Add fit addon
    const fitAddon = new window.FitAddon.FitAddon();
    term.loadAddon(fitAddon);
    
    // Open terminal in container
    const terminalContainer = document.getElementById('terminal');
    term.open(terminalContainer);
    fitAddon.fit();
    
    // Focus terminal
    term.focus();
    
    console.log('Terminal created successfully');
    
    // Handle terminal input
    term.onData((data) => {
      console.log('Sending to terminal:', data);
      window.electronAPI.sendToTerminal(data);
    });
    
    term.onKey((e) => {
      const ev = e.domEvent;
      
      // Handle special keys
      if (ev.ctrlKey && ev.key === 'c') {
        // Ctrl+C
        window.electronAPI.sendToTerminal('\x03');
      } else if (ev.ctrlKey && ev.key === 'l') {
        // Ctrl+L - Clear
        term.clear();
        window.electronAPI.sendClear();
      }
    });
    
    // Handle terminal output
    window.electronAPI.onTerminalData((data) => {
      console.log('Received from terminal:', data.substring(0, 50));
      term.write(data);
    });
    
    // Handle resize
    window.addEventListener('resize', () => {
      fitAddon.fit();
      const dims = fitAddon.proposeDimensions();
      if (dims) {
        window.electronAPI.sendResize(dims.cols, dims.rows);
      }
    });
    
    // Initial resize
    const dims = fitAddon.proposeDimensions();
    if (dims) {
      window.electronAPI.sendResize(dims.cols, dims.rows);
    }
    
    // Store terminal globally for debugging
    window.term = term;
    window.fitAddon = fitAddon;
    
    // Setup UI listeners
    setupUIListeners(term);
    
  } catch (error) {
    console.error('Failed to setup terminal:', error);
    document.getElementById('terminal').innerHTML = `
      <div style="color: red; padding: 20px;">
        <h3>Terminal initialization failed</h3>
        <p>${error.message}</p>
        <p>Please check console for details</p>
      </div>
    `;
  }
}

function setupUIListeners(term) {
  // Command input
  const commandInput = document.getElementById('commandInput');
  const runButton = document.getElementById('runButton');
  const clearButton = document.getElementById('clearButton');
  
  // Run command button
  runButton.addEventListener('click', () => {
    const command = commandInput.value.trim();
    if (command) {
      console.log('Running command:', command);
      window.electronAPI.executeCommand(command);
      commandInput.value = '';
      term.focus();
    }
  });
  
  // Enter key in input
  commandInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      runButton.click();
    }
  });
  
  // Clear terminal
  clearButton.addEventListener('click', () => {
    term.clear();
    window.electronAPI.sendClear();
  });
  
  // Quick command buttons
  document.querySelectorAll('.quickCmd').forEach(button => {
    button.addEventListener('click', (e) => {
      const cmd = e.target.dataset.cmd;
      if (cmd) {
        window.electronAPI.executeCommand(cmd);
        commandInput.value = cmd;
      }
    });
  });
  
  // Focus terminal when clicking anywhere
  document.addEventListener('click', () => {
    term.focus();
  });
}