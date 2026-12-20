import mongoose from 'mongoose';
import type { IFile } from '../../models/File.js';
import type { IProject } from '../../models/Project.js';
import { VersionHistory } from '../../models/VersionHistory.js';
import { ApiError } from '../../utils/ApiError.js';
import { computeContentHash } from '../../utils/tokens.js';
import { updateFileContent } from '../files/files.service.js';

const MAX_VERSIONS_PER_FILE = 50;

export async function createFileSnapshot(
  file: IFile,
  project: IProject,
  userId: mongoose.Types.ObjectId,
  options: { message?: string; content?: string }
) {
  if (file.type === 'folder') {
    throw ApiError.badRequest('Cannot create version snapshot for a folder');
  }

  let effectiveContent = file.content;
  if (options.content !== undefined && options.content !== file.content) {
    await updateFileContent(file, project, options.content, true);
    effectiveContent = options.content;
  }

  const contentHash = computeContentHash(effectiveContent);
  const latest = await VersionHistory.findOne({ fileId: file._id })
    .sort({ createdAt: -1 })
    .populate('userId', 'name email avatar');

  if (latest && latest.contentHash === contentHash) {
    return {
      version: latest,
      deduplicated: true,
    };
  }

  const created = await VersionHistory.create({
    projectId: project._id,
    fileId: file._id,
    userId,
    content: effectiveContent,
    contentHash,
    message: options.message?.trim() || 'Manual snapshot',
  });

  // Retention cap: prune oldest beyond MAX_VERSIONS_PER_FILE
  const totalCount = await VersionHistory.countDocuments({ fileId: file._id });
  if (totalCount > MAX_VERSIONS_PER_FILE) {
    const stale = await VersionHistory.find({ fileId: file._id })
      .sort({ createdAt: -1 })
      .skip(MAX_VERSIONS_PER_FILE)
      .select('_id');
    if (stale.length > 0) {
      await VersionHistory.deleteMany({ _id: { $in: stale.map((s) => s._id) } });
    }
  }

  const populated = await VersionHistory.findById(created._id).populate(
    'userId',
    'name email avatar'
  );

  return {
    version: populated ?? created,
    deduplicated: false,
  };
}

export async function listFileVersions(fileId: mongoose.Types.ObjectId) {
  return VersionHistory.find({ fileId })
    .sort({ createdAt: -1 })
    .limit(MAX_VERSIONS_PER_FILE)
    .populate('userId', 'name email avatar');
}

export async function restoreFileVersion(
  file: IFile,
  project: IProject,
  versionId: string,
  userId: mongoose.Types.ObjectId
) {
  if (!mongoose.isValidObjectId(versionId)) {
    throw ApiError.badRequest('Invalid version ID');
  }

  const target = await VersionHistory.findOne({
    _id: versionId,
    fileId: file._id,
  });
  if (!target) {
    throw ApiError.notFound('Version snapshot not found');
  }

  // Save a safety snapshot of current file state before restoring if changed
  if (file.content !== target.content) {
    await createFileSnapshot(file, project, userId, {
      message: 'Auto-backup before restore',
    });
  }

  const updatedFile = await updateFileContent(file, project, target.content, true);
  return {
    file: updatedFile,
    restoredVersion: target,
  };
}
