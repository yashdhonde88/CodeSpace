import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { api, getApiErrorMessage } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
import { toast } from '@/store/useToastStore';
import type {
  Project,
  ProjectTemplate,
  ProjectVisibility,
  SupportedLanguage,
} from '@/types';

const LANGUAGE_OPTIONS: Array<{ value: SupportedLanguage; label: string }> = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'cpp', label: 'C++' },
  { value: 'html', label: 'HTML / CSS' },
];

interface CreateProjectModalProps {
  open: boolean;
  onClose: () => void;
  templates: ProjectTemplate[];
  initialTemplate?: ProjectTemplate | null;
  onCreated: (project: Project) => void;
}

export function CreateProjectModal({
  open,
  onClose,
  templates,
  initialTemplate,
  onCreated,
}: CreateProjectModalProps) {
  const defaultLanguage =
    useAuthStore((s) => s.user?.preferences?.defaultLanguage) || 'typescript';

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState<SupportedLanguage>(defaultLanguage);
  const [visibility, setVisibility] = useState<ProjectVisibility>('private');
  const [templateId, setTemplateId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      if (initialTemplate) {
        setName(`${initialTemplate.name}`);
        setDescription(initialTemplate.description);
        setLanguage(initialTemplate.language);
        setTemplateId(initialTemplate.id);
      } else {
        setName('');
        setDescription('');
        setLanguage(defaultLanguage);
        const match = templates.find((t) => t.language === defaultLanguage);
        setTemplateId(match?.id || '');
      }
      setVisibility('private');
    }
  }, [open, initialTemplate, defaultLanguage, templates]);

  const handleLanguageChange = (nextLang: SupportedLanguage) => {
    setLanguage(nextLang);
    const matchingTemplate = templates.find((t) => t.language === nextLang);
    setTemplateId(matchingTemplate?.id || '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Project name is required');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await api.post('/projects', {
        name: name.trim(),
        description: description.trim(),
        language,
        visibility,
        templateId: templateId || undefined,
      });
      const created = res.data.data.project as Project;
      toast.success('Project created', `${created.name} is ready in the IDE.`);
      onCreated(created);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create project'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create New Workspace"
      description="Configure your collaborative workspace and starter template."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="project-name" className="block text-xs font-medium text-muted-foreground">
            Project name
          </label>
          <Input
            id="project-name"
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="realtime-collab-service"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="project-desc"
            className="block text-xs font-medium text-muted-foreground"
          >
            Description (optional)
          </label>
          <Textarea
            id="project-desc"
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short summary of what your team is building..."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="project-lang"
              className="block text-xs font-medium text-muted-foreground"
            >
              Language
            </label>
            <select
              id="project-lang"
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value as SupportedLanguage)}
              className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/60"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="project-visibility"
              className="block text-xs font-medium text-muted-foreground"
            >
              Visibility
            </label>
            <select
              id="project-visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as ProjectVisibility)}
              className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/60"
            >
              <option value="private">Private (Collaborators only)</option>
              <option value="public">Public (Read-only viewable)</option>
            </select>
          </div>
        </div>

        {templates.length > 0 && (
          <div className="space-y-1.5">
            <label
              htmlFor="project-template"
              className="block text-xs font-medium text-muted-foreground"
            >
              Starter template
            </label>
            <select
              id="project-template"
              value={templateId}
              onChange={(e) => {
                const id = e.target.value;
                setTemplateId(id);
                const found = templates.find((t) => t.id === id);
                if (found) setLanguage(found.language);
              }}
              className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/60"
            >
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name} ({tpl.fileCount} starter files)
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              'Create & Open IDE'
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
