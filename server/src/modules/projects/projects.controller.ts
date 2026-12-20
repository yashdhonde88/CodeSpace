import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import {
  createProjectWithTemplate,
  deleteProjectCascade,
  getProjectDetails,
  listUserProjects,
  updateProjectMetadata,
} from './projects.service.js';

export const createProject = asyncHandler(async (req: Request, res: Response) => {
  const { project, userRole } = await createProjectWithTemplate(req.user!._id, req.body);
  sendSuccess(
    res,
    { project: { ...project.toJSON(), userRole } },
    201,
    'Project created successfully'
  );
});

export const getProjects = asyncHandler(async (req: Request, res: Response) => {
  const result = await listUserProjects(req.user!._id, req.query as unknown as {
    search?: string;
    language: string;
    filter: 'all' | 'owned' | 'shared' | 'recent';
    page: number;
    limit: number;
  });
  sendSuccess(res, { projects: result.projects }, 200, undefined, result.meta);
});

export const getProjectById = asyncHandler(async (req: Request, res: Response) => {
  const data = await getProjectDetails(
    req.project!,
    req.user?._id.toString() ?? null,
    true
  );
  sendSuccess(res, data);
});

export const updateProject = asyncHandler(async (req: Request, res: Response) => {
  const updated = await updateProjectMetadata(req.project!, req.body);
  sendSuccess(
    res,
    { project: { ...updated.toJSON(), userRole: req.projectRole } },
    200,
    'Project updated successfully'
  );
});

export const deleteProject = asyncHandler(async (req: Request, res: Response) => {
  await deleteProjectCascade(req.project!._id);
  sendSuccess(res, { deleted: true }, 200, 'Project deleted successfully');
});
