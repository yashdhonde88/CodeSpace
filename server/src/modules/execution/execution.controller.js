import mongoose from 'mongoose';
import { enqueueExecutionJob } from '../../jobs/execution.queue.js';
import { getEffectiveProjectRole } from '../../middleware/projectAccess.middleware.js';
import { Execution } from '../../models/Execution.js';
import { Project } from '../../models/Project.js';
import { ApiError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { getExecutionProvider, isJudge0Configured, JUDGE0_LANGUAGE_MAP } from './judge0.service.js';
export const getExecutionConfig = asyncHandler(async (_req, res) => {
    sendSuccess(res, {
        configured: isJudge0Configured(),
        provider: getExecutionProvider(),
        supportedLanguages: Object.keys(JUDGE0_LANGUAGE_MAP),
    });
});
export const submitExecution = asyncHandler(async (req, res) => {
    const { language, sourceCode, stdin } = req.body;
    const execution = await Execution.create({
        projectId: req.project._id,
        userId: req.user._id,
        language,
        sourceCode,
        stdin: stdin || '',
        status: 'queued',
    });
    await enqueueExecutionJob(execution._id.toString());
    sendSuccess(res, { execution }, 202, isJudge0Configured()
        ? 'Code execution queued'
        : 'Execution queued (sandbox runner not configured on server)');
});
export const getExecutionById = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
        throw ApiError.badRequest('Invalid execution ID');
    }
    const execution = await Execution.findById(id).populate('userId', 'name email avatar');
    if (!execution) {
        throw ApiError.notFound('Execution record not found');
    }
    const project = await Project.findById(execution.projectId);
    if (!project) {
        throw ApiError.notFound('Associated project not found');
    }
    const role = getEffectiveProjectRole(project, req.user?._id.toString() ?? null);
    if (!role) {
        throw ApiError.forbidden('You do not have access to this execution record');
    }
    sendSuccess(res, { execution });
});
export const getProjectExecutionHistory = asyncHandler(async (req, res) => {
    const { page, limit } = req.query;
    const skip = (page - 1) * limit;
    const [executions, total] = await Promise.all([
        Execution.find({ projectId: req.project._id })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('userId', 'name email avatar'),
        Execution.countDocuments({ projectId: req.project._id }),
    ]);
    sendSuccess(res, { executions }, 200, undefined, {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
    });
});
