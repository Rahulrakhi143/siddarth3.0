import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useOS } from '../context/OsContext';
import { 
  FolderIcon, FileIcon, ChevronRight, ChevronDown, 
  Plus, FolderPlus, Trash2, Edit3, Copy, Download, 
  RefreshCw, Terminal, X, 
  FileText, Image, Code, Database, Music, Video,
  Globe, Settings, Type, Binary, Lock, Unlock, Upload,
  Heart, Pin, History, Filter,
  Grid3x3, List, MoreVertical,
  ArrowUpRight, FolderOpen, Maximize2, Minimize2,
  FolderTree, FolderInput, FilePlus, FolderPlus as FolderPlusIcon,
  Tag, Bookmark, Users, Share2, Zap, Cpu,
  Folder, FolderClosed, ExternalLink, HardDrive,
  Star, GitBranch, Eye, EyeOff, LayoutGrid,
  Calendar, FileCode, FileArchive, FileImage,
  Home, Menu, ChevronLeft, ChevronUp,
  Settings as SettingsIcon, Grid, Columns,
  PanelLeft, PanelRight, Minus, Maximize,
  UploadCloud, Server, Database as DatabaseIcon,
  Network, Cpu as CpuIcon, MemoryStick, HardDrive as HardDriveIcon,
  Shield, Key, User, Users as UsersIcon,
  Bell, HelpCircle, LogOut, Power,
  Menu as MenuIcon, MoreHorizontal, Link,
  FolderGit2, GitFork, GitCommit, GitPullRequest,
  Package, TerminalSquare, Command, Activity,
  BarChart3, PieChart, LineChart, TrendingUp,
  Smartphone, Tablet, Monitor, Laptop,
  Wifi, Bluetooth, Radio, Satellite,
  Camera, Mic, Headphones, Speaker,
  Gamepad2, Joystick, Dice5, Trophy,
  Palette, Brush, PenTool, Ruler,
  Calculator, CalendarDays, Clock as ClockIcon,
  Mail, MessageSquare, Phone, Video as VideoIcon,
  CreditCard, DollarSign, ShoppingCart, Store,
  Plane, Car, Bike, Train,
  CloudRain, Sun, Moon,
  Music2, RadioTower, Tv, Film,
  BookOpen, Book, Newspaper, FileCheck,
  ShieldCheck, AlertCircle, CheckCircle, XCircle,
  TrendingDown, Zap as ZapIcon, Target, Crosshair,
  Save
} from 'lucide-react';

// Helper function to format file sizes
const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// Define types
type FileType = 'file' | 'directory';
type SortBy = 'name' | 'type' | 'modified' | 'size';
type SortOrder = 'asc' | 'desc';
type FilterType = 'all' | 'files' | 'folders';
type ViewMode = 'list' | 'grid';

interface FileNode {
  id: string;
  name: string;
  type: FileType;
  parentId: string | null;
  path: string;
  modified: string;
  size?: number;
  children?: FileNode[];
  isLoaded?: boolean;
  content?: string;
  mimeType?: string;
  handle?: any; // FileSystem handle
}

interface ToastProps {
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

// Storage keys for persistence
const STORAGE_KEYS = {
  FILE_SYSTEM: 'henu-os:fileSystem',
  ACTIVE_FILE: 'henu-os:activeFile',
  CURRENT_PATH: 'henu-os:currentPath',
  EXPANDED: 'henu-os:expanded',
  SELECTED_NODE: 'henu-os:selectedNode',
  VIEW_MODE: 'henu-os:viewMode',
  SHOW_HIDDEN: 'henu-os:showHidden',
  FILTER_TYPE: 'henu-os:filterType',
  SORT_BY: 'henu-os:sortBy',
  SORT_ORDER: 'henu-os:sortOrder',
  SIDEBAR_COLLAPSED: 'henu-os:sidebarCollapsed',
  SHOW_INFO_PANEL: 'henu-os:showInfoPanel'
};

export const FileExplorer = () => {
  // Use OS context for state management
  const { 
    state, 
    setActiveFile,
    setSelectedNodeId,
    setMultiSelect,
    setExpanded,
    setCurrentPath,
    setRootDirectoryHandle,
    setDirectoryHandles,
    setFileHandles,
    setFileSystem,
    openFileInEditor,
    findNodeById,
    updateFileContent,
    showToast
  } = useOS();
  
  // Get state from context
  const fileSystem = state.fileSystem;
  const activeFile = state.activeFile;
  const currentPath = state.currentPath;
  const expanded = state.expanded;
  const selectedNodeId = state.selectedNodeId;
  const multiSelect = state.multiSelect;
  const rootDirectoryHandle = state.rootDirectoryHandle;
  const directoryHandles = state.directoryHandles;
  const fileHandles = state.fileHandles;
  
  // Local state only for UI
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [contextMenuPos, setContextMenuPos] = useState({ x: 0, y: 0 });
  const [contextNodeId, setContextNodeId] = useState<string | null>(null);
  
  const [sortBy, setSortBy] = useState<SortBy>(() => {
    return (localStorage.getItem(STORAGE_KEYS.SORT_BY) as SortBy) || 'name';
  });
  
  const [sortOrder, setSortOrder] = useState<SortOrder>(() => {
    return (localStorage.getItem(STORAGE_KEYS.SORT_ORDER) as SortOrder) || 'asc';
  });
  
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [showHidden, setShowHidden] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_KEYS.SHOW_HIDDEN) === 'true';
  });
  
  const [showInfoPanel, setShowInfoPanel] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SHOW_INFO_PANEL);
    return saved ? saved === 'true' : true;
  });
  
  const [dragOverNode, setDragOverNode] = useState<string | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  
  const [filterType, setFilterType] = useState<FilterType>(() => {
    return (localStorage.getItem(STORAGE_KEYS.FILTER_TYPE) as FilterType) || 'all';
  });
  
  const [clipboard, setClipboard] = useState<{type: 'cut' | 'copy', node: FileNode} | null>(null);
  const [breadcrumb, setBreadcrumb] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    return (localStorage.getItem(STORAGE_KEYS.VIEW_MODE) as ViewMode) || 'list';
  });
  
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_KEYS.SIDEBAR_COLLAPSED) === 'true';
  });
  
  const [showQuickActions, setShowQuickActions] = useState(false);
  const [recentFolders, setRecentFolders] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('henu-os:recentFolders');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Save state to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.FILE_SYSTEM, JSON.stringify(fileSystem));
  }, [fileSystem]);

  useEffect(() => {
    if (activeFile) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_FILE, JSON.stringify(activeFile));
    } else {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_FILE);
    }
  }, [activeFile]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CURRENT_PATH, currentPath);
  }, [currentPath]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.EXPANDED, JSON.stringify([...expanded]));
  }, [expanded]);

  useEffect(() => {
    if (selectedNodeId) {
      localStorage.setItem(STORAGE_KEYS.SELECTED_NODE, selectedNodeId);
    } else {
      localStorage.removeItem(STORAGE_KEYS.SELECTED_NODE);
    }
  }, [selectedNodeId]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.VIEW_MODE, viewMode);
  }, [viewMode]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SHOW_HIDDEN, showHidden.toString());
  }, [showHidden]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.FILTER_TYPE, filterType);
  }, [filterType]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SORT_BY, sortBy);
  }, [sortBy]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SORT_ORDER, sortOrder);
  }, [sortOrder]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SIDEBAR_COLLAPSED, sidebarCollapsed.toString());
  }, [sidebarCollapsed]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SHOW_INFO_PANEL, showInfoPanel.toString());
  }, [showInfoPanel]);

  // Update breadcrumb when current path changes
  useEffect(() => {
    if (currentPath) {
      const parts = currentPath.split('/').filter(p => p);
      setBreadcrumb(parts);
    }
  }, [currentPath]);

  // Initialize - Show folder picker on first load if no saved state
  useEffect(() => {
    if (!rootDirectoryHandle && fileSystem.length === 0) {
      // Check if we have recent folders
      if (recentFolders.length > 0) {
        // Try to restore the most recent folder
        const recentFolder = recentFolders[0];
        console.log('Attempting to restore recent folder:', recentFolder);
      }
    }
  }, []);

  // Helper function to get folder size recursively
  const getFolderSize = useCallback((node: FileNode): number => {
    if (node.type === 'file') {
      return node.size || 0;
    }
    
    let totalSize = 0;
    if (node.children && node.children.length > 0) {
      node.children.forEach((child: FileNode) => {
        totalSize += getFolderSize(child);
      });
    }
    return totalSize;
  }, []);

  // Calculate total file count and size
  const getStats = useCallback((): { fileCount: number; folderCount: number; totalSize: number } => {
    let fileCount = 0;
    let folderCount = 0;
    let totalSize = 0;

    const traverse = (nodes: FileNode[]) => {
      nodes.forEach(node => {
        if (node.name.startsWith('.') && !showHidden) return;
        
        if (node.type === 'file') {
          fileCount++;
          totalSize += node.size || 0;
        } else {
          folderCount++;
          totalSize += getFolderSize(node);
        }
        
        if (node.children && node.children.length > 0) {
          traverse(node.children);
        }
      });
    };

    traverse(fileSystem);
    return { fileCount, folderCount, totalSize };
  }, [fileSystem, showHidden, getFolderSize]);

  const toggleExpand = useCallback((id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, [setExpanded]);

  const getFileIcon = useCallback((filename: string) => {
    const ext = filename.split('.').pop()?.toLowerCase();
    
    switch(ext) {
      case 'js':
      case 'jsx':
        return <Code size={14} className="text-yellow-400" />;
      case 'ts':
      case 'tsx':
        return <Code size={14} className="text-blue-400" />;
      case 'html':
      case 'htm':
        return <Globe size={14} className="text-orange-500" />;
      case 'css':
      case 'scss':
      case 'sass':
        return <Type size={14} className="text-pink-500" />;
      case 'json':
        return <Settings size={14} className="text-yellow-600" />;
      case 'md':
        return <FileText size={14} className="text-gray-300" />;
      case 'txt':
        return <FileText size={14} className="text-gray-400" />;
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'gif':
      case 'svg':
        return <Image size={14} className="text-green-400" />;
      case 'mp3':
      case 'wav':
      case 'ogg':
        return <Music size={14} className="text-purple-400" />;
      case 'mp4':
      case 'avi':
      case 'mov':
        return <Video size={14} className="text-red-400" />;
      case 'db':
      case 'sql':
        return <Database size={14} className="text-blue-600" />;
      case 'exe':
      case 'bin':
      case 'dll':
        return <Binary size={14} className="text-red-500" />;
      case 'py':
        return <Code size={14} className="text-green-500" />;
      case 'java':
        return <Code size={14} className="text-orange-600" />;
      case 'cpp':
      case 'c':
        return <Code size={14} className="text-blue-500" />;
      case 'php':
        return <Code size={14} className="text-purple-600" />;
      case 'rb':
        return <Code size={14} className="text-red-600" />;
      case 'go':
        return <Code size={14} className="text-cyan-500" />;
      case 'rs':
        return <Code size={14} className="text-orange-700" />;
      default:
        return <FileIcon size={14} className="text-blue-400" />;
    }
  }, []);

  const getSortedNodes = useCallback((nodes: FileNode[]): FileNode[] => {
    return [...nodes].sort((a, b) => {
      let comparison = 0;
      
      switch(sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'type':
          comparison = a.type.localeCompare(b.type);
          break;
        case 'modified':
          comparison = new Date(b.modified).getTime() - new Date(a.modified).getTime();
          break;
        case 'size':
          const sizeA = a.type === 'file' ? (a.size || 0) : getFolderSize(a);
          const sizeB = b.type === 'file' ? (b.size || 0) : getFolderSize(b);
          comparison = sizeB - sizeA;
          break;
      }
      
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [sortBy, sortOrder, getFolderSize]);

  // File System Access API Functions
  const handleOpenFolder = async () => {
    try {
      if (!('showDirectoryPicker' in window)) {
        showToast('File System Access API is not supported in this browser. Please use Chrome or Edge.', 'error');
        return;
      }

      const handle = await (window as any).showDirectoryPicker({
        id: 'henu-os-root',
        mode: 'readwrite',
        startIn: 'desktop'
      });
      
      setRootDirectoryHandle(handle);
      setCurrentPath('/');
      setSelectedNodeId(null);
      setActiveFile(null);
      setExpanded(new Set());
      setMultiSelect(new Set());
      
      // Save to recent folders
      const folderInfo = {
        name: handle.name,
        path: '/',
        lastOpened: new Date().toISOString()
      };
      
      const updatedRecent = [
        folderInfo,
        ...recentFolders.filter(f => f.name !== handle.name).slice(0, 4)
      ];
      setRecentFolders(updatedRecent);
      localStorage.setItem('henu-os:recentFolders', JSON.stringify(updatedRecent));
      
      await loadDirectoryContents(handle, 'root');
      showToast(`Opened: ${handle.name}`, 'success');
    } catch (error: any) {
      if (error.name !== 'AbortError') {
        showToast('Failed to open folder: ' + error.message, 'error');
        console.error('Error opening folder:', error);
      }
    }
  };

  const loadDirectoryContents = async (
    dirHandle: any, 
    parentId: string = 'root',
    path: string = '/',
    forceReload: boolean = false
  ) => {
    setIsLoading(true);
    const children: FileNode[] = [];
    const dirHandleMap = new Map(directoryHandles);
    const fileHandleMap = new Map(fileHandles);
    
    try {
      for await (const [name, handle] of dirHandle.entries()) {
        if (name.startsWith('.') && !showHidden) continue;
        
        const id = `${parentId}-${name}`;
        const nodePath = path === '/' ? `/${name}` : `${path}/${name}`;
        
        if (handle.kind === 'directory') {
          dirHandleMap.set(id, handle);
          
          const node: FileNode = {
            id,
            name,
            type: 'directory',
            parentId: parentId === 'root' ? null : parentId,
            path: nodePath,
            modified: new Date().toISOString(),
            children: [],
            isLoaded: false,
            handle
          };
          
          children.push(node);
        } else {
          fileHandleMap.set(id, handle);
          
          const file = await handle.getFile();
          const node: FileNode = {
            id,
            name,
            type: 'file',
            parentId: parentId === 'root' ? null : parentId,
            path: nodePath,
            modified: new Date(file.lastModified).toISOString(),
            size: file.size,
            handle,
            content: undefined
          };
          
          children.push(node);
        }
      }
      
      setDirectoryHandles(dirHandleMap);
      setFileHandles(fileHandleMap);
      
      // Update file system in global state
      if (parentId === 'root') {
        setFileSystem(children);
      } else {
        // We need to update the specific node in the file system
        const updateNodeChildren = (nodes: FileNode[], targetId: string, newChildren: FileNode[]): FileNode[] => {
          return nodes.map(node => {
            if (node.id === targetId) {
              return { ...node, children: newChildren, isLoaded: true };
            }
            if (node.children && node.children.length > 0) {
              return { ...node, children: updateNodeChildren(node.children, targetId, newChildren) };
            }
            return node;
          });
        };
        
        setFileSystem(prev => updateNodeChildren(prev, parentId, children));
      }
      
    } catch (error) {
      console.error('Error loading directory:', error);
      showToast('Error loading folder contents', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // MODIFIED: Open file and notify CodeEditor
  const handleOpenFile = async (node: FileNode) => {
    if (node.type !== 'file') return;
    
    try {
      let content = node.content || '';
      
      // Load file content if using File System API
      if (fileHandles.has(node.id)) {
        const fileHandle = fileHandles.get(node.id);
        const file = await fileHandle.getFile();
        content = await file.text();
      }
      
      // Create updated node with content
      const updatedNode = {
        ...node,
        content,
        mimeType: node.mimeType || 'text/plain'
      };
      
      // Open in editor via OS context
      openFileInEditor(updatedNode);
      
      // Set selection
      setSelectedNodeId(node.id);
      setMultiSelect(new Set([node.id]));
      
      showToast(`Opened: ${node.name}`, 'success');
    } catch (error) {
      console.error('Error opening file:', error);
      showToast('Failed to open file', 'error');
    }
  };

  const handleOpenFolderNode = async (node: FileNode) => {
    if (node.type !== 'directory') return;
    
    try {
      const dirHandle = directoryHandles.get(node.id);
      if (!dirHandle && node.id !== 'root') {
        showToast('Directory handle not found', 'error');
        return;
      }
      
      if (!node.isLoaded) {
        await loadDirectoryContents(dirHandle || rootDirectoryHandle, node.id, node.path);
      }
      
      toggleExpand(node.id);
      setCurrentPath(node.path);
      setSelectedNodeId(node.id);
      setMultiSelect(new Set([node.id]));
    } catch (error) {
      console.error('Error opening folder:', error);
      showToast('Failed to open folder', 'error');
    }
  };

  // Get target directory for new file/folder creation
  const getTargetDirectory = () => {
    if (!selectedNodeId) return rootDirectoryHandle;
    
    const selectedNode = findNodeById(selectedNodeId);
    if (!selectedNode) return rootDirectoryHandle;
    
    // If selected node is a directory, use it
    if (selectedNode.type === 'directory') {
      return directoryHandles.get(selectedNode.id) || rootDirectoryHandle;
    }
    
    // If selected node is a file, use its parent directory
    if (selectedNode.parentId) {
      const parentNode = findNodeById(selectedNode.parentId);
      if (parentNode && parentNode.type === 'directory') {
        return directoryHandles.get(parentNode.id) || rootDirectoryHandle;
      }
    }
    
    return rootDirectoryHandle;
  };

  // Get target directory ID for state updates
  const getTargetDirectoryId = () => {
    if (!selectedNodeId) return null;
    
    const selectedNode = findNodeById(selectedNodeId);
    if (!selectedNode) return null;
    
    // If selected node is a directory, use its ID
    if (selectedNode.type === 'directory') {
      return selectedNode.id;
    }
    
    // If selected node is a file, use its parent's ID
    if (selectedNode.parentId) {
      const parentNode = findNodeById(selectedNode.parentId);
      if (parentNode && parentNode.type === 'directory') {
        return parentNode.id;
      }
    }
    
    return null;
  };

  const handleNewFile = async () => {
    if (!rootDirectoryHandle) {
      showToast('Please open a folder first', 'warning');
      return;
    }
    
    try {
      const targetDirHandle = getTargetDirectory();
      const targetDirId = getTargetDirectoryId();
      const targetNode = targetDirId ? findNodeById(targetDirId) : null;
      const basePath = targetNode ? targetNode.path : '/';
      
      const fileName = `newfile_${Date.now()}.txt`;
      const fileHandle = await targetDirHandle.getFileHandle(fileName, { create: true });
      
      const writable = await fileHandle.createWritable();
      await writable.write(`// New file created at ${new Date().toLocaleString()}\n// Edit this file to get started`);
      await writable.close();
      
      const id = targetDirId ? `${targetDirId}-${fileName}` : `root-${fileName}`;
      const filePath = basePath === '/' ? `/${fileName}` : `${basePath}/${fileName}`;
      
      // Update file handles in global state
      const newFileHandles = new Map(fileHandles);
      newFileHandles.set(id, fileHandle);
      setFileHandles(newFileHandles);
      
      const newNode: FileNode = {
        id,
        name: fileName,
        type: 'file',
        parentId: targetDirId,
        path: filePath,
        modified: new Date().toISOString(),
        size: 0,
        handle: fileHandle,
        content: `// New file created at ${new Date().toLocaleString()}\n// Edit this file to get started`
      };
      
      // Update file system in global state
      const addNewNodeToState = (newNode: FileNode) => {
        if (targetDirId) {
          // Add to specific directory
          const updateNodeChildren = (nodes: FileNode[], targetId: string, newChild: FileNode): FileNode[] => {
            return nodes.map(node => {
              if (node.id === targetId) {
                return { 
                  ...node, 
                  children: [...(node.children || []), newChild],
                  isLoaded: true 
                };
              }
              if (node.children && node.children.length > 0) {
                return { ...node, children: updateNodeChildren(node.children, targetId, newChild) };
              }
              return node;
            });
          };
          
          setFileSystem(prev => updateNodeChildren(prev, targetDirId, newNode));
          
          // Expand the parent folder so the new file is visible
          if (!expanded.has(targetDirId)) {
            setExpanded(prev => new Set([...prev, targetDirId]));
          }
        } else {
          // Add to root
          setFileSystem(prev => [...prev, newNode]);
        }
        
        // Set as selected and start editing
        setSelectedNodeId(newNode.id);
        setMultiSelect(new Set([newNode.id]));
        
        // Start editing immediately after state update
        setTimeout(() => {
          setEditingNodeId(newNode.id);
          setEditingName(newNode.name);
        }, 50);
      };
      
      addNewNodeToState(newNode);
      
      // Open the new file
      handleOpenFile(newNode);
      
      showToast(`Created: ${fileName}`, 'success');
    } catch (error) {
      console.error('Error creating file:', error);
      showToast('Failed to create file', 'error');
    }
  };

  const handleNewFolder = async () => {
    if (!rootDirectoryHandle) {
      showToast('Please open a folder first', 'warning');
      return;
    }
    
    try {
      const targetDirHandle = getTargetDirectory();
      const targetDirId = getTargetDirectoryId();
      const targetNode = targetDirId ? findNodeById(targetDirId) : null;
      const basePath = targetNode ? targetNode.path : '/';
      
      const folderName = `New Folder ${Date.now()}`;
      const dirHandle = await targetDirHandle.getDirectoryHandle(folderName, { create: true });
      
      const id = targetDirId ? `${targetDirId}-${folderName}` : `root-${folderName}`;
      const folderPath = basePath === '/' ? `/${folderName}` : `${basePath}/${folderName}`;
      
      // Update directory handles in global state
      const newDirectoryHandles = new Map(directoryHandles);
      newDirectoryHandles.set(id, dirHandle);
      setDirectoryHandles(newDirectoryHandles);
      
      const newNode: FileNode = {
        id,
        name: folderName,
        type: 'directory',
        parentId: targetDirId,
        path: folderPath,
        modified: new Date().toISOString(),
        children: [],
        isLoaded: false,
        handle: dirHandle
      };
      
      // Update state based on where the folder was created
      const addNewNodeToState = (newNode: FileNode) => {
        if (targetDirId) {
          // Add to specific directory
          const updateNodeChildren = (nodes: FileNode[], targetId: string, newChild: FileNode): FileNode[] => {
            return nodes.map(node => {
              if (node.id === targetId) {
                return { 
                  ...node, 
                  children: [...(node.children || []), newChild],
                  isLoaded: true 
                };
              }
              if (node.children && node.children.length > 0) {
                return { ...node, children: updateNodeChildren(node.children, targetId, newChild) };
              }
              return node;
            });
          };
          
          setFileSystem(prev => updateNodeChildren(prev, targetDirId, newNode));
          
          // Expand the parent folder so the new folder is visible
          if (!expanded.has(targetDirId)) {
            setExpanded(prev => new Set([...prev, targetDirId]));
          }
        } else {
          // Add to root
          setFileSystem(prev => [...prev, newNode]);
        }
        
        // Set as selected and start editing
        setSelectedNodeId(newNode.id);
        setMultiSelect(new Set([newNode.id]));
        
        // Start editing immediately after state update
        setTimeout(() => {
          setEditingNodeId(newNode.id);
          setEditingName(newNode.name);
        }, 50);
      };
      
      addNewNodeToState(newNode);
      
      showToast(`Created: ${folderName}`, 'success');
    } catch (error) {
      console.error('Error creating folder:', error);
      showToast('Failed to create folder', 'error');
    }
  };

  const handleDeleteNode = async (node: FileNode) => {
    if (!rootDirectoryHandle) return;
    
    try {
      const parentPath = node.path.split('/').slice(0, -1).join('/') || '/';
      const parentHandle = await getDirectoryHandleByPath(parentPath);
      
      if (!parentHandle) {
        showToast('Cannot find parent directory', 'error');
        return;
      }
      
      await parentHandle.removeEntry(node.name, { recursive: node.type === 'directory' });
      
      const removeNode = (nodes: FileNode[], targetId: string): FileNode[] => {
        return nodes.filter(n => n.id !== targetId)
          .map(n => {
            if (n.children && n.children.length > 0) {
              return { ...n, children: removeNode(n.children, targetId) };
            }
            return n;
          });
      };
      
      setFileSystem(prev => removeNode(prev, node.id));
      
      if (node.type === 'directory') {
        const newDirectoryHandles = new Map(directoryHandles);
        newDirectoryHandles.delete(node.id);
        setDirectoryHandles(newDirectoryHandles);
      } else {
        const newFileHandles = new Map(fileHandles);
        newFileHandles.delete(node.id);
        setFileHandles(newFileHandles);
      }
      
      if (selectedNodeId === node.id) {
        setSelectedNodeId(null);
        setActiveFile(null);
      }
      
      showToast(`Deleted: ${node.name}`, 'success');
    } catch (error) {
      console.error('Error deleting:', error);
      showToast('Failed to delete', 'error');
    }
  };

  const handleRenameNode = async (node: FileNode, newName: string) => {
    if (!rootDirectoryHandle || !newName.trim()) {
      setEditingNodeId(null);
      return;
    }
    
    const oldName = node.name;
    const trimmedNewName = newName.trim();
    
    if (oldName === trimmedNewName) {
      setEditingNodeId(null);
      return;
    }
    
    try {
      const oldPath = node.path;
      const parentPath = oldPath.split('/').slice(0, -1).join('/') || '/';
      const parentHandle = await getDirectoryHandleByPath(parentPath);
      
      if (!parentHandle) {
        showToast('Cannot find parent directory', 'error');
        setEditingNodeId(null);
        return;
      }
      
      // Check if new name already exists
      try {
        await parentHandle.getDirectoryHandle(trimmedNewName);
        showToast(`A folder named "${trimmedNewName}" already exists`, 'error');
        return;
      } catch (e) {
        // Folder doesn't exist, continue
      }
      
      try {
        await parentHandle.getFileHandle(trimmedNewName);
        showToast(`A file named "${trimmedNewName}" already exists`, 'error');
        return;
      } catch (e) {
        // File doesn't exist, continue
      }
      
      // For files: create new file, copy content, delete old
      if (node.type === 'file') {
        const oldHandle = fileHandles.get(node.id);
        if (oldHandle) {
          // Create new file with new name
          const newFileHandle = await parentHandle.getFileHandle(trimmedNewName, { create: true });
          
          // Copy content
          const file = await oldHandle.getFile();
          const content = await file.text();
          const writable = await newFileHandle.createWritable();
          await writable.write(content);
          await writable.close();
          
          // Delete old file
          await parentHandle.removeEntry(oldName);
          
          // Update state
          const newId = node.parentId ? `${node.parentId}-${trimmedNewName}` : `root-${trimmedNewName}`;
          const newPath = parentPath === '/' ? `/${trimmedNewName}` : `${parentPath}/${trimmedNewName}`;
          
          // Update file handles
          const newFileHandles = new Map(fileHandles);
          newFileHandles.set(newId, newFileHandle);
          newFileHandles.delete(node.id);
          setFileHandles(newFileHandles);
          
          const updateFileInSystem = (nodes: FileNode[]): FileNode[] => {
            return nodes.map(n => {
              if (n.id === node.id) {
                return {
                  ...n,
                  id: newId,
                  name: trimmedNewName,
                  path: newPath,
                  modified: new Date().toISOString(),
                  handle: newFileHandle
                };
              }
              if (n.children && n.children.length > 0) {
                return { ...n, children: updateFileInSystem(n.children) };
              }
              return n;
            });
          };
          
          setFileSystem(prev => updateFileInSystem(prev));
          
          // Update active file if it's the renamed file
          if (activeFile?.id === node.id) {
            setActiveFile({
              ...activeFile,
              id: newId,
              name: trimmedNewName,
              path: newPath,
              handle: newFileHandle
            });
          }
          
          // Update selected node
          if (selectedNodeId === node.id) {
            setSelectedNodeId(newId);
          }
        }
      } 
      // For directories: create new directory, copy contents, delete old
      else {
        const oldHandle = directoryHandles.get(node.id);
        if (oldHandle) {
          // Create new directory
          const newDirHandle = await parentHandle.getDirectoryHandle(trimmedNewName, { create: true });
          
          // Copy contents recursively
          const copyDirectory = async (sourceHandle: any, targetHandle: any) => {
            for await (const [name, handle] of sourceHandle.entries()) {
              if (handle.kind === 'directory') {
                const newSubDirHandle = await targetHandle.getDirectoryHandle(name, { create: true });
                await copyDirectory(handle, newSubDirHandle);
              } else {
                const file = await handle.getFile();
                const newFileHandle = await targetHandle.getFileHandle(name, { create: true });
                const writable = await newFileHandle.createWritable();
                await writable.write(await file.arrayBuffer());
                await writable.close();
              }
            }
          };
          
          await copyDirectory(oldHandle, newDirHandle);
          
          // Delete old directory
          await parentHandle.removeEntry(oldName, { recursive: true });
          
          // Update handles
          const newId = node.parentId ? `${node.parentId}-${trimmedNewName}` : `root-${trimmedNewName}`;
          const newDirectoryHandles = new Map(directoryHandles);
          newDirectoryHandles.set(newId, newDirHandle);
          newDirectoryHandles.delete(node.id);
          setDirectoryHandles(newDirectoryHandles);
          
          // Reload the parent directory to refresh the view
          await loadDirectoryContents(parentHandle, node.parentId || 'root', parentPath, true);
          
          showToast(`Renamed to: ${trimmedNewName}`, 'success');
        }
      }
      
      setEditingNodeId(null);
    } catch (error: any) {
      console.error('Error renaming:', error);
      showToast(`Failed to rename: ${error.message}`, 'error');
      setEditingNodeId(null);
    }
  };

  const getDirectoryHandleByPath = async (path: string): Promise<any | null> => {
    if (path === '/') return rootDirectoryHandle;
    
    try {
      const parts = path.split('/').filter(p => p);
      let currentHandle = rootDirectoryHandle;
      
      for (const part of parts) {
        if (!currentHandle) return null;
        currentHandle = await currentHandle.getDirectoryHandle(part);
      }
      
      return currentHandle;
    } catch (error) {
      console.error('Error getting handle by path:', error);
      return null;
    }
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!rootDirectoryHandle || !e.target.files) return;
    
    try {
      const targetDirHandle = getTargetDirectory();
      const targetDirId = getTargetDirectoryId();
      const targetNode = targetDirId ? findNodeById(targetDirId) : null;
      const basePath = targetNode ? targetNode.path : '/';
      
      for (const file of Array.from(e.target.files)) {
        const fileHandle = await targetDirHandle.getFileHandle(file.name, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(await file.arrayBuffer());
        await writable.close();
        
        const id = targetDirId ? `${targetDirId}-${file.name}` : `root-${file.name}`;
        const filePath = basePath === '/' ? `/${file.name}` : `${basePath}/${file.name}`;
        
        // Update file handles
        const newFileHandles = new Map(fileHandles);
        newFileHandles.set(id, fileHandle);
        setFileHandles(newFileHandles);
        
        const newNode: FileNode = {
          id,
          name: file.name,
          type: 'file',
          parentId: targetDirId,
          path: filePath,
          modified: new Date().toISOString(),
          size: file.size,
          handle: fileHandle,
          content: undefined
        };
        
        // Update state
        const addNewNodeToState = (newNode: FileNode) => {
          if (targetDirId) {
            const updateNodeChildren = (nodes: FileNode[], targetId: string, newChild: FileNode): FileNode[] => {
              return nodes.map(node => {
                if (node.id === targetId) {
                  return { 
                    ...node, 
                    children: [...(node.children || []), newChild],
                    isLoaded: true 
                  };
                }
                if (node.children && node.children.length > 0) {
                  return { ...node, children: updateNodeChildren(node.children, targetId, newChild) };
                }
                return node;
              });
            };
            
            setFileSystem(prev => updateNodeChildren(prev, targetDirId, newNode));
            
            if (!expanded.has(targetDirId)) {
              setExpanded(prev => new Set([...prev, targetDirId]));
            }
          } else {
            setFileSystem(prev => [...prev, newNode]);
          }
        };
        
        addNewNodeToState(newNode);
        
        showToast(`Uploaded: ${file.name}`, 'success');
      }
    } catch (error) {
      console.error('Error uploading files:', error);
      showToast('Failed to upload files', 'error');
    }
    
    if (e.target) {
      e.target.value = '';
    }
  };

  const saveFileContentToDisk = async (file: FileNode) => {
    if (!file.handle) {
      showToast('File handle not found', 'error');
      return;
    }

    try {
      const writable = await file.handle.createWritable();
      await writable.write(file.content || '');
      await writable.close();

      // Update in global state
      updateFileContent(file.id, file.content || '');
      
      showToast('File saved successfully', 'success');
    } catch (error) {
      console.error('Error saving file:', error);
      showToast('Failed to save file', 'error');
    }
  };

  const handleRefresh = async () => {
    if (!rootDirectoryHandle) {
      showToast('No folder open', 'warning');
      return;
    }
    
    try {
      await loadDirectoryContents(rootDirectoryHandle, 'root', '/', true);
      showToast('Folder refreshed', 'success');
    } catch (error) {
      console.error('Error refreshing:', error);
      showToast('Failed to refresh folder', 'error');
    }
  };

  const handleFileClick = (node: FileNode, e?: React.MouseEvent) => {
    if (editingNodeId) return; // Don't handle clicks while editing
    
    const isMultiSelect = e?.ctrlKey || e?.metaKey;
    
    if (isMultiSelect) {
      setMultiSelect(prev => {
        const next = new Set(prev);
        if (next.has(node.id)) {
          next.delete(node.id);
        } else {
          next.add(node.id);
        }
        return next;
      });
      setSelectedNodeId(node.id);
    } else {
      setMultiSelect(new Set([node.id]));
      setSelectedNodeId(node.id);
    }
    
    if (node.type === 'file') {
      handleOpenFile(node);
    } else {
      handleOpenFolderNode(node);
    }
  };

  const handleContextMenu = (e: React.MouseEvent, node: FileNode) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!multiSelect.has(node.id)) {
      setMultiSelect(new Set([node.id]));
    }
    
    setSelectedNodeId(node.id);
    setContextNodeId(node.id);
    setContextMenuPos({ x: e.clientX, y: e.clientY });
    setShowContextMenu(true);
  };

  const clearAllData = () => {
    if (confirm('Are you sure you want to clear all saved data?')) {
      localStorage.clear();
      setFileSystem([]);
      setActiveFile(null);
      setCurrentPath('/');
      setExpanded(new Set());
      setSelectedNodeId(null);
      setRecentFolders([]);
      showToast('All data cleared', 'info');
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // If user is editing a name, let the input field handle it
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === 'Enter' && editingNodeId && editingName.trim()) {
          const node = findNodeById(editingNodeId);
          if (node) {
            e.preventDefault();
            handleRenameNode(node, editingName);
          }
        }
        if (e.key === 'Escape' && editingNodeId) {
          setEditingNodeId(null);
        }
        return;
      }
      
      const ctrlKey = e.ctrlKey || e.metaKey;
      
      if (ctrlKey) {
        switch(e.key.toLowerCase()) {
          case 'o':
            e.preventDefault();
            handleOpenFolder();
            break;
          case 'n':
            e.preventDefault();
            handleNewFile();
            break;
          case 'd':
            e.preventDefault();
            if (selectedNodeId && !editingNodeId) {
              const node = findNodeById(selectedNodeId);
              if (node && confirm(`Delete "${node.name}"?`)) {
                handleDeleteNode(node);
              }
            }
            break;
          case 'r':
            e.preventDefault();
            if (selectedNodeId && !editingNodeId) {
              const node = findNodeById(selectedNodeId);
              if (node) {
                setEditingNodeId(node.id);
                setEditingName(node.name);
              }
            }
            break;
          case 's':
            e.preventDefault();
            if (activeFile) {
              updateFileContent(activeFile.id, activeFile.content || '');
              showToast('File saved', 'success');
            }
            break;
        }
      }
      
      if (e.key === 'F5') {
        e.preventDefault();
        handleRefresh();
      }
      
      if (e.key === 'Escape' && !editingNodeId) {
        setShowContextMenu(false);
        setShowQuickActions(false);
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedNodeId, activeFile, editingNodeId, editingName, findNodeById]);

  const renderNode = (node: FileNode, depth: number = 0) => {
    if (node.name.startsWith('.') && !showHidden) return null;
    if (filterType === 'files' && node.type !== 'file') return null;
    if (filterType === 'folders' && node.type !== 'directory') return null;
    
    const isExpanded = expanded.has(node.id);
    const isSelected = multiSelect.has(node.id);
    const isActiveFile = activeFile?.id === node.id;
    const isEditing = editingNodeId === node.id;
    const isDraggedOver = dragOverNode === node.id;
    const isDragging = draggingNodeId === node.id;
    const nodeSize = node.type === 'file' ? (node.size || 0) : getFolderSize(node);
    const itemCount = node.type === 'directory' ? (node.children?.length || 0) : null;

    return (
      <div key={node.id} className="relative">
        <div
          className={`flex items-center space-x-2 px-2 py-1.5 cursor-pointer transition-all group ${
            isSelected 
              ? 'bg-red-900/20 border-l-2 border-red-500' 
              : isActiveFile
              ? 'bg-red-900/10 border-l-2 border-red-400'
              : isDraggedOver
              ? 'bg-red-900/10 border-2 border-red-500 border-dashed'
              : isDragging
              ? 'opacity-50'
              : 'hover:bg-white/5'
          } ${node.name.startsWith('.') ? 'opacity-60' : ''}`}
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
          onClick={(e) => handleFileClick(node, e)}
          onDoubleClick={() => node.type === 'directory' && toggleExpand(node.id)}
          onContextMenu={(e) => handleContextMenu(e, node)}
        >
          {node.type === 'directory' && (
            <button
              className="text-gray-400 hover:text-white transition-colors flex-shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                toggleExpand(node.id);
              }}
            >
              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          )}

          {node.type === 'directory' ? (
            <div className="relative flex-shrink-0">
              <FolderIcon size={16} className="text-yellow-500/70" />
              {itemCount && itemCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-gray-800 text-[10px] text-gray-400 px-1 rounded-full">
                  {itemCount}
                </span>
              )}
            </div>
          ) : (
            <div className="flex-shrink-0 relative">
              {getFileIcon(node.name)}
              {nodeSize > 1024 * 1024 && (
                <span className="absolute -top-1 -right-1 bg-gray-800 text-[8px] text-gray-400 px-1 rounded-full">
                  L
                </span>
              )}
            </div>
          )}
          
          {isEditing ? (
            <input
              type="text"
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              onBlur={() => {
                if (editingName.trim() && node) {
                  handleRenameNode(node, editingName);
                } else {
                  setEditingNodeId(null);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                  if (editingName.trim() && node) {
                    handleRenameNode(node, editingName);
                  }
                }
                if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  setEditingNodeId(null);
                }
              }}
              onFocus={(e) => {
                const nameWithoutExt = node.name.lastIndexOf('.') > 0 
                  ? node.name.substring(0, node.name.lastIndexOf('.'))
                  : node.name;
                e.currentTarget.setSelectionRange(0, nameWithoutExt.length);
              }}
              className="flex-1 bg-gray-900 border border-red-500 rounded px-2 py-1 text-sm text-white font-mono focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500"
              autoFocus
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <div className="flex-1 min-w-0">
              <span className={`text-sm font-mono truncate flex items-center gap-1 ${
                isActiveFile ? 'text-red-300' : 'text-gray-300'
              }`}>
                {node.name}
                {isActiveFile && <span className="text-xs text-red-400 animate-pulse">●</span>}
                {node.name.startsWith('.') && <span className="text-xs text-gray-500 ml-1">(hidden)</span>}
              </span>
            </div>
          )}
          
          {!isEditing && (
            <div className="flex items-center space-x-2">
              {node.type === 'file' && (
                <span className="text-xs text-gray-500 flex-shrink-0">
                  {formatFileSize(nodeSize)}
                </span>
              )}
              
              <span className="text-xs text-gray-600 flex-shrink-0">
                {new Date(node.modified).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
              
              <div className="opacity-0 group-hover:opacity-100 flex items-center space-x-1 transition-opacity">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingNodeId(node.id);
                    setEditingName(node.name);
                  }}
                  className="p-0.5 hover:bg-gray-700 rounded text-gray-400 hover:text-yellow-400"
                  title="Rename (Ctrl+R)"
                >
                  <Edit3 size={12} />
                </button>
              </div>
            </div>
          )}
        </div>
        
        {node.type === 'directory' && isExpanded && node.children && node.children.length > 0 && (
          <div>
            {getSortedNodes(node.children).map((child: FileNode) => 
              renderNode(child, depth + 1)
            )}
          </div>
        )}
      </div>
    );
  };

  const stats = getStats();

  // Initial screen when no folder is open
  if (!rootDirectoryHandle) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-transparent p-4">
        <div className="max-w-2xl w-full text-center">
          <div className="relative mb-4">
            <div className="absolute inset-0 bg-gradient-to-r from-red-500/10 to-purple-500/10 blur-3xl rounded-full"></div>
            <FolderOpen size={64} className="relative mx-auto text-red-400" />
          </div>
          
          <h1 className="text-2xl font-bold bg-gradient-to-r from-red-400 via-purple-400 to-pink-400 bg-clip-text text-transparent mb-2">
            HENU OS File Explorer
          </h1>
          
          <p className="text-gray-400 text-sm mb-4 max-w-md mx-auto">
            Select a folder from your computer to browse files and folders
          </p>
          
          <button
            onClick={handleOpenFolder}
            className="group relative px-6 py-3 bg-gradient-to-r from-red-600 to-purple-600 rounded-xl text-white font-medium transition-all duration-300 transform hover:scale-105 hover:shadow-xl hover:shadow-red-500/30 mb-4"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-red-500 to-purple-500 rounded-xl blur-md opacity-50 group-hover:opacity-70 transition-opacity"></div>
            <span className="relative flex items-center justify-center space-x-2">
              <FolderOpen size={18} />
              <span className="text-base">Open Folder</span>
            </span>
          </button>
          
          {recentFolders.length > 0 && (
            <div className="mt-6 bg-gray-900/30 border border-gray-800 rounded-xl p-4 max-w-md mx-auto">
              <h3 className="text-gray-300 font-medium mb-3">Recent Folders</h3>
              <div className="space-y-2">
                {recentFolders.slice(0, 3).map((folder, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      showToast(`Switch to "${folder.name}" initiated`, 'info');
                      handleOpenFolder();
                    }}
                    className="w-full flex items-center space-x-3 p-2 hover:bg-gray-800/50 rounded-lg cursor-pointer transition-colors"
                  >
                    <FolderIcon size={16} className="text-red-400" />
                    <div className="text-left flex-1">
                      <div className="text-gray-300 text-sm truncate">{folder.name}</div>
                      <div className="text-xs text-gray-500">
                        {new Date(folder.lastOpened).toLocaleDateString()}
                      </div>
                    </div>
                    <ArrowUpRight size={12} className="text-gray-600" />
                  </button>
                ))}
              </div>
            </div>
          )}
          
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto">
            <div className="p-4 bg-gray-900/50 rounded-xl border border-gray-800">
              <div className="w-10 h-10 bg-red-500/10 rounded-lg flex items-center justify-center mb-2 mx-auto">
                <HardDrive size={20} className="text-red-400" />
              </div>
              <h3 className="text-gray-300 font-medium text-sm">Real File Access</h3>
              <p className="text-xs text-gray-500 mt-1">Access actual files from your computer</p>
            </div>
            
            <div className="p-4 bg-gray-900/50 rounded-xl border border-gray-800">
              <div className="w-10 h-10 bg-purple-500/10 rounded-lg flex items-center justify-center mb-2 mx-auto">
                <LayoutGrid size={20} className="text-purple-400" />
              </div>
              <h3 className="text-gray-300 font-medium text-sm">Modern UI</h3>
              <p className="text-xs text-gray-500 mt-1">Beautiful, intuitive interface</p>
            </div>
            
            <div className="p-4 bg-gray-900/50 rounded-xl border border-gray-800">
              <div className="w-10 h-10 bg-green-500/10 rounded-lg flex items-center justify-center mb-2 mx-auto">
                <Zap size={20} className="text-green-400" />
              </div>
              <h3 className="text-gray-300 font-medium text-sm">Fast & Efficient</h3>
              <p className="text-xs text-gray-500 mt-1">Quick file operations</p>
            </div>
          </div>
          
          <div className="mt-6 text-xs text-gray-600">
            <p className="mb-1">Supported in Chrome, Edge, and other Chromium browsers</p>
            <p>You'll need to grant permission to access the folder</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="h-full flex flex-col bg-transparent overflow-hidden">
      {/* Folder Navigation */}
      <div className="p-2 border-b border-gray-800/50 bg-black/40 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <button
            onClick={handleOpenFolder}
            className="group relative px-3 py-1.5 bg-gradient-to-r from-red-600 to-purple-600 rounded text-white text-xs font-medium transition-all duration-200 transform hover:scale-105 hover:shadow-lg hover:shadow-red-500/20 flex items-center space-x-2"
            title="Switch Folder (Ctrl+O)"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-red-500 to-purple-500 rounded blur opacity-30 group-hover:opacity-50 transition-opacity"></div>
            <FolderOpen size={12} className="relative" />
            <span className="relative">Switch Folder</span>
          </button>
          
          {rootDirectoryHandle && (
            <div className="text-xs text-gray-400 font-mono px-2 py-1 bg-black/30 rounded border border-gray-800">
              <span className="text-gray-500">Current: </span>
              <span className="text-gray-300 truncate max-w-[150px]">
                {rootDirectoryHandle.name}
              </span>
            </div>
          )}
        </div>
        
        <div className="flex items-center space-x-1">
          <button
            onClick={handleRefresh}
            className="p-1.5 hover:bg-gray-800 rounded text-gray-500 hover:text-red-400 transition-colors"
            title="Refresh (F5)"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="px-2 py-1.5 border-b border-gray-800 flex items-center justify-between bg-black/20">
        <div className="flex items-center space-x-1">
          <button
            onClick={() => handleNewFile()}
            className="p-2 hover:bg-red-900/30 rounded text-red-400 transition-colors"
            title="New File (Ctrl+N)"
          >
            <FilePlus size={16} />
          </button>

          <button
            onClick={() => handleNewFolder()}
            className="p-2 hover:bg-gray-800 rounded text-gray-400 transition-colors"
            title="New Folder"
          >
            <FolderPlusIcon size={16} />
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-2 hover:bg-purple-900/30 rounded text-purple-400 transition-colors"
            title="Upload Files"
          >
            <Upload size={16} />
          </button>

          <button
            onClick={() => setExpanded(new Set())}
            className="p-2 hover:bg-gray-800 rounded text-gray-400 hover:text-gray-200 transition-colors"
            title="Collapse All Folders"
          >
            <FolderTree size={16} />
          </button>

          <div className="flex items-center space-x-1 bg-gray-900/50 rounded p-1 ml-2">
            <button
              onClick={() => setViewMode('list')}
              className={`px-2 py-1 rounded text-xs transition-all duration-200 ${
                viewMode === 'list' 
                  ? 'bg-gray-800 text-white' 
                  : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              <List size={14} />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`px-2 py-1 rounded text-xs transition-all duration-200 ${
                viewMode === 'grid' 
                  ? 'bg-gray-800 text-white' 
                  : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              <Grid size={14} />
            </button>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setShowInfoPanel(!showInfoPanel)}
            className={`p-1.5 rounded text-xs transition-all duration-200 ${
              showInfoPanel 
                ? 'bg-red-500/10 text-red-400 border border-red-500/20' 
                : 'text-gray-400 hover:text-white hover:bg-gray-800/50'
            }`}
          >
            <PanelRight size={14} />
          </button>
        </div>
      </div>

      {/* Current Location Indicator */}
      {selectedNodeId && (
        <div className="px-2 py-1.5 bg-black/10 border-b border-gray-800/30">
          <div className="flex items-center space-x-2 text-xs">
            <span className="text-gray-500">Creating in:</span>
            <span className="text-gray-300 font-mono truncate max-w-[200px]">
              {(() => {
                const targetDirId = getTargetDirectoryId();
                if (!targetDirId) return '/ (root)';
                const targetNode = findNodeById(targetDirId);
                return targetNode ? targetNode.path : '/ (root)';
              })()}
            </span>
            {selectedNodeId && (
              <span className="text-gray-500 text-xs">
                (Selected: {findNodeById(selectedNodeId)?.name})
              </span>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* File List */}
        <div className={`flex-1 overflow-auto p-1 ${showInfoPanel ? 'w-3/4' : 'w-full'}`}>
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-full">
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-r from-red-500/10 to-purple-500/10 blur-2xl rounded-full"></div>
                <RefreshCw size={32} className="relative text-red-400 animate-spin" />
              </div>
              <div className="mt-4 text-gray-400 text-sm">Loading folder contents...</div>
            </div>
          ) : fileSystem.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-4">
              <div className="relative mb-4">
                <div className="absolute inset-0 bg-gradient-to-r from-red-500/10 to-purple-500/10 blur-3xl rounded-full"></div>
                <FolderIcon size={48} className="relative text-gray-600" />
              </div>
              <h3 className="text-lg font-bold text-gray-300 mb-2">This folder is empty</h3>
              <p className="text-gray-500 mb-4 max-w-md text-sm">
                Create new files or folders, or upload existing files to get started
              </p>
              <div className="flex flex-col sm:flex-row items-center space-y-2 sm:space-y-0 sm:space-x-4">
                <button
                  onClick={handleNewFile}
                  className="px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 rounded text-white font-medium hover:shadow-lg hover:shadow-red-500/30 transition-all duration-300 flex items-center space-x-2"
                >
                  <FilePlus size={14} />
                  <span>New File</span>
                </button>
                <button
                  onClick={handleNewFolder}
                  className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded text-gray-300 font-medium transition-colors flex items-center space-x-2"
                >
                  <FolderPlus size={14} />
                  <span>New Folder</span>
                </button>
              </div>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
              {getSortedNodes(fileSystem).map((node: FileNode) => {
                if (node.name.startsWith('.') && !showHidden) return null;
                if (filterType === 'files' && node.type !== 'file') return null;
                if (filterType === 'folders' && node.type !== 'directory') return null;
                
                const isSelected = multiSelect.has(node.id);
                const isActiveFile = activeFile?.id === node.id;
                const nodeSize = node.type === 'file' ? (node.size || 0) : getFolderSize(node);
                const itemCount = node.type === 'directory' ? (node.children?.length || 0) : null;
                
                return (
                  <div
                    key={node.id}
                    className={`group relative p-3 rounded-lg border cursor-pointer transition-all duration-300 ${
                      isSelected 
                        ? 'border-red-500 bg-red-500/5' 
                        : isActiveFile
                        ? 'border-red-500/30 bg-gray-800/30'
                        : 'border-gray-800 hover:border-gray-700 hover:bg-gray-800/20'
                    }`}
                    onClick={() => handleFileClick(node)}
                    onDoubleClick={() => node.type === 'directory' && handleOpenFolderNode(node)}
                    onContextMenu={(e) => handleContextMenu(e, node)}
                  >
                    <div className="relative z-10">
                      <div className="flex flex-col items-center text-center">
                        <div className="mb-2 p-2 bg-gray-900/50 rounded">
                          {node.type === 'directory' ? (
                            <FolderIcon size={24} className="text-red-400" />
                          ) : (
                            getFileIcon(node.name)
                          )}
                        </div>
                        
                        <div className="w-full">
                          <div className="text-xs font-medium text-gray-200 truncate mb-1">
                            {node.name}
                          </div>
                          <div className="text-xs text-gray-500">
                            {node.type === 'file' 
                              ? formatFileSize(nodeSize)
                              : `${itemCount} items`
                            }
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-0.5">
              {getSortedNodes(fileSystem).map((node: FileNode) => renderNode(node))}
            </div>
          )}
        </div>
        
        {/* Info Panel */}
        {showInfoPanel && selectedNodeId && (
          <div className="w-1/4 border-l border-gray-800 bg-gray-900/50 p-4 overflow-auto">
            <div className="mb-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-mono text-gray-300">File Info</h3>
                <button
                  onClick={() => setShowInfoPanel(false)}
                  className="text-gray-500 hover:text-gray-300"
                >
                  <X size={14} />
                </button>
              </div>
              
              {(() => {
                const node = findNodeById(selectedNodeId);
                if (!node) return null;
                
                const nodeSize = node.type === 'file' ? (node.size || 0) : getFolderSize(node);
                const itemCount = node.type === 'directory' ? (node.children?.length || 0) : null;
                
                return (
                  <div className="space-y-4">
                    <div className="flex items-center space-x-3">
                      <div className="p-2 bg-gray-800 rounded-lg">
                        {node.type === 'directory' ? (
                          <FolderIcon size={24} className="text-yellow-500" />
                        ) : (
                          getFileIcon(node.name)
                        )}
                      </div>
                      <div>
                        <div className="text-gray-300 font-mono truncate">{node.name}</div>
                        <div className="text-xs text-gray-500">{node.type === 'file' ? 'File' : 'Folder'}</div>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="text-xs text-gray-500">Path</div>
                      <div className="text-sm text-gray-300 font-mono bg-gray-800 p-2 rounded break-all">
                        {node.path}
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <div className="text-xs text-gray-500">Size</div>
                        <div className="text-sm text-gray-300">
                          {node.type === 'file'
                            ? formatFileSize(nodeSize)
                            : `${itemCount} items`
                          }
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-500">Modified</div>
                        <div className="text-sm text-gray-300">
                          {new Date(node.modified).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    
                    <div className="pt-4 border-t border-gray-800">
                      <div className="text-xs text-gray-500 mb-2">Quick Actions</div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => {
                            if (node.type === 'file') {
                              handleOpenFile(node);
                            } else {
                              handleOpenFolderNode(node);
                            }
                            setShowInfoPanel(false);
                          }}
                          className="flex items-center justify-center space-x-1 px-2 py-1.5 bg-gray-800 hover:bg-gray-700 rounded text-xs text-gray-300 transition-colors"
                        >
                          <ExternalLink size={12} />
                          <span>Open</span>
                        </button>
                        <button
                          onClick={() => {
                            setEditingNodeId(node.id);
                            setEditingName(node.name);
                            setShowInfoPanel(false);
                          }}
                          className="flex items-center justify-center space-x-1 px-2 py-1.5 bg-gray-800 hover:bg-gray-700 rounded text-xs text-gray-300 transition-colors"
                        >
                          <Edit3 size={12} />
                          <span>Rename</span>
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete "${node.name}"?`)) {
                              handleDeleteNode(node);
                              setShowInfoPanel(false);
                            }
                          }}
                          className="flex items-center justify-center space-x-1 px-2 py-1.5 bg-red-500/10 hover:bg-red-500/20 rounded text-xs text-red-400 transition-colors col-span-2"
                        >
                          <Trash2 size={12} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
            
            <div className="p-4 border-t border-gray-800">
              <div className="text-xs text-gray-500 uppercase tracking-wider mb-2">Storage Stats</div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400">Total Size</span>
                  <span className="text-white">{formatFileSize(stats.totalSize)}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400">Files</span>
                  <span className="text-white">{stats.fileCount}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400">Folders</span>
                  <span className="text-white">{stats.folderCount}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Hidden file input for upload */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleUploadFiles}
        multiple
        className="hidden"
      />

      {/* Context Menu */}
      {showContextMenu && contextNodeId && createPortal(
        <div
          className="fixed z-[9999] bg-gray-900 border border-gray-700 rounded-lg shadow-lg py-1 min-w-48 backdrop-blur-sm max-h-[70vh] overflow-y-auto"
          style={{
            left: Math.min(contextMenuPos.x, window.innerWidth - 200),
            top: Math.min(contextMenuPos.y, window.innerHeight - 300)
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {(() => {
            const node = findNodeById(contextNodeId);
            if (!node) return null;
            const nodeSize = node.type === 'file' ? (node.size || 0) : getFolderSize(node);
            
            return (
              <>
                <div className="px-4 py-2 border-b border-gray-800">
                  <div className="flex items-center space-x-2">
                    <div className="p-1 bg-gray-800/50 rounded">
                      {node.type === 'directory' ? (
                        <FolderIcon size={14} className="text-red-400" />
                      ) : (
                        getFileIcon(node.name)
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-white truncate">{node.name}</div>
                      <div className="text-xs text-gray-400">
                        {node.type === 'file' ? 'File' : 'Folder'} • {formatFileSize(nodeSize)}
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="py-1">
                  <button
                    onClick={() => {
                      if (node.type === 'file') {
                        handleOpenFile(node);
                      } else {
                        handleOpenFolderNode(node);
                      }
                      setShowContextMenu(false);
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-gray-800 text-gray-300 hover:text-white flex items-center space-x-2 group transition-colors duration-200 text-sm"
                  >
                    <ExternalLink size={12} className="text-red-400 group-hover:text-red-300" />
                    <span>Open</span>
                  </button>
                  
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingNodeId(node.id);
                      setEditingName(node.name);
                      setShowContextMenu(false);
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-gray-800 text-gray-300 hover:text-white flex items-center space-x-2 group transition-colors duration-200 text-sm"
                  >
                    <Edit3 size={12} className="text-yellow-400 group-hover:text-yellow-300" />
                    <span>Rename</span>
                  </button>
                  
                  <div className="border-t border-gray-800 my-1"></div>
                  
                  <button
                    onClick={() => {
                      if (confirm(`Delete "${node.name}"?`)) {
                        handleDeleteNode(node);
                      }
                      setShowContextMenu(false);
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-red-500/10 text-red-400 hover:text-red-300 flex items-center space-x-2 group transition-colors duration-200 text-sm"
                  >
                    <Trash2 size={12} />
                    <span>Delete</span>
                  </button>
                </div>
              </>
            );
          })()}
        </div>,
        document.body
      )}

      {/* Status Bar */}
      <div className="px-2 py-1 border-t border-gray-800 bg-black/30">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-1 text-gray-400">
              <FolderIcon size={12} />
              <span>{stats.fileCount + stats.folderCount} items</span>
              <span className="text-gray-600">•</span>
              <span>{formatFileSize(stats.totalSize)}</span>
            </div>
            {multiSelect.size > 0 && (
              <div className="flex items-center space-x-1 text-red-400">
                <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse"></div>
                <span>{multiSelect.size} selected</span>
              </div>
            )}
            {activeFile && (
              <div className="flex items-center space-x-1 text-green-400">
                <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                <span className="truncate max-w-[100px]">{activeFile.name}</span>
              </div>
            )}
          </div>
          
          <div className="flex items-center space-x-2">
            <div className="text-xs text-gray-500">
              {new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes slideIn {
          from {
            transform: translateY(20px) scale(0.95);
            opacity: 0;
          }
          to {
            transform: translateY(0) scale(1);
            opacity: 1;
          }
        }
        
        @keyframes slideOut {
          from {
            transform: translateY(0) scale(1);
            opacity: 1;
          }
          to {
            transform: translateY(20px) scale(0.95);
            opacity: 0;
          }
        }
        
        .animate-slideIn {
          animation: slideIn 0.2s ease-out;
        }
        
        .animate-slideOut {
          animation: slideOut 0.2s ease-in;
        }
        
        ::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        
        ::-webkit-scrollbar-track {
          background: rgba(0, 0, 0, 0.2);
          border-radius: 3px;
        }
        
        ::-webkit-scrollbar-thumb {
          background: rgba(100, 100, 100, 0.5);
          border-radius: 3px;
        }
        
        ::-webkit-scrollbar-thumb:hover {
          background: rgba(150, 150, 150, 0.5);
        }
        
        /* Custom scrollbar for Firefox */
        * {
          scrollbar-width: thin;
          scrollbar-color: rgba(100, 100, 100, 0.5) rgba(0, 0, 0, 0.2);
        }
      `}</style>
    </div>
  );
};