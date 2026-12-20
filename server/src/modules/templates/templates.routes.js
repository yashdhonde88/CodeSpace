import { Router } from 'express';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { PROJECT_TEMPLATES } from './templates.data.js';
const router = Router();
router.get('/', (_req, res) => {
    const templates = PROJECT_TEMPLATES.map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        language: t.language,
        tags: t.tags,
        fileCount: t.files.length,
        files: t.files.map((f) => ({ path: f.path, language: f.language })),
    }));
    sendSuccess(res, { templates });
});
export default router;
