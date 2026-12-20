import mongoose, { type FilterQuery } from 'mongoose';
import { Execution } from '../../models/Execution.js';
import { File } from '../../models/File.js';
import { Invitation } from '../../models/Invitation.js';
import { Project, type IProject } from '../../models/Project.js';
import { VersionHistory } from '../../models/VersionHistory.js';
import { getEffectiveProjectRole } from '../../middleware/projectAccess.middleware.js';
import type { ProjectVisibility, SupportedLanguage } from '../../types/domain.js';
import { getTemplateForLanguage } from '../templates/templates.data.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildStarterFileDocs(
  projectId: mongoose.Types.ObjectId,
  language: SupportedLanguage,
  templateId?: string
) {
  const template = getTemplateForLanguage(language, templateId);
  const folderPaths = new Set<string>();

  for (const file of template.files) {
    const parts = file.path.split('/');
    for (let i = 1; i < parts.length; i++) {
      folderPaths.add(parts.slice(0, i).join('/'));
    }
  }

  const docs: Array<{
    projectId: mongoose.Types.ObjectId;
    name: string;
    path: string;
    type: 'file' | 'folder';
    language: string;
    content: string;
    size: number;
  }> = [];

  for (const folderPath of Array.from(folderPaths).sort()) {
    const name = folderPath.split('/').pop() || folderPath;
    docs.push({
      projectId,
      name,
      path: folderPath,
      type: 'folder',
      language: 'plaintext',
      content: '',
      size: 0,
    });
  }

  for (const file of template.files) {
    const name = file.path.split('/').pop() || file.path;
    docs.push({
      projectId,
      name,
      path: file.path,
      type: 'file',
      language: file.language,
      content: file.content,
      size: Buffer.byteLength(file.content, 'utf8'),
    });
  }

  return docs;
}

export async function createProjectWithTemplate(
  ownerId: mongoose.Types.ObjectId,
  input: {
    name: string;
    description: string;
    language: SupportedLanguage;
    visibility: ProjectVisibility;
    templateId?: string;
  }
) {
  const project = await Project.create({
    name: input.name,
    description: input.description,
    owner: ownerId,
    language: input.language,
    visibility: input.visibility,
    templateId: input.templateId,
    lastOpenedAt: new Date(),
  });

  const fileDocs = buildStarterFileDocs(project._id, input.language, input.templateId);
  if (fileDocs.length > 0) {
    await File.insertMany(fileDocs);
  }

  const populated = await Project.findById(project._id)
    .populate('owner', 'name email avatar')
    .populate('collaborators.user', 'name email avatar');

  return {
    project: populated ?? project,
    userRole: 'owner' as const,
  };
}

export async function listUserProjects(
  userId: mongoose.Types.ObjectId,
  query: {
    search?: string;
    language: string;
    filter: 'all' | 'owned' | 'shared' | 'recent';
    page: number;
    limit: number;
  }
) {
  const conditions: FilterQuery<IProject>[] = [];

  if (query.filter === 'owned') {
    conditions.push({ owner: userId });
  } else if (query.filter === 'shared') {
    conditions.push({ 'collaborators.user': userId });
  } else {
    conditions.push({
      $or: [{ owner: userId }, { 'collaborators.user': userId }],
    });
  }

  if (query.language && query.language !== 'all') {
    conditions.push({ language: query.language });
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    conditions.push({
      $or: [{ name: regex }, { description: regex }],
    });
  }

  const mongoFilter: FilterQuery<IProject> =
    conditions.length === 1 ? conditions[0] : { $and: conditions };

  const sortField: Record<string, 1 | -1> =
    query.filter === 'recent' ? { lastOpenedAt: -1 } : { updatedAt: -1 };
  const skip = (query.page - 1) * query.limit;

  const [projects, total] = await Promise.all([
    Project.find(mongoFilter)
      .sort(sortField)
      .skip(skip)
      .limit(query.limit)
      .populate('owner', 'name email avatar')
      .populate('collaborators.user', 'name email avatar'),
    Project.countDocuments(mongoFilter),
  ]);

  const projectIds = projects.map((p) => p._id);
  const fileCounts = await File.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
    { $match: { projectId: { $in: projectIds }, type: 'file' } },
    { $group: { _id: '$projectId', count: { $sum: 1 } } },
  ]);

  const countMap = new Map(fileCounts.map((item) => [item._id.toString(), item.count]));
  const uid = userId.toString();

  const items = projects.map((project) => ({
    ...project.toJSON(),
    userRole: getEffectiveProjectRole(project, uid) ?? 'viewer',
    fileCount: countMap.get(project._id.toString()) ?? 0,
  }));

  return {
    projects: items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getProjectDetails(
  project: IProject,
  userId?: string | null,
  recordOpen = true
) {
  if (recordOpen && userId) {
    const role = getEffectiveProjectRole(project, userId);
    if (role === 'owner' || role === 'editor') {
      project.lastOpenedAt = new Date();
      await project.save();
    }
  }

  const populated = await Project.findById(project._id)
    .populate('owner', 'name email avatar')
    .populate('collaborators.user', 'name email avatar');

  const doc = populated ?? project;
  return {
    project: {
      ...doc.toJSON(),
      userRole: getEffectiveProjectRole(doc, userId) ?? 'viewer',
    },
  };
}

export async function updateProjectMetadata(
  project: IProject,
  updates: Partial<{
    name: string;
    description: string;
    language: SupportedLanguage;
    visibility: ProjectVisibility;
  }>
) {
  if (updates.name !== undefined) project.name = updates.name;
  if (updates.description !== undefined) project.description = updates.description;
  if (updates.language !== undefined) project.language = updates.language;
  if (updates.visibility !== undefined) project.visibility = updates.visibility;

  await project.save();
  const populated = await Project.findById(project._id)
    .populate('owner', 'name email avatar')
    .populate('collaborators.user', 'name email avatar');

  return populated ?? project;
}

export async function deleteProjectCascade(projectId: mongoose.Types.ObjectId): Promise<void> {
  await Promise.all([
    File.deleteMany({ projectId }),
    Execution.deleteMany({ projectId }),
    Invitation.deleteMany({ projectId }),
    VersionHistory.deleteMany({ projectId }),
    Project.deleteOne({ _id: projectId }),
  ]);
}
