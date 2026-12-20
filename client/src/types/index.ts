export type SupportedLanguage =
  | 'javascript'
  | 'typescript'
  | 'python'
  | 'cpp'
  | 'html';

export type ProjectVisibility = 'private' | 'public';
export type CollaboratorRole = 'editor' | 'viewer';
export type ProjectRole = 'owner' | CollaboratorRole;
export type EditorTheme = 'codespace-dark' | 'vs-dark' | 'hc-black';

export interface UserPreferences {
  editorTheme: EditorTheme;
  fontSize: number;
  tabSize: 2 | 4 | 8;
  defaultLanguage: SupportedLanguage;
  wordWrap: boolean;
  minimap: boolean;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  avatar: string;
  preferences: UserPreferences;
  createdAt: string;
  updatedAt: string;
}

export interface CollaboratorUser {
  _id: string;
  name: string;
  email: string;
  avatar?: string;
}

export interface CollaboratorEntry {
  user: CollaboratorUser;
  role: CollaboratorRole;
  addedAt: string;
}

export interface Project {
  _id: string;
  name: string;
  description: string;
  owner: CollaboratorUser;
  language: SupportedLanguage;
  visibility: ProjectVisibility;
  templateId?: string;
  collaborators: CollaboratorEntry[];
  userRole: ProjectRole;
  fileCount?: number;
  lastOpenedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  language: SupportedLanguage;
  tags: string[];
  fileCount: number;
  files: Array<{ path: string; language: string }>;
}

export interface WorkspaceFile {
  _id: string;
  projectId: string;
  name: string;
  path: string;
  type: 'file' | 'folder';
  language: string;
  content: string;
  size: number;
  createdAt: string;
  updatedAt: string;
}

export type ExecutionStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'compilation_error'
  | 'runtime_error'
  | 'timeout'
  | 'error';

export interface ExecutionRecord {
  _id: string;
  projectId: string;
  userId: string | CollaboratorUser;
  language: string;
  sourceCode: string;
  stdin: string;
  status: ExecutionStatus;
  output: string;
  error: string;
  compileOutput: string;
  executionTime: number | null;
  memoryUsed: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface VersionSnapshot {
  _id: string;
  projectId: string;
  fileId: string;
  userId: CollaboratorUser;
  content: string;
  contentHash: string;
  message: string;
  createdAt: string;
}

export interface InvitationRecord {
  _id: string;
  projectId: string;
  email: string;
  role: CollaboratorRole;
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
