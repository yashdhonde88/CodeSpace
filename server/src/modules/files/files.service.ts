import mongoose from 'mongoose';
import {
  getEffectiveProjectRole,
  hasRequiredRole,
} from '../../middleware/projectAccess.middleware.js';
import { File, type IFile } from '../../models/File.js';
import { Project, type IProject } from '../../models/Project.js';
import { VersionHistory } from '../../models/VersionHistory.js';
import type { ProjectRole } from '../../types/domain.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  detectLanguageFromPath,
  escapeRegex,
  normalizeWorkspacePath,
} from './files.utils.js';

type FileMutationListener = (event: {
  projectId: string;
  fileId: string;
  content: string;
}) => void;

let fileMutationListener: FileMutationListener | null = null;

export function registerFileMutationListener(listener: FileMutationListener): void {
  fileMutationListener = listener;
}

export async function getFileWithProjectAccess(
  fileId: string,
  userId: string | null,
  minRole: ProjectRole
): Promise<{ file: IFile; project: IProject; role: ProjectRole }> {
  if (!mongoose.isValidObjectId(fileId)) {
    throw ApiError.badRequest('Invalid file ID');
  }

  const file = await File.findById(fileId);
  if (!file) {
    throw ApiError.notFound('File not found');
  }

  const project = await Project.findById(file.projectId);
  if (!project) {
    throw ApiError.notFound('Parent project not found');
  }

  const role = getEffectiveProjectRole(project, userId);
  if (!role) {
    throw userId
      ? ApiError.forbidden('You do not have access to this workspace')
      : ApiError.unauthorized('Authentication required');
  }

  if (!hasRequiredRole(role, minRole)) {
    throw ApiError.forbidden(`Requires ${minRole} permission for this workspace`);
  }

  return { file, project, role };
}

export async function listProjectFiles(projectId: mongoose.Types.ObjectId): Promise<IFile[]> {
  return File.find({ projectId }).sort({ type: -1, path: 1 });
}

export async function createFileNode(
  project: IProject,
  input: { path: string; type: 'file' | 'folder'; content?: string }
): Promise<IFile> {
  const normalizedPath = normalizeWorkspacePath(input.path);

  const existing = await File.findOne({ projectId: project._id, path: normalizedPath });
  if (existing) {
    throw ApiError.conflict(`A ${existing.type} already exists at "${normalizedPath}"`);
  }

  // Ensure parent folders exist cleanly
  const segments = normalizedPath.split('/');
  for (let i = 1; i < segments.length; i++) {
    const parentPath = segments.slice(0, i).join('/');
    const parentNode = await File.findOne({ projectId: project._id, path: parentPath });
    if (parentNode && parentNode.type === 'file') {
      throw ApiError.badRequest(
        `Cannot create item inside "${parentPath}" because it is a file`
      );
    }
    if (!parentNode) {
      await File.create({
        projectId: project._id,
        name: segments[i - 1],
        path: parentPath,
        type: 'folder',
        language: 'plaintext',
        content: '',
        size: 0,
      });
    }
  }

  const name = segments[segments.length - 1];
  const content = input.type === 'folder' ? '' : input.content || '';
  const language =
    input.type === 'folder' ? 'plaintext' : detectLanguageFromPath(normalizedPath);

  const created = await File.create({
    projectId: project._id,
    name,
    path: normalizedPath,
    type: input.type,
    language,
    content,
    size: Buffer.byteLength(content, 'utf8'),
  });

  project.updatedAt = new Date();
  await project.save();

  return created;
}

export async function updateFileContent(
  file: IFile,
  project: IProject,
  content: string,
  syncYjs = true
): Promise<IFile> {
  if (file.type === 'folder') {
    throw ApiError.badRequest('Cannot write text content to a folder');
  }

  file.content = content;
  file.size = Buffer.byteLength(content, 'utf8');
  await file.save();

  project.updatedAt = new Date();
  await project.save();

  if (syncYjs && fileMutationListener) {
    fileMutationListener({
      projectId: project._id.toString(),
      fileId: file._id.toString(),
      content,
    });
  }

  return file;
}

export async function renameFileNode(
  file: IFile,
  project: IProject,
  rawTarget: string
): Promise<{ updated: IFile; allFiles: IFile[] }> {
  let targetPath: string;
  if (rawTarget.includes('/') || rawTarget.includes('\\')) {
    targetPath = normalizeWorkspacePath(rawTarget);
  } else {
    const cleanName = normalizeWorkspacePath(rawTarget);
    const parentSegments = file.path.split('/').slice(0, -1);
    targetPath = [...parentSegments, cleanName].join('/');
  }

  if (targetPath === file.path) {
    const allFiles = await listProjectFiles(project._id);
    return { updated: file, allFiles };
  }

  if (file.type === 'folder' && targetPath.startsWith(`${file.path}/`)) {
    throw ApiError.badRequest('Cannot move a folder inside itself');
  }

  const collision = await File.findOne({ projectId: project._id, path: targetPath });
  if (collision) {
    throw ApiError.conflict(`Target path "${targetPath}" already exists`);
  }

  const oldPath = file.path;
  const newName = targetPath.split('/').pop() || targetPath;
  file.path = targetPath;
  file.name = newName;
  if (file.type === 'file') {
    file.language = detectLanguageFromPath(targetPath);
  }
  await file.save();

  if (file.type === 'folder') {
    const prefixRegex = new RegExp(`^${escapeRegex(oldPath)}/`);
    const descendants = await File.find({
      projectId: project._id,
      path: prefixRegex,
    });

    for (const child of descendants) {
      child.path = child.path.replace(prefixRegex, `${targetPath}/`);
      await child.save();
    }
  }

  project.updatedAt = new Date();
  await project.save();

  const allFiles = await listProjectFiles(project._id);
  return { updated: file, allFiles };
}

export async function deleteFileNode(
  file: IFile,
  project: IProject
): Promise<{ deletedIds: string[] }> {
  const deletedIds: string[] = [file._id.toString()];

  if (file.type === 'folder') {
    const prefixRegex = new RegExp(`^${escapeRegex(file.path)}/`);
    const descendants = await File.find({
      projectId: project._id,
      path: prefixRegex,
    }).select('_id');

    for (const d of descendants) {
      deletedIds.push(d._id.toString());
    }
  }

  const objectIds = deletedIds.map((id) => new mongoose.Types.ObjectId(id));
  await Promise.all([
    File.deleteMany({ _id: { $in: objectIds } }),
    VersionHistory.deleteMany({ fileId: { $in: objectIds } }),
  ]);

  project.updatedAt = new Date();
  await project.save();

  return { deletedIds };
}
