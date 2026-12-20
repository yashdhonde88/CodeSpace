import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import {
  createFileNode,
  deleteFileNode,
  getFileWithProjectAccess,
  listProjectFiles,
  renameFileNode,
  updateFileContent,
} from './files.service.js';

export const getProjectFiles = asyncHandler(async (req: Request, res: Response) => {
  const files = await listProjectFiles(req.project!._id);
  sendSuccess(res, { files });
});

export const createProjectFile = asyncHandler(async (req: Request, res: Response) => {
  const file = await createFileNode(req.project!, req.body);
  const files = await listProjectFiles(req.project!._id);
  sendSuccess(res, { file, files }, 201, 'Created successfully');
});

export const getFileById = asyncHandler(async (req: Request, res: Response) => {
  const { file } = await getFileWithProjectAccess(
    req.params.id,
    req.user?._id.toString() ?? null,
    'viewer'
  );
  sendSuccess(res, { file });
});

export const updateFileById = asyncHandler(async (req: Request, res: Response) => {
  const { file, project } = await getFileWithProjectAccess(
    req.params.id,
    req.user!._id.toString(),
    'editor'
  );
  const updated = await updateFileContent(file, project, req.body.content, true);
  sendSuccess(res, { file: updated }, 200, 'File saved');
});

export const renameFileById = asyncHandler(async (req: Request, res: Response) => {
  const { file, project } = await getFileWithProjectAccess(
    req.params.id,
    req.user!._id.toString(),
    'editor'
  );
  const result = await renameFileNode(file, project, req.body.newPath);
  sendSuccess(
    res,
    { file: result.updated, files: result.allFiles },
    200,
    'Renamed successfully'
  );
});

export const deleteFileById = asyncHandler(async (req: Request, res: Response) => {
  const { file, project } = await getFileWithProjectAccess(
    req.params.id,
    req.user!._id.toString(),
    'editor'
  );
  const result = await deleteFileNode(file, project);
  sendSuccess(res, result, 200, 'Deleted successfully');
});
