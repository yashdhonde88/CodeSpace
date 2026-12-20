import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { getFileWithProjectAccess } from '../files/files.service.js';
import {
  createFileSnapshot,
  listFileVersions,
  restoreFileVersion,
} from './versions.service.js';

export const createVersion = asyncHandler(async (req: Request, res: Response) => {
  const { file, project } = await getFileWithProjectAccess(
    req.params.id,
    req.user!._id.toString(),
    'editor'
  );
  const result = await createFileSnapshot(file, project, req.user!._id, req.body);
  sendSuccess(
    res,
    result,
    result.deduplicated ? 200 : 201,
    result.deduplicated
      ? 'No changes since latest snapshot'
      : 'Snapshot saved'
  );
});

export const getVersions = asyncHandler(async (req: Request, res: Response) => {
  const { file } = await getFileWithProjectAccess(
    req.params.id,
    req.user?._id.toString() ?? null,
    'viewer'
  );
  const versions = await listFileVersions(file._id);
  sendSuccess(res, { versions });
});

export const restoreVersion = asyncHandler(async (req: Request, res: Response) => {
  const { file, project } = await getFileWithProjectAccess(
    req.params.id,
    req.user!._id.toString(),
    'editor'
  );
  const result = await restoreFileVersion(
    file,
    project,
    req.params.versionId,
    req.user!._id
  );
  sendSuccess(res, result, 200, 'Version restored successfully');
});
