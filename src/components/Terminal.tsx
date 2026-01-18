// ;;; terminal.tsx 
import { useState, useEffect, useRef, useCallback } from 'react';
import { ChevronRight, FolderOpen, File, Palette, Terminal as TerminalIcon, Plus, X, RefreshCw, Trash2, Code, AlertCircle, CheckCircle, Play, Settings } from 'lucide-react';

declare global {
  interface Window {
    electronAPI: {
      writeToTerminal: (terminalId: string, data: string) => void;
      executeCommand: (terminalId: string, command: string) => void;
      clearTerminal: (terminalId: string) => void;
      resizeTerminal: (terminalId: string, cols: number, rows: number) => void;
      createTerminal: () => void;
      killTerminal: (terminalId: string) => void;
      listTerminals: () => void;
      onTerminalData: (callback: (terminalId: string, data: string) => void) => void;
      onTerminalExit: (callback: (terminalId: string, code: number) => void) => void;
      onTerminalCreated: (callback: (terminalId: string) => void) => void;
      onTerminalKilled: (callback: (terminalId: string, success: boolean) => void) => void;
      onTerminalListResponse: (callback: (terminals: string[]) => void) => void;
      removeTerminalListeners: () => void;
    };
  }
}

interface TerminalTab {
  id: string;
  title: string;
  output: string[];
  isActive: boolean;
  currentDir: string;
  shellType: 'cmd' | 'powershell' | 'bash' | 'zsh' | 'git-bash';
  isReady: boolean;
  isProcessing: boolean;
  platform: 'windows' | 'mac' | 'linux';
  commandHistory: string[];
  historyIndex: number;
  createdAt: Date;
}

interface TerminalTheme {
  name: string;
  background: string;
  foreground: string;
  border: string;
  accent: string;
  userColor: string;
  pathColor: string;
  commandColor: string;
  cursorColor: string;
  font: string;
}

interface Problem {
  id: string;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  status: 'solved' | 'attempted' | 'not-started';
  category: string;
  testCases: TestCase[];
}

interface TestCase {
  input: string;
  expectedOutput: string;
  actualOutput?: string;
  passed?: boolean;
}

const terminalThemes: Record<string, TerminalTheme> = {
  henu: {
    name: 'HENU OS',
    background: 'bg-black/40',
    foreground: 'text-gray-300',
    border: 'border-red-900/30',
    accent: 'text-red-400',
    userColor: 'text-cyan-400',
    pathColor: 'text-yellow-400',
    commandColor: 'text-gray-100',
    cursorColor: 'caret-green-500',
    font: 'font-mono'
  },
  matrix: {
    name: 'Matrix',
    background: 'bg-black/90',
    foreground: 'text-green-500',
    border: 'border-green-900/50',
    accent: 'text-green-400',
    userColor: 'text-green-600',
    pathColor: 'text-green-400',
    commandColor: 'text-green-300',
    cursorColor: 'caret-green-400',
    font: 'font-mono'
  },
  cyberpunk: {
    name: 'Cyberpunk',
    background: 'bg-indigo-950/80',
    foreground: 'text-pink-300',
    border: 'border-yellow-500/30',
    accent: 'text-yellow-400',
    userColor: 'text-purple-400',
    pathColor: 'text-cyan-400',
    commandColor: 'text-white',
    cursorColor: 'caret-yellow-400',
    font: 'font-mono'
  },
  nord: {
    name: 'Nord',
    background: 'bg-[#2E3440]/90',
    foreground: 'text-[#D8DEE9]',
    border: 'border-[#4C566A]',
    accent: 'text-[#88C0D0]',
    userColor: 'text-[#81A1C1]',
    pathColor: 'text-[#A3BE8C]',
    commandColor: 'text-[#ECEFF4]',
    cursorColor: 'caret-[#88C0D0]',
    font: 'font-mono'
  },
  sunset: {
    name: 'Sunset',
    background: 'bg-orange-950/70',
    foreground: 'text-orange-100',
    border: 'border-orange-500/20',
    accent: 'text-orange-400',
    userColor: 'text-red-400',
    pathColor: 'text-yellow-400',
    commandColor: 'text-white',
    cursorColor: 'caret-red-500',
    font: 'font-mono'
  }
};

export const Terminal = () => {
  // State for terminal functionality
  const [tabs, setTabs] = useState<TerminalTab[]>([
    {
      id: 'terminal-1',
      title: 'Terminal 1',
      output: [],
      isActive: true,
      currentDir: 'C:\\Users\\DELL',
      shellType: 'powershell',
      isReady: false,
      isProcessing: false,
      platform: 'windows',
      commandHistory: [],
      historyIndex: -1,
      createdAt: new Date()
    }
  ]);
  
  // State for new UI features
  const [activeSection, setActiveSection] = useState<'terminal' | 'output' | 'problems'>('terminal');
  const [output, setOutput] = useState<string[]>([]);
  const [problems, setProblems] = useState<Problem[]>([
    {
      id: '1',
      title: 'Two Sum',
      description: 'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.',
      difficulty: 'easy',
      status: 'not-started',
      category: 'Arrays',
      testCases: [
        { input: '[2,7,11,15], 9', expectedOutput: '[0,1]' },
        { input: '[3,2,4], 6', expectedOutput: '[1,2]' },
        { input: '[3,3], 6', expectedOutput: '[0,1]' }
      ]
    },
    {
      id: '2',
      title: 'Reverse Linked List',
      description: 'Given the head of a singly linked list, reverse the list, and return the reversed list.',
      difficulty: 'medium',
      status: 'attempted',
      category: 'Linked Lists',
      testCases: [
        { input: '[1,2,3,4,5]', expectedOutput: '[5,4,3,2,1]' },
        { input: '[1,2]', expectedOutput: '[2,1]' },
        { input: '[]', expectedOutput: '[]' }
      ]
    },
    {
      id: '3',
      title: 'Binary Tree Inorder Traversal',
      description: 'Given the root of a binary tree, return the inorder traversal of its nodes values.',
      difficulty: 'easy',
      status: 'solved',
      category: 'Trees',
      testCases: [
        { input: '[1,null,2,3]', expectedOutput: '[1,3,2]' },
        { input: '[]', expectedOutput: '[]' },
        { input: '[1]', expectedOutput: '[1]' }
      ]
    }
  ]);
  
  const [selectedProblem, setSelectedProblem] = useState<Problem>(problems[0]);
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [input, setInput] = useState('');
  const [platform, setPlatform] = useState<'windows' | 'mac' | 'linux'>('windows');
  const [terminalCounter, setTerminalCounter] = useState(1);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [terminalTheme, setTerminalTheme] = useState<TerminalTheme>(terminalThemes.henu);
  const [user] = useState('henu');
  const [host] = useState('terminal');

  const terminalEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const outputEndRef = useRef<HTMLDivElement>(null);

  const activeTab = tabs.find(tab => tab.isActive) || tabs[0];
  const theme = terminalTheme;

  useEffect(() => {
    const userAgent = navigator.userAgent.toLowerCase();
    if (userAgent.includes('win')) {
      setPlatform('windows');
      updateTab('terminal-1', { 
        shellType: 'powershell',
        currentDir: 'C:\\Users\\DELL',
        platform: 'windows'
      });
    } else if (userAgent.includes('mac')) {
      setPlatform('mac');
      updateTab('terminal-1', { 
        shellType: 'zsh',
        currentDir: '~',
        platform: 'mac'
      });
    } else {
      setPlatform('linux');
      updateTab('terminal-1', { 
        shellType: 'bash',
        currentDir: '~',
        platform: 'linux'
      });
    }

    initTerminal();

    return () => {
      if (window.electronAPI) {
        window.electronAPI.removeTerminalListeners();
      }
    };
  }, []);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeTab?.output]);

  useEffect(() => {
    outputEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [output]);

  const initTerminal = () => {
    console.log('Initializing terminal connection...');
    
    if (!window.electronAPI) {
      console.error('Electron API not available');
      addOutputToTab('terminal-1', '❌ Error: Electron API not available. Please run in Electron environment.');
      return;
    }

    window.electronAPI.onTerminalData((terminalId: string, data: string) => {
      const cleanedData = data.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '');
      addOutputToTab(terminalId, cleanedData);
      updateTab(terminalId, { isReady: true, isProcessing: false });
      extractCurrentDirectory(terminalId, cleanedData);
      
      // Add to output section
      setOutput(prev => [...prev, cleanedData]);
    });

    window.electronAPI.onTerminalExit((terminalId: string, code: number) => {
      addOutputToTab(terminalId, `\n[Terminal session ended with code ${code}]`);
      updateTab(terminalId, { 
        isReady: false,
        isProcessing: false 
      });
    });

    window.electronAPI.onTerminalCreated((terminalId: string) => {
      const newTab: TerminalTab = {
        id: terminalId,
        title: `Terminal ${terminalCounter + 1}`,
        output: [],
        isActive: true,
        currentDir: platform === 'windows' ? 'C:\\Users\\DELL' : '~',
        shellType: platform === 'windows' ? 'powershell' : (platform === 'mac' ? 'zsh' : 'bash'),
        isReady: false,
        isProcessing: false,
        platform: platform,
        commandHistory: [],
        historyIndex: -1,
        createdAt: new Date()
      };
      
      setTabs(prev => prev.map(tab => ({ ...tab, isActive: false })));
      setTabs(prev => [...prev, newTab]);
      setTerminalCounter(prev => prev + 1);
    });

    window.electronAPI.onTerminalKilled((terminalId: string, success: boolean) => {
      console.log(`Terminal ${terminalId} killed successfully:`, success);
    });

    // Initial command
    setTimeout(() => {
      if (window.electronAPI) {
        window.electronAPI.executeCommand('terminal-1', 'echo "🚀 HENU OS Terminal - Ready"');
      }
    }, 1000);
  };

  const addOutputToTab = (terminalId: string, data: string) => {
    setTabs(prev => prev.map(tab => 
      tab.id === terminalId 
        ? { ...tab, output: [...tab.output, data] }
        : tab
    ));
  };

  const updateTab = (terminalId: string, updates: Partial<TerminalTab>) => {
    setTabs(prev => prev.map(tab => 
      tab.id === terminalId 
        ? { ...tab, ...updates }
        : tab
    ));
  };

  const removeTab = (terminalId: string) => {
    if (tabs.length <= 1) {
      alert('Cannot close the last terminal tab');
      return;
    }
    
    setTabs(prev => {
      const newTabs = prev.filter(tab => tab.id !== terminalId);
      
      if (prev.some(tab => tab.id === terminalId && tab.isActive)) {
        const nextTab = newTabs[0];
        if (nextTab) {
          newTabs[0].isActive = true;
        }
      }
      
      return newTabs;
    });
    
    if (window.electronAPI) {
      try {
        window.electronAPI.killTerminal(terminalId);
      } catch (error) {
        console.error('Error killing terminal:', error);
      }
    }
    
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
      }
    }, 50);
  };

  const extractCurrentDirectory = (terminalId: string, data: string) => {
    const lines = data.split('\n');
    const lastLine = lines[lines.length - 1]?.trim();
    
    if (!lastLine) return;

    const winCmdMatch = lastLine.match(/([A-Z]:\\.*?)>/);
    const psMatch = lastLine.match(/PS\s+([A-Z]:\\.*?)>/);
    const bashMatch = lastLine.match(/(?:[^@]+@[^:]+:)?([^$]+)\$/);

    let newDir = platform === 'windows' ? 'C:\\Users\\DELL' : '~';
    let newShellType: TerminalTab['shellType'] = platform === 'windows' ? 'powershell' : (platform === 'mac' ? 'zsh' : 'bash');

    if (winCmdMatch && winCmdMatch[1]) {
      newDir = winCmdMatch[1];
      newShellType = 'cmd';
    } else if (psMatch && psMatch[1]) {
      newDir = psMatch[1];
      newShellType = 'powershell';
    } else if (bashMatch && bashMatch[1]) {
      newDir = bashMatch[1].trim();
      newShellType = platform === 'mac' ? 'zsh' : 'bash';
    }

    updateTab(terminalId, { currentDir: newDir, shellType: newShellType });
  };

  const handleSubmit = useCallback((e?: React.FormEvent) => {
    if (e) e.preventDefault();
    
    const trimmedInput = input.trim();
    if (!trimmedInput || !window.electronAPI || !activeTab?.isReady) {
      return;
    }

    console.log(`Executing command in ${activeTab.id}:`, trimmedInput);
    
    updateTab(activeTab.id, { 
      commandHistory: [...activeTab.commandHistory, trimmedInput],
      historyIndex: -1
    });
    
    setCommandHistory(prev => [...prev, trimmedInput].slice(-100));
    
    window.electronAPI.executeCommand(activeTab.id, trimmedInput);
    updateTab(activeTab.id, { isProcessing: true });
    
    setInput('');
    setHistoryIndex(-1);
  }, [input, activeTab]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    } else if (e.key === 'Escape') {
      setInput('');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const commands = platform === 'windows' 
        ? ['dir', 'cd', 'cls', 'ipconfig', 'ping', 'tasklist', 'systeminfo', 'where', 'type']
        : ['ls', 'cd', 'clear', 'pwd', 'whoami', 'date', 'ps', 'which', 'cat'];
      
      const current = input.trim().toLowerCase();
      const match = commands.find(cmd => cmd.startsWith(current));
      if (match) {
        setInput(match + ' ');
      }
    } else if (e.ctrlKey && e.key === 'c') {
      e.preventDefault();
      if (window.electronAPI && activeTab) {
        window.electronAPI.writeToTerminal(activeTab.id, '\x03');
        addOutputToTab(activeTab.id, '^C');
      }
    } else if (e.ctrlKey && e.key === 'l') {
      e.preventDefault();
      handleClear();
    } else if (e.ctrlKey && e.key === 't') {
      e.preventDefault();
      createNewTerminal();
    } else if (e.ctrlKey && e.key === 'w') {
      e.preventDefault();
      if (activeTab) {
        removeTab(activeTab.id);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (commandHistory.length > 0) {
        const newIndex = historyIndex < commandHistory.length - 1 ? historyIndex + 1 : 0;
        setHistoryIndex(newIndex);
        setInput(commandHistory[commandHistory.length - 1 - newIndex]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex > 0) {
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        setInput(commandHistory[commandHistory.length - 1 - newIndex]);
      } else {
        setHistoryIndex(-1);
        setInput('');
      }
    }
  };

  const handleClear = () => {
    if (activeTab) {
      updateTab(activeTab.id, { output: [] });
      if (window.electronAPI) {
        window.electronAPI.clearTerminal(activeTab.id);
      }
    }
  };

  const createNewTerminal = () => {
    if (window.electronAPI) {
      window.electronAPI.createTerminal();
    }
  };

  const switchTab = (terminalId: string) => {
    setTabs(prev => prev.map(tab => ({
      ...tab,
      isActive: tab.id === terminalId
    })));
    setInput('');
    
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
      }
    }, 100);
  };

  const reconnectTerminal = () => {
    if (activeTab) {
      console.log(`Reconnecting terminal ${activeTab.id}...`);
      addOutputToTab(activeTab.id, '\n=== Reconnecting terminal... ===\n');
      updateTab(activeTab.id, { isReady: false });
      
      if (window.electronAPI) {
        window.electronAPI.executeCommand(activeTab.id, 'echo "Reconnecting..."');
      }
    }
  };

  const getCurrentDirectoryName = () => {
    if (!activeTab?.currentDir) return '~';
    if (activeTab.currentDir === '/' || activeTab.currentDir === '~') return activeTab.currentDir;
    
    const parts = activeTab.currentDir.split(/[\\/]/);
    return parts[parts.length - 1] || '~';
  };

  const runTests = () => {
    setIsRunningTests(true);
    
    // Simulate test execution
    setTimeout(() => {
      const updatedProblems = problems.map(problem => {
        if (problem.id === selectedProblem.id) {
          const updatedTestCases = problem.testCases.map(testCase => ({
            ...testCase,
            actualOutput: `Output for ${testCase.input}`,
            passed: Math.random() > 0.3 // Random pass/fail for demo
          }));
          
          const allPassed = updatedTestCases.every(tc => tc.passed);
          
          return {
            ...problem,
            status: allPassed ? 'solved' : 'attempted',
            testCases: updatedTestCases
          };
        }
        return problem;
      });
      
      setProblems(updatedProblems);
      setSelectedProblem(updatedProblems.find(p => p.id === selectedProblem.id)!);
      setIsRunningTests(false);
      
      // Add output to terminal
      if (window.electronAPI && activeTab) {
        window.electronAPI.executeCommand(activeTab.id, 'echo "Tests completed. Check output section for results."');
      }
    }, 2000);
  };

  const clearOutput = () => {
    setOutput([]);
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return 'text-green-500';
      case 'medium': return 'text-yellow-500';
      case 'hard': return 'text-red-500';
      default: return 'text-gray-500';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'solved': return 'text-green-500 bg-green-500/10';
      case 'attempted': return 'text-yellow-500 bg-yellow-500/10';
      case 'not-started': return 'text-gray-500 bg-gray-500/10';
      default: return 'text-gray-500 bg-gray-500/10';
    }
  };

  return (
    <div className={`h-full flex flex-col bg-transparent ${theme.font} text-sm`}>
      {/* Main Header */}
      <div className={`px-4 py-2 border-b ${theme.border} flex items-center justify-between ${theme.background}`}>
        <div className="flex items-center space-x-3">
          <TerminalIcon size={18} className={theme.accent} />
          <span className={`font-bold ${theme.foreground}`}>HENU OS Terminal</span>
          <span className={`text-xs px-2 py-1 rounded border ${theme.border}`}>
            {platform === 'windows' ? 'Windows' : platform === 'mac' ? 'macOS' : 'Linux'}
          </span>
        </div>
        
        <div className="flex items-center space-x-2">
          <button
            onClick={() => {
              const themeKeys = Object.keys(terminalThemes);
              const currentIndex = themeKeys.indexOf(theme.name.toLowerCase().replace(' ', ''));
              const nextTheme = themeKeys[(currentIndex + 1) % themeKeys.length];
              setTerminalTheme(terminalThemes[nextTheme]);
            }}
            className={`p-1.5 rounded hover:bg-black/20 ${theme.foreground}`}
            title="Change Theme"
          >
            <Palette size={14} />
          </button>
          
          <button
            onClick={reconnectTerminal}
            className={`p-1.5 rounded hover:bg-black/20 ${theme.foreground}`}
            title="Reconnect Terminal"
          >
            <RefreshCw size={14} />
          </button>
          
          <button
            onClick={createNewTerminal}
            className={`p-1.5 rounded hover:bg-black/20 ${theme.foreground}`}
            title="New Terminal (Ctrl+T)"
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className={`flex border-b ${theme.border} ${theme.background}`}>
        <button
          onClick={() => setActiveSection('terminal')}
          className={`flex-1 py-3 flex items-center justify-center space-x-2 ${
            activeSection === 'terminal' 
              ? `${theme.accent} border-b-2 ${theme.accent.replace('text', 'border')}`
              : `${theme.foreground} hover:bg-white/5`
          }`}
        >
          <TerminalIcon size={16} />
          <span>Terminal</span>
        </button>
        
        <button
          onClick={() => setActiveSection('output')}
          className={`flex-1 py-3 flex items-center justify-center space-x-2 ${
            activeSection === 'output' 
              ? `${theme.accent} border-b-2 ${theme.accent.replace('text', 'border')}`
              : `${theme.foreground} hover:bg-white/5`
          }`}
        >
          <Code size={16} />
          <span>Output</span>
        </button>
        
        <button
          onClick={() => setActiveSection('problems')}
          className={`flex-1 py-3 flex items-center justify-center space-x-2 ${
            activeSection === 'problems' 
              ? `${theme.accent} border-b-2 ${theme.accent.replace('text', 'border')}`
              : `${theme.foreground} hover:bg-white/5`
          }`}
        >
          <AlertCircle size={16} />
          <span>Problems</span>
        </button>
      </div>

      {/* Terminal Tabs (Only show when terminal section is active) */}
      {activeSection === 'terminal' && tabs.length > 1 && (
        <div className={`px-4 py-1 border-b ${theme.border} flex items-center space-x-1 overflow-x-auto ${theme.background}`}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => switchTab(tab.id)}
              className={`px-3 py-1 rounded flex items-center space-x-2 text-xs transition-all ${
                tab.isActive
                  ? `${theme.accent} bg-white/10`
                  : `${theme.foreground} hover:bg-white/5`
              }`}
            >
              <div className={`w-1.5 h-1.5 rounded-full ${tab.isReady ? 'bg-green-500' : 'bg-red-500'}`} />
              <span>{tab.title}</span>
              {tabs.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removeTab(tab.id);
                  }}
                  className="p-0.5 rounded hover:bg-white/10"
                >
                  <X size={10} />
                </button>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden">
        {/* Terminal Section */}
        {activeSection === 'terminal' && (
          <div className={`h-full flex flex-col ${theme.background}`}>
            {/* Terminal Body */}
            <div className={`flex-1 overflow-auto p-4`}>
              {/* Welcome Message */}
              {activeTab?.output.length === 0 && (
                <div className="text-green-400 mb-6">
                  <div className="text-xl mb-2">🚀 HENU Terminal v2.0</div>
                  <div className="text-gray-400 text-sm mb-4">
                    AI-Powered Development Environment • Type <span className="text-yellow-400">'help'</span> to begin
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <div className={`p-3 rounded border ${theme.border}`}>
                      <div className="text-cyan-400 text-xs mb-1">📁 File System</div>
                      <div className="text-gray-400 text-xs">Create, edit, delete files</div>
                    </div>
                    <div className={`p-3 rounded border ${theme.border}`}>
                      <div className="text-purple-400 text-xs mb-1">🤖 AI Tools</div>
                      <div className="text-gray-400 text-xs">Code analysis & generation</div>
                    </div>
                    <div className={`p-3 rounded border ${theme.border}`}>
                      <div className="text-yellow-400 text-xs mb-1">⚡ Quick Access</div>
                      <div className="text-gray-400 text-xs">Tab autocomplete, History</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Terminal Output */}
              <div className="space-y-4">
                {activeTab?.output.map((line, i) => (
                  <div key={i} className="whitespace-pre-wrap break-all">
                    <span className={theme.foreground}>{line}</span>
                  </div>
                ))}
                
                {/* Processing Indicator */}
                {activeTab?.isProcessing && (
                  <div className="flex items-center gap-2">
                    <div className="flex space-x-1">
                      <div className={`w-1.5 h-1.5 rounded-full ${theme.accent} animate-bounce`}></div>
                      <div className={`w-1.5 h-1.5 rounded-full ${theme.accent} animate-bounce`} style={{ animationDelay: '0.1s' }}></div>
                      <div className={`w-1.5 h-1.5 rounded-full ${theme.accent} animate-bounce`} style={{ animationDelay: '0.2s' }}></div>
                    </div>
                    <span className={theme.foreground}>Processing command...</span>
                  </div>
                )}
              </div>

              {/* Input Area */}
              <div className="mt-4">
                <div className="flex items-start space-x-2 mb-2">
                  <div className={`flex items-center space-x-2 ${theme.userColor} flex-shrink-0 pt-1`}>
                    <ChevronRight size={14} />
                    <span className="font-bold">{user}</span>
                    <span className="text-gray-500">@</span>
                    <span className="font-bold">{host}</span>
                    <span className="text-gray-500">:</span>
                    <span className={theme.pathColor}>{getCurrentDirectoryName()}</span>
                    <span className="text-gray-500">$</span>
                  </div>

                  <form onSubmit={handleSubmit} className="flex-1 relative min-w-0">
                    <input
                      ref={inputRef}
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className={`w-full bg-transparent ${theme.commandColor} focus:outline-none ${theme.cursorColor} placeholder-gray-600`}
                      placeholder={activeTab?.isReady ? "Type command here..." : "Connecting..."}
                      disabled={!activeTab?.isReady}
                      autoFocus
                      spellCheck={false}
                    />
                  </form>
                </div>
              </div>

              <div ref={terminalEndRef} />
            </div>
          </div>
        )}

        {/* Output Section */}
        {activeSection === 'output' && (
          <div className={`h-full flex flex-col ${theme.background}`}>
            <div className="px-4 py-3 border-b ${theme.border} flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Code size={16} className={theme.accent} />
                <span className={theme.foreground}>Program Output</span>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={clearOutput}
                  className={`px-3 py-1 text-xs rounded border ${theme.border} ${theme.foreground} hover:bg-white/5`}
                >
                  Clear Output
                </button>
                <button
                  onClick={() => {
                    if (window.electronAPI && activeTab) {
                      window.electronAPI.executeCommand(activeTab.id, 'echo "Running tests..."');
                    }
                  }}
                  className={`px-3 py-1 text-xs rounded bg-green-600 text-white hover:bg-green-700`}
                >
                  Run Tests
                </button>
              </div>
            </div>
            
            <div className="flex-1 overflow-auto p-4">
              {output.length === 0 ? (
                <div className="h-full flex items-center justify-center text-gray-500">
                  <div className="text-center">
                    <Code size={48} className="mx-auto mb-4 opacity-20" />
                    <p>No output yet. Run a program or execute commands in the terminal.</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {output.map((line, i) => (
                    <div key={i} className="whitespace-pre-wrap break-all font-mono">
                      <span className={line.includes('ERROR') || line.includes('error') || line.includes('Error') 
                        ? 'text-red-400' 
                        : line.includes('WARNING') || line.includes('warning') || line.includes('Warning')
                        ? 'text-yellow-400'
                        : 'text-gray-300'
                      }>
                        {line}
                      </span>
                    </div>
                  ))}
                  <div ref={outputEndRef} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Problems Section */}
        {activeSection === 'problems' && (
          <div className="h-full flex">
            {/* Problems List */}
            <div className={`w-1/3 border-r ${theme.border} flex flex-col ${theme.background}`}>
              <div className="px-4 py-3 border-b ${theme.border}">
                <h3 className={`font-bold ${theme.foreground}`}>Coding Problems</h3>
                <p className="text-xs text-gray-500 mt-1">Select a problem to view details</p>
              </div>
              
              <div className="flex-1 overflow-auto">
                {problems.map((problem) => (
                  <div
                    key={problem.id}
                    onClick={() => setSelectedProblem(problem)}
                    className={`p-4 border-b ${theme.border} cursor-pointer hover:bg-white/5 ${
                      selectedProblem.id === problem.id ? 'bg-white/10' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className={`font-medium ${theme.foreground}`}>{problem.title}</span>
                      <span className={`px-2 py-1 rounded text-xs ${getStatusColor(problem.status)}`}>
                        {problem.status.replace('-', ' ')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className={`text-xs ${getDifficultyColor(problem.difficulty)}`}>
                        {problem.difficulty.toUpperCase()}
                      </span>
                      <span className="text-xs text-gray-500">{problem.category}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Problem Details */}
            <div className={`flex-1 flex flex-col ${theme.background}`}>
              <div className="px-4 py-3 border-b ${theme.border} flex items-center justify-between">
                <div>
                  <h3 className={`text-lg font-bold ${theme.foreground}`}>{selectedProblem.title}</h3>
                  <div className="flex items-center space-x-3 mt-1">
                    <span className={`text-sm ${getDifficultyColor(selectedProblem.difficulty)}`}>
                      {selectedProblem.difficulty.toUpperCase()}
                    </span>
                    <span className="text-sm text-gray-500">{selectedProblem.category}</span>
                    <span className={`text-sm px-2 py-1 rounded ${getStatusColor(selectedProblem.status)}`}>
                      {selectedProblem.status.replace('-', ' ')}
                    </span>
                  </div>
                </div>
                
                <button
                  onClick={runTests}
                  disabled={isRunningTests}
                  className={`px-4 py-2 rounded flex items-center space-x-2 ${
                    isRunningTests 
                      ? 'bg-gray-600 cursor-not-allowed' 
                      : 'bg-green-600 hover:bg-green-700'
                  } text-white`}
                >
                  {isRunningTests ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      <span>Running...</span>
                    </>
                  ) : (
                    <>
                      <Play size={16} />
                      <span>Run Tests</span>
                    </>
                  )}
                </button>
              </div>

              {/* Problem Description */}
              <div className="p-6 border-b ${theme.border}">
                <h4 className={`font-bold mb-3 ${theme.foreground}`}>Description</h4>
                <p className="text-gray-300 whitespace-pre-wrap">{selectedProblem.description}</p>
              </div>

              {/* Test Cases */}
              <div className="flex-1 p-6 overflow-auto">
                <h4 className={`font-bold mb-4 ${theme.foreground}`}>Test Cases</h4>
                <div className="space-y-4">
                  {selectedProblem.testCases.map((testCase, index) => (
                    <div key={index} className={`p-4 rounded border ${theme.border}`}>
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-medium text-gray-300">Test Case {index + 1}</span>
                        {testCase.passed !== undefined && (
                          <div className={`flex items-center space-x-2 ${
                            testCase.passed ? 'text-green-400' : 'text-red-400'
                          }`}>
                            {testCase.passed ? <CheckCircle size={16} /> : <X size={16} />}
                            <span>{testCase.passed ? 'Passed' : 'Failed'}</span>
                          </div>
                        )}
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs text-gray-500 block mb-1">Input</label>
                          <div className={`p-2 rounded bg-black/30 font-mono text-sm ${theme.foreground}`}>
                            {testCase.input}
                          </div>
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 block mb-1">Expected Output</label>
                          <div className={`p-2 rounded bg-black/30 font-mono text-sm ${theme.foreground}`}>
                            {testCase.expectedOutput}
                          </div>
                        </div>
                      </div>
                      
                      {testCase.actualOutput && (
                        <div className="mt-3">
                          <label className="text-xs text-gray-500 block mb-1">Actual Output</label>
                          <div className={`p-2 rounded bg-black/30 font-mono text-sm ${
                            testCase.passed ? 'text-green-400' : 'text-red-400'
                          }`}>
                            {testCase.actualOutput}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Terminal Footer */}
      <div className={`px-4 py-2 border-t ${theme.border} flex items-center justify-between text-xs text-gray-600 ${theme.background}`}>
        <div className="flex items-center space-x-4 overflow-x-auto">
          <div className="flex items-center space-x-2">
            <Palette size={12} className={theme.accent} />
            <span className="hidden sm:inline">Theme: {theme.name}</span>
          </div>
          <div className="flex items-center space-x-1">
            <FolderOpen size={12} />
            <span>{activeTab?.currentDir || '~'}</span>
          </div>
          <div className="flex items-center space-x-1">
            <File size={12} />
            <span>{commandHistory.length} logs</span>
          </div>
          <div className="flex items-center space-x-1">
            <div className={`w-2 h-2 rounded-full ${activeTab?.isReady ? 'bg-green-500' : 'bg-red-500'}`} />
            <span>{activeTab?.isReady ? 'Connected' : 'Disconnected'}</span>
          </div>
        </div>
        <div className="font-mono text-gray-500">
          {tabs.length} terminal{tabs.length !== 1 ? 's' : ''} • {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>
    </div>
  );
};