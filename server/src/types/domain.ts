export const SUPPORTED_LANGUAGES = [
  'javascript',
  'typescript',
  'python',
  'cpp',
  'html',
] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const COLLABORATOR_ROLES = ['editor', 'viewer'] as const;
export type CollaboratorRole = (typeof COLLABORATOR_ROLES)[number];

export type ProjectRole = 'owner' | CollaboratorRole;

export const PROJECT_VISIBILITIES = ['private', 'public'] as const;
export type ProjectVisibility = (typeof PROJECT_VISIBILITIES)[number];

export const EDITOR_THEMES = ['codespace-dark', 'vs-dark', 'hc-black'] as const;
export type EditorTheme = (typeof EDITOR_THEMES)[number];
