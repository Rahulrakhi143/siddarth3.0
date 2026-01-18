import React, { createContext, useContext, useReducer, useState, ReactNode, useEffect, useCallback } from 'react';

// File System Access API types
interface FileSystemHandle {
  kind: 'file' | 'directory';
  name: string;
}

interface FileHandle extends FileSystemHandle {
  kind: 'file';
  getFile(): Promise<File>;
  createWritable(): Promise<FileSystemWritableFileStream>;
}

interface DirectoryHandle extends FileSystemHandle {
  kind: 'directory';
  entries(): AsyncIterableIterator<[string, FileHandle | DirectoryHandle]>;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirectoryHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandle>;
  removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>;
}

// Updated Types
interface FileSystemNode {
  id: string;
  name: string;
  type: 'file' | 'directory';
  content?: string;
  size?: number;
  modified: Date;
  parentId?: string;
  children?: FileSystemNode[];
  icon?: React.ReactNode;
  path?: string;
  tags?: string[];
  favorite?: boolean;
  pinned?: boolean;
  locked?: boolean;
  description?: string;
  handle?: any; // FileSystem handle
  isLoaded?: boolean;
  mimeType?: string;
}

interface TerminalHistoryItem {
  command: string;
  output: string;
  timestamp: Date;
}

interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

// File Explorer State Types
interface FileHandleStore {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'directory';
  lastOpened: string;
  handle?: any;
}

interface FileExplorerState {
  rootDirectoryHandle: any | null;
  directoryHandles: Map<string, any>;
  fileHandles: Map<string, any>;
  fileSystem: FileSystemNode[];
  currentPath: string;
  selectedNodeId: string | null;
  expanded: Set<string>;
  activeFile: FileSystemNode | null;
  multiSelect: Set<string>;
  recentFolders: FileHandleStore[];
  showHidden: boolean;
  viewMode: 'list' | 'grid';
  sortBy: 'name' | 'type' | 'modified' | 'size';
  sortOrder: 'asc' | 'desc';
  filterType: 'all' | 'files' | 'folders';
  showInfoPanel: boolean;
}

// OS State includes FileExplorerState
interface OSState extends FileExplorerState {
  terminalHistory: TerminalHistoryItem[];
  aiMessages: AIMessage[];
  sidebarCollapsed: boolean;
  terminalCollapsed: boolean;
  rightPanelCollapsed: boolean;
}

// Initial File System
const initialFileSystem: FileSystemNode[] = [
  {
    id: '1',
    name: 'home',
    type: 'directory',
    modified: new Date(),
    path: '/home',
    children: [
      {
        id: '2',
        name: 'user',
        type: 'directory',
        modified: new Date(),
        parentId: '1',
        path: '/home/user',
        children: [
          { 
            id: '3', 
            name: 'Documents', 
            type: 'directory', 
            modified: new Date(), 
            parentId: '2',
            path: '/home/user/Documents',
            children: [],
            tags: ['docs', 'work']
          },
          { 
            id: '4', 
            name: 'Downloads', 
            type: 'directory', 
            modified: new Date(), 
            parentId: '2',
            path: '/home/user/Downloads',
            children: [],
            tags: ['downloads']
          },
          { 
            id: '5', 
            name: 'Projects', 
            type: 'directory', 
            modified: new Date(), 
            parentId: '2',
            path: '/home/user/Projects',
            children: [],
            tags: ['code', 'projects'],
            favorite: true
          },
          { 
            id: '6', 
            name: 'README.md', 
            type: 'file', 
            content: '# Welcome to HENU OS\n\nThis is your home directory.\n\n## Available Commands\n- help: Show all commands\n- ls: List files\n- cd: Change directory\n- mkdir: Create directory\n- touch: Create file\n- rm: Remove file\n- cat: View file\n- henu: AI tools', 
            size: 256,
            modified: new Date(),
            parentId: '2',
            path: '/home/user/README.md',
            tags: ['documentation', 'readme'],
            favorite: true
          },
          { 
            id: '7', 
            name: '.config', 
            type: 'directory', 
            modified: new Date(), 
            parentId: '2',
            path: '/home/user/.config',
            children: [],
            tags: ['config', 'hidden']
          },
          { 
            id: '8', 
            name: 'script.js', 
            type: 'file', 
            content: 'console.log("Hello HENU OS!");\n\nfunction greet() {\n  return "Welcome to the terminal!";\n}\n\ngreet();', 
            size: 128,
            modified: new Date(),
            parentId: '2',
            path: '/home/user/script.js',
            tags: ['javascript', 'code']
          },
        ]
      }
    ]
  },
  {
    id: '9',
    name: 'etc',
    type: 'directory',
    modified: new Date(),
    path: '/etc',
    children: [
      { 
        id: '10', 
        name: 'config.json', 
        type: 'file', 
        content: '{\n  "theme": "dark",\n  "aiEnabled": true,\n  "terminalType": "bash"\n}', 
        size: 128,
        modified: new Date(),
        parentId: '9',
        path: '/etc/config.json',
        tags: ['configuration', 'system']
      }
    ]
  },
  { 
    id: '11', 
    name: 'var', 
    type: 'directory', 
    modified: new Date(),
    path: '/var',
    children: [],
    tags: ['system', 'logs']
  },
  { 
    id: '12', 
    name: 'tmp', 
    type: 'directory', 
    modified: new Date(),
    path: '/tmp',
    children: [],
    tags: ['temporary', 'system']
  },
  { 
    id: '13', 
    name: 'bin', 
    type: 'directory', 
    modified: new Date(),
    path: '/bin',
    children: [],
    tags: ['binaries', 'system']
  },
];

const initialFileExplorerState: FileExplorerState = {
  rootDirectoryHandle: null,
  directoryHandles: new Map(),
  fileHandles: new Map(),
  fileSystem: initialFileSystem,
  currentPath: '/home/user',
  selectedNodeId: null,
  expanded: new Set(['1', '2']),
  activeFile: null,
  multiSelect: new Set(),
  recentFolders: [],
  showHidden: false,
  viewMode: 'list',
  sortBy: 'name',
  sortOrder: 'asc',
  filterType: 'all',
  showInfoPanel: true,
};

const initialState: OSState = {
  ...initialFileExplorerState,
  terminalHistory: [],
  aiMessages: [],
  sidebarCollapsed: false,
  terminalCollapsed: false,
  rightPanelCollapsed: false,
};

// Action Types
type OSAction =
  // File System Actions
  | { type: 'SET_ROOT_DIRECTORY_HANDLE'; payload: any | null }
  | { type: 'SET_DIRECTORY_HANDLES'; payload: Map<string, any> }
  | { type: 'SET_FILE_HANDLES'; payload: Map<string, any> }
  | { type: 'SET_FILE_SYSTEM'; payload: FileSystemNode[] }
  | { type: 'UPDATE_FILE_SYSTEM'; payload: FileSystemNode[] }
  | { type: 'SET_CURRENT_PATH'; payload: string }
  | { type: 'SET_SELECTED_NODE'; payload: string | null }
  | { type: 'SET_EXPANDED'; payload: Set<string> }
  | { type: 'SET_ACTIVE_FILE'; payload: FileSystemNode | null }
  | { type: 'SET_MULTI_SELECT'; payload: Set<string> }
  | { type: 'ADD_RECENT_FOLDER'; payload: FileHandleStore }
  | { type: 'SET_RECENT_FOLDERS'; payload: FileHandleStore[] }
  | { type: 'SET_SHOW_HIDDEN'; payload: boolean }
  | { type: 'SET_VIEW_MODE'; payload: 'list' | 'grid' }
  | { type: 'SET_SORT_BY'; payload: 'name' | 'type' | 'modified' | 'size' }
  | { type: 'SET_SORT_ORDER'; payload: 'asc' | 'desc' }
  | { type: 'SET_FILTER_TYPE'; payload: 'all' | 'files' | 'folders' }
  | { type: 'SET_SHOW_INFO_PANEL'; payload: boolean }
  // Terminal Actions
  | { type: 'ADD_TERMINAL_COMMAND'; payload: { command: string; output: string } }
  | { type: 'CLEAR_TERMINAL' }
  // AI Actions
  | { type: 'ADD_AI_MESSAGE'; payload: { role: 'user' | 'assistant'; content: string } }
  | { type: 'CLEAR_AI_MESSAGES' }
  // File Operations
  | { type: 'CREATE_FILE'; payload: { name: string; content?: string; parentId?: string } }
  | { type: 'CREATE_DIRECTORY'; payload: { name: string; parentId?: string } }
  | { type: 'DELETE_NODE'; payload: string }
  | { type: 'UPDATE_FILE_CONTENT'; payload: { id: string; content: string } }
  | { type: 'UPDATE_NODE'; payload: { id: string; updates: Partial<FileSystemNode> } }
  | { type: 'MOVE_NODE'; payload: { nodeId: string; targetParentId: string } }
  // Layout Actions
  | { type: 'SET_SIDEBAR_COLLAPSED'; payload: boolean }
  | { type: 'SET_TERMINAL_COLLAPSED'; payload: boolean }
  | { type: 'SET_RIGHT_PANEL_COLLAPSED'; payload: boolean }
  | { type: 'TOGGLE_EXPAND'; payload: string }
  | { type: 'TOGGLE_MULTI_SELECT'; payload: string };

// Enhanced Reducer
const osReducer = (state: OSState, action: OSAction): OSState => {
  switch (action.type) {
    // File System Actions
    case 'SET_ROOT_DIRECTORY_HANDLE':
      return { ...state, rootDirectoryHandle: action.payload };
    
    case 'SET_DIRECTORY_HANDLES':
      return { ...state, directoryHandles: action.payload };
    
    case 'SET_FILE_HANDLES':
      return { ...state, fileHandles: action.payload };
    
    case 'SET_FILE_SYSTEM':
      return { ...state, fileSystem: action.payload };
    
    case 'UPDATE_FILE_SYSTEM':
      return { ...state, fileSystem: action.payload };
    
    case 'SET_CURRENT_PATH':
      return { ...state, currentPath: action.payload };
    
    case 'SET_SELECTED_NODE':
      return { ...state, selectedNodeId: action.payload };
    
    case 'SET_EXPANDED':
      return { ...state, expanded: action.payload };
    
    case 'SET_ACTIVE_FILE':
      return { ...state, activeFile: action.payload };
    
    case 'SET_MULTI_SELECT':
      return { ...state, multiSelect: action.payload };
    
    case 'ADD_RECENT_FOLDER': {
      const updatedRecent = [
        action.payload,
        ...state.recentFolders.filter(f => f.id !== action.payload.id).slice(0, 4)
      ];
      return { ...state, recentFolders: updatedRecent };
    }
    
    case 'SET_RECENT_FOLDERS':
      return { ...state, recentFolders: action.payload };
    
    case 'SET_SHOW_HIDDEN':
      return { ...state, showHidden: action.payload };
    
    case 'SET_VIEW_MODE':
      return { ...state, viewMode: action.payload };
    
    case 'SET_SORT_BY':
      return { ...state, sortBy: action.payload };
    
    case 'SET_SORT_ORDER':
      return { ...state, sortOrder: action.payload };
    
    case 'SET_FILTER_TYPE':
      return { ...state, filterType: action.payload };
    
    case 'SET_SHOW_INFO_PANEL':
      return { ...state, showInfoPanel: action.payload };
    
    // Terminal Actions
    case 'ADD_TERMINAL_COMMAND':
      return {
        ...state,
        terminalHistory: [
          ...state.terminalHistory,
          {
            command: action.payload.command,
            output: action.payload.output,
            timestamp: new Date(),
          },
        ],
      };
    
    case 'CLEAR_TERMINAL':
      return { ...state, terminalHistory: [] };
    
    // AI Actions
    case 'ADD_AI_MESSAGE':
      return {
        ...state,
        aiMessages: [
          ...state.aiMessages,
          {
            id: Date.now().toString(),
            role: action.payload.role,
            content: action.payload.content,
            timestamp: new Date(),
          },
        ],
      };
    
    case 'CLEAR_AI_MESSAGES':
      return { ...state, aiMessages: [] };
    
    // File Operations
    case 'CREATE_FILE': {
      const newFile: FileSystemNode = {
        id: Date.now().toString(),
        name: action.payload.name,
        type: 'file',
        content: action.payload.content || '',
        size: (action.payload.content || '').length,
        modified: new Date(),
        parentId: action.payload.parentId || '2',
        tags: [],
        favorite: false,
        pinned: false,
        locked: false,
      };
      
      const updateFileSystem = (nodes: FileSystemNode[]): FileSystemNode[] => {
        return nodes.map(node => {
          if (node.id === action.payload.parentId || (!action.payload.parentId && node.id === '2')) {
            const children = [...(node.children || []), newFile];
            return {
              ...node,
              children,
              modified: new Date(),
            };
          }
          if (node.children) {
            return {
              ...node,
              children: updateFileSystem(node.children),
            };
          }
          return node;
        });
      };
      
      return {
        ...state,
        fileSystem: updateFileSystem(state.fileSystem),
      };
    }
    
    case 'CREATE_DIRECTORY': {
      const newDir: FileSystemNode = {
        id: Date.now().toString(),
        name: action.payload.name,
        type: 'directory',
        modified: new Date(),
        parentId: action.payload.parentId || '2',
        children: [],
        tags: [],
        favorite: false,
        pinned: false,
        locked: false,
      };
      
      const updateFileSystem = (nodes: FileSystemNode[]): FileSystemNode[] => {
        return nodes.map(node => {
          if (node.id === action.payload.parentId || (!action.payload.parentId && node.id === '2')) {
            const children = [...(node.children || []), newDir];
            return {
              ...node,
              children,
              modified: new Date(),
            };
          }
          if (node.children) {
            return {
              ...node,
              children: updateFileSystem(node.children),
            };
          }
          return node;
        });
      };
      
      return {
        ...state,
        fileSystem: updateFileSystem(state.fileSystem),
      };
    }
    
    case 'DELETE_NODE': {
      const deleteNodeRecursive = (nodes: FileSystemNode[]): FileSystemNode[] => {
        return nodes.filter(node => {
          if (node.id === action.payload) return false;
          if (node.children) {
            node.children = deleteNodeRecursive(node.children);
          }
          return true;
        });
      };
      
      return {
        ...state,
        fileSystem: deleteNodeRecursive(state.fileSystem),
        activeFile: state.activeFile?.id === action.payload ? null : state.activeFile,
        selectedNodeId: state.selectedNodeId === action.payload ? null : state.selectedNodeId,
      };
    }
    
    case 'UPDATE_FILE_CONTENT': {
      const updateFileRecursive = (nodes: FileSystemNode[]): FileSystemNode[] => {
        return nodes.map(node => {
          if (node.id === action.payload.id && node.type === 'file') {
            return {
              ...node,
              content: action.payload.content,
              size: action.payload.content.length,
              modified: new Date(),
            };
          }
          if (node.children) {
            return {
              ...node,
              children: updateFileRecursive(node.children),
            };
          }
          return node;
        });
      };
      
      const updatedFileSystem = updateFileRecursive(state.fileSystem);
      const updatedFile = updatedFileSystem
        .flatMap(n => [n, ...(n.children || [])])
        .find(f => f.id === action.payload.id);
      
      return {
        ...state,
        fileSystem: updatedFileSystem,
        activeFile: updatedFile || state.activeFile,
      };
    }

    case 'UPDATE_NODE': {
      const updateNodeRecursive = (nodes: FileSystemNode[]): FileSystemNode[] => {
        return nodes.map(node => {
          if (node.id === action.payload.id) {
            return {
              ...node,
              ...action.payload.updates,
              modified: new Date(),
            };
          }
          if (node.children) {
            return {
              ...node,
              children: updateNodeRecursive(node.children),
            };
          }
          return node;
        });
      };

      const updatedFileSystem = updateNodeRecursive(state.fileSystem);
      const updatedFile = updatedFileSystem
        .flatMap(n => [n, ...(n.children || [])])
        .find(f => f.id === action.payload.id);

      return {
        ...state,
        fileSystem: updatedFileSystem,
        activeFile: updatedFile || state.activeFile,
      };
    }

    case 'MOVE_NODE': {
      const { nodeId, targetParentId } = action.payload;
      
      // Find the node to move
      let nodeToMove: FileSystemNode | null = null;
      let sourceParentId: string | undefined;
      
      const findAndRemoveNode = (nodes: FileSystemNode[]): FileSystemNode[] => {
        return nodes.filter(node => {
          if (node.id === nodeId) {
            nodeToMove = { ...node };
            sourceParentId = node.parentId;
            return false;
          }
          if (node.children) {
            node.children = findAndRemoveNode(node.children);
          }
          return true;
        });
      };

      // Remove from source
      const fileSystemWithoutNode = findAndRemoveNode(state.fileSystem);
      
      if (!nodeToMove) {
        return state;
      }

      // Update node with new parent
      nodeToMove = {
        ...nodeToMove,
        parentId: targetParentId,
        modified: new Date(),
      };

      // Add to target
      const addToTarget = (nodes: FileSystemNode[]): FileSystemNode[] => {
        return nodes.map(node => {
          if (node.id === targetParentId) {
            return {
              ...node,
              children: [...(node.children || []), nodeToMove!],
              modified: new Date(),
            };
          }
          if (node.children) {
            return {
              ...node,
              children: addToTarget(node.children),
            };
          }
          return node;
        });
      };

      const finalFileSystem = addToTarget(fileSystemWithoutNode);
      
      return {
        ...state,
        fileSystem: finalFileSystem,
      };
    }
    
    // Layout Actions
    case 'SET_SIDEBAR_COLLAPSED':
      return { ...state, sidebarCollapsed: action.payload };
    
    case 'SET_TERMINAL_COLLAPSED':
      return { ...state, terminalCollapsed: action.payload };
    
    case 'SET_RIGHT_PANEL_COLLAPSED':
      return { ...state, rightPanelCollapsed: action.payload };
    
    case 'TOGGLE_EXPAND': {
      const next = new Set(state.expanded);
      if (next.has(action.payload)) {
        next.delete(action.payload);
      } else {
        next.add(action.payload);
      }
      return { ...state, expanded: next };
    }
    
    case 'TOGGLE_MULTI_SELECT': {
      const next = new Set(state.multiSelect);
      if (next.has(action.payload)) {
        next.delete(action.payload);
      } else {
        next.add(action.payload);
      }
      return { ...state, multiSelect: next };
    }
    
    default:
      return state;
  }
};

// Context
interface OSContextType {
  state: OSState;
  dispatch: React.Dispatch<OSAction>;
  // File Explorer Methods
  setRootDirectoryHandle: (handle: any | null) => void;
  setDirectoryHandles: (handles: Map<string, any>) => void;
  setFileHandles: (handles: Map<string, any>) => void;
  setFileSystem: (fileSystem: FileSystemNode[]) => void;
  setCurrentPath: (path: string) => void;
  setSelectedNodeId: (nodeId: string | null) => void;
  setExpanded: (expanded: Set<string>) => void;
  setActiveFile: (file: FileSystemNode | null) => void;
  setMultiSelect: (multiSelect: Set<string>) => void;
  addRecentFolder: (folder: FileHandleStore) => void;
  setRecentFolders: (folders: FileHandleStore[]) => void;
  setShowHidden: (show: boolean) => void;
  setViewMode: (mode: 'list' | 'grid') => void;
  setSortBy: (sortBy: 'name' | 'type' | 'modified' | 'size') => void;
  setSortOrder: (order: 'asc' | 'desc') => void;
  setFilterType: (type: 'all' | 'files' | 'folders') => void;
  setShowInfoPanel: (show: boolean) => void;
  toggleExpand: (id: string) => void;
  toggleMultiSelect: (id: string) => void;
  // Terminal Methods
  addTerminalCommand: (command: string, output: string) => void;
  clearTerminal: () => void;
  // AI Methods
  addAIMessage: (role: 'user' | 'assistant', content: string) => void;
  clearAIMessages: () => void;
  // File Operations
  createFile: (name: string, content?: string, parentId?: string) => void;
  createDirectory: (name: string, parentId?: string) => void;
  deleteNode: (id: string) => void;
  updateFileContent: (id: string, content: string) => void;
  updateNode: (id: string, updates: Partial<FileSystemNode>) => void;
  moveNode: (nodeId: string, targetParentId: string) => void;
  // Helper Methods
  findNodeById: (id: string) => FileSystemNode | null;
  getNodeByPath: (path: string) => FileSystemNode | null;
  getFileTree: () => FileSystemNode[];
  getParentNode: (id: string) => FileSystemNode | null;
  listDirectory: (path?: string) => FileSystemNode[];
  getCurrentDirectory: () => FileSystemNode | null;
  // Layout Methods
  setSidebarCollapsed: (collapsed: boolean) => void;
  setTerminalCollapsed: (collapsed: boolean) => void;
  setRightPanelCollapsed: (collapsed: boolean) => void;
  // Additional Helpers
  formatFileSize: (bytes: number) => string;
  getFileIcon: (filename: string) => React.ReactNode;
  // NEW: File handling methods
  openFileInEditor: (file: FileSystemNode) => void;
  saveFileContent: (id: string, content: string) => Promise<boolean>;
  // NEW: Show toast
  showToast: (message: string, type: 'success' | 'error' | 'info' | 'warning') => void;
}

const OSContext = createContext<OSContextType | undefined>(undefined);

// Provider
export const OSProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(osReducer, initialState);

  // Helper function to format file sizes
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Helper function to get file icon
  const getFileIcon = (filename: string): React.ReactNode => {
    const ext = filename.split('.').pop()?.toLowerCase();
    // This is a simplified version - you can expand this based on your icon library
    return null;
  };

  // Show toast function
  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' | 'warning') => {
    const toast = document.createElement('div');
    toast.className = `fixed top-4 right-4 bg-gray-900 border border-gray-700 px-4 py-2 rounded-lg text-sm z-50 shadow-2xl animate-slideIn flex items-center space-x-3`;
    
    const dot = document.createElement('div');
    dot.className = 'w-2 h-2 rounded-full';
    dot.style.backgroundColor = type === 'success' ? '#10b981' : 
                                type === 'error' ? '#ef4444' : 
                                type === 'warning' ? '#f59e0b' : '#3b82f6';
    dot.style.boxShadow = `0 0 10px ${dot.style.backgroundColor}`;

    toast.prepend(dot);
    toast.textContent = ` ${message}`;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('animate-slideOut');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }, []);

  // NEW: Open file in editor
  const openFileInEditor = useCallback((file: FileSystemNode) => {
    if (!file || file.type !== 'file') return;
    
    // Set as active file
    dispatch({ type: 'SET_ACTIVE_FILE', payload: file });
    
    // Set as selected
    dispatch({ type: 'SET_SELECTED_NODE', payload: file.id });
    
    // Set multi select
    dispatch({ type: 'SET_MULTI_SELECT', payload: new Set([file.id]) });
    
    console.log('Opening file in editor:', file.name);
  }, []);

  // NEW: Save file content
  const saveFileContent = useCallback(async (id: string, content: string): Promise<boolean> => {
    try {
      // Update in state
      dispatch({ type: 'UPDATE_FILE_CONTENT', payload: { id, content } });
      
      // If using File System API, save to actual file
      if (state.fileHandles.has(id)) {
        const fileHandle = state.fileHandles.get(id);
        if (fileHandle) {
          try {
            const writable = await fileHandle.createWritable();
            await writable.write(content);
            await writable.close();
            console.log('File saved to disk:', id);
            showToast('File saved successfully', 'success');
          } catch (error) {
            console.error('Error saving to file system:', error);
            showToast('Saved locally (File System API error)', 'warning');
          }
        }
      } else {
        showToast('File saved locally', 'success');
      }
      
      return true;
    } catch (error) {
      console.error('Error saving file:', error);
      showToast('Failed to save file', 'error');
      return false;
    }
  }, [state.fileHandles, showToast]);

  // File Explorer Methods
  const setRootDirectoryHandle = (handle: any | null) => {
    dispatch({ type: 'SET_ROOT_DIRECTORY_HANDLE', payload: handle });
  };

  const setDirectoryHandles = (handles: Map<string, any>) => {
    dispatch({ type: 'SET_DIRECTORY_HANDLES', payload: handles });
  };

  const setFileHandles = (handles: Map<string, any>) => {
    dispatch({ type: 'SET_FILE_HANDLES', payload: handles });
  };

  const setFileSystem = (fileSystem: FileSystemNode[]) => {
    dispatch({ type: 'SET_FILE_SYSTEM', payload: fileSystem });
  };

  const setCurrentPath = (path: string) => {
    dispatch({ type: 'SET_CURRENT_PATH', payload: path });
  };

  const setSelectedNodeId = (nodeId: string | null) => {
    dispatch({ type: 'SET_SELECTED_NODE', payload: nodeId });
  };

  const setExpanded = (expanded: Set<string>) => {
    dispatch({ type: 'SET_EXPANDED', payload: expanded });
  };

  const setActiveFile = (file: FileSystemNode | null) => {
    dispatch({ type: 'SET_ACTIVE_FILE', payload: file });
  };

  const setMultiSelect = (multiSelect: Set<string>) => {
    dispatch({ type: 'SET_MULTI_SELECT', payload: multiSelect });
  };

  const addRecentFolder = (folder: FileHandleStore) => {
    dispatch({ type: 'ADD_RECENT_FOLDER', payload: folder });
  };

  const setRecentFolders = (folders: FileHandleStore[]) => {
    dispatch({ type: 'SET_RECENT_FOLDERS', payload: folders });
  };

  const setShowHidden = (show: boolean) => {
    dispatch({ type: 'SET_SHOW_HIDDEN', payload: show });
  };

  const setViewMode = (mode: 'list' | 'grid') => {
    dispatch({ type: 'SET_VIEW_MODE', payload: mode });
  };

  const setSortBy = (sortBy: 'name' | 'type' | 'modified' | 'size') => {
    dispatch({ type: 'SET_SORT_BY', payload: sortBy });
  };

  const setSortOrder = (order: 'asc' | 'desc') => {
    dispatch({ type: 'SET_SORT_ORDER', payload: order });
  };

  const setFilterType = (type: 'all' | 'files' | 'folders') => {
    dispatch({ type: 'SET_FILTER_TYPE', payload: type });
  };

  const setShowInfoPanel = (show: boolean) => {
    dispatch({ type: 'SET_SHOW_INFO_PANEL', payload: show });
  };

  const toggleExpand = (id: string) => {
    dispatch({ type: 'TOGGLE_EXPAND', payload: id });
  };

  const toggleMultiSelect = (id: string) => {
    dispatch({ type: 'TOGGLE_MULTI_SELECT', payload: id });
  };

  // Terminal Methods
  const addTerminalCommand = (command: string, output: string) => {
    dispatch({ type: 'ADD_TERMINAL_COMMAND', payload: { command, output } });
  };

  const clearTerminal = () => {
    dispatch({ type: 'CLEAR_TERMINAL' });
  };

  // AI Methods
  const addAIMessage = (role: 'user' | 'assistant', content: string) => {
    dispatch({ type: 'ADD_AI_MESSAGE', payload: { role, content } });
  };

  const clearAIMessages = () => {
    dispatch({ type: 'CLEAR_AI_MESSAGES' });
  };

  // File Operations
  const createFile = (name: string, content?: string, parentId?: string) => {
    dispatch({ type: 'CREATE_FILE', payload: { name, content, parentId } });
  };

  const createDirectory = (name: string, parentId?: string) => {
    dispatch({ type: 'CREATE_DIRECTORY', payload: { name, parentId } });
  };

  const deleteNode = (id: string) => {
    dispatch({ type: 'DELETE_NODE', payload: id });
  };

  const updateFileContent = (id: string, content: string) => {
    dispatch({ type: 'UPDATE_FILE_CONTENT', payload: { id, content } });
  };

  const updateNode = (id: string, updates: Partial<FileSystemNode>) => {
    dispatch({ type: 'UPDATE_NODE', payload: { id, updates } });
  };

  const moveNode = (nodeId: string, targetParentId: string) => {
    dispatch({ type: 'MOVE_NODE', payload: { nodeId, targetParentId } });
  };

  // Helper Methods
  const findNodeById = (id: string, nodes: FileSystemNode[] = state.fileSystem): FileSystemNode | null => {
    for (const node of nodes) {
      if (node.id === id) return node;
      if (node.children) {
        const found = findNodeById(id, node.children);
        if (found) return found;
      }
    }
    return null;
  };

  const getNodeByPath = (path: string): FileSystemNode | null => {
    if (!path || path === '/') {
      return { 
        id: 'root', 
        name: '/', 
        type: 'directory', 
        modified: new Date(), 
        children: state.fileSystem,
        path: '/'
      };
    }
    
    const parts = path.split('/').filter(p => p);
    let currentNode: FileSystemNode | null = { 
      id: 'root', 
      name: '/', 
      type: 'directory', 
      modified: new Date(), 
      children: state.fileSystem,
      path: '/'
    };
    
    for (const part of parts) {
      if (!currentNode?.children) return null;
      const found = currentNode.children.find(child => child.name === part);
      if (!found) return null;
      currentNode = found;
    }
    
    return currentNode;
  };

  const getFileTree = (): FileSystemNode[] => {
    const flattenNodes = (nodes: FileSystemNode[]): FileSystemNode[] => {
      return nodes.flatMap(node => [node, ...(node.children ? flattenNodes(node.children) : [])]);
    };
    return flattenNodes(state.fileSystem);
  };

  const getParentNode = (id: string): FileSystemNode | null => {
    const findParent = (nodes: FileSystemNode[], parentId?: string): FileSystemNode | null => {
      for (const node of nodes) {
        if (node.id === id) {
          return parentId ? findNodeById(parentId) : null;
        }
        if (node.children) {
          const found = findParent(node.children, node.id);
          if (found) return found;
        }
      }
      return null;
    };
    return findParent(state.fileSystem);
  };

  const getCurrentDirectory = (): FileSystemNode | null => {
    return getNodeByPath(state.currentPath);
  };

  const listDirectory = (path?: string): FileSystemNode[] => {
    const node = getNodeByPath(path || state.currentPath);
    if (!node || node.type !== 'directory') {
      return [];
    }
    return node.children || [];
  };

  // Layout Methods
  const setSidebarCollapsed = (collapsed: boolean) => {
    dispatch({ type: 'SET_SIDEBAR_COLLAPSED', payload: collapsed });
  };

  const setTerminalCollapsed = (collapsed: boolean) => {
    dispatch({ type: 'SET_TERMINAL_COLLAPSED', payload: collapsed });
  };

  const setRightPanelCollapsed = (collapsed: boolean) => {
    dispatch({ type: 'SET_RIGHT_PANEL_COLLAPSED', payload: collapsed });
  };

  // Context value
  const contextValue: OSContextType = {
    state,
    dispatch,
    // File Explorer Methods
    setRootDirectoryHandle,
    setDirectoryHandles,
    setFileHandles,
    setFileSystem,
    setCurrentPath,
    setSelectedNodeId,
    setExpanded,
    setActiveFile,
    setMultiSelect,
    addRecentFolder,
    setRecentFolders,
    setShowHidden,
    setViewMode,
    setSortBy,
    setSortOrder,
    setFilterType,
    setShowInfoPanel,
    toggleExpand,
    toggleMultiSelect,
    // Terminal Methods
    addTerminalCommand,
    clearTerminal,
    // AI Methods
    addAIMessage,
    clearAIMessages,
    // File Operations
    createFile,
    createDirectory,
    deleteNode,
    updateFileContent,
    updateNode,
    moveNode,
    // Helper Methods
    findNodeById,
    getNodeByPath,
    getFileTree,
    getParentNode,
    listDirectory,
    getCurrentDirectory,
    // Layout Methods
    setSidebarCollapsed,
    setTerminalCollapsed,
    setRightPanelCollapsed,
    // Additional Helpers
    formatFileSize,
    getFileIcon,
    // NEW: File handling methods
    openFileInEditor,
    saveFileContent,
    showToast,
  };

  return (
    <OSContext.Provider value={contextValue}>
      {children}
    </OSContext.Provider>
  );
};

// Hook
export const useOS = (): OSContextType => {
  const context = useContext(OSContext);
  if (!context) {
    throw new Error('useOS must be used within an OSProvider');
  }
  return context;
};