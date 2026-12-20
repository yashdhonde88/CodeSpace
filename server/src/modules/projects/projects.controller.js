import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { createProjectWithTemplate, deleteProjectCascade, getProjectDetails, listUserProjects, updateProjectMetadata, } from './projects.service.js';
export const createProject = asyncHandler(async (req, res) => {
    const { project, userRole } = await createProjectWithTemplate(req.user._id, req.body);
    sendSuccess(res, { project: { ...project.toJSON(), userRole } }, 201, 'Project created successfully');
});
export const getProjects = asyncHandler(async (req, res) => {
    const result = await listUserProjects(req.user._id, req.query);
    sendSuccess(res, { projects: result.projects }, 200, undefined, result.meta);
});
export const getProjectById = asyncHandler(async (req, res) => {
    const data = await getProjectDetails(req.project, req.user?._id.toString() ?? null, true);
    sendSuccess(res, data);
});
export const updateProject = asyncHandler(async (req, res) => {
    const updated = await updateProjectMetadata(req.project, req.body);
    sendSuccess(res, { project: { ...updated.toJSON(), userRole: req.projectRole } }, 200, 'Project updated successfully');
});
export const deleteProject = asyncHandler(async (req, res) => {
    await deleteProjectCascade(req.project._id);
    sendSuccess(res, { deleted: true }, 200, 'Project deleted successfully');
});
