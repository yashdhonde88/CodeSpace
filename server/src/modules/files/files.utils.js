import path from 'node:path';
import { ApiError } from '../../utils/ApiError.js';
const INVALID_CHARS_REGEX = /[<>:"|?*\x00-\x1f]/;
export function normalizeWorkspacePath(rawPath) {
    const unified = rawPath.replace(/\\/g, '/').trim();
    const segments = unified
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean);
    if (segments.length === 0) {
        throw ApiError.badRequest('File or folder path cannot be empty');
    }
    for (const segment of segments) {
        if (segment === '.' || segment === '..') {
            throw ApiError.badRequest('Path traversal segments (. or ..) are not allowed');
        }
        if (INVALID_CHARS_REGEX.test(segment)) {
            throw ApiError.badRequest(`Invalid characters in path segment: ${segment}`);
        }
        if (segment.length > 120) {
            throw ApiError.badRequest('Path segment must be at most 120 characters');
        }
    }
    return segments.join('/');
}
export function detectLanguageFromPath(filePath) {
    const ext = path.posix.extname(filePath).toLowerCase();
    const map = {
        '.js': 'javascript',
        '.mjs': 'javascript',
        '.cjs': 'javascript',
        '.jsx': 'javascript',
        '.ts': 'typescript',
        '.mts': 'typescript',
        '.tsx': 'typescript',
        '.py': 'python',
        '.cpp': 'cpp',
        '.cc': 'cpp',
        '.cxx': 'cpp',
        '.hpp': 'cpp',
        '.h': 'cpp',
        '.c': 'cpp',
        '.html': 'html',
        '.htm': 'html',
        '.css': 'css',
        '.scss': 'css',
        '.json': 'json',
        '.md': 'markdown',
        '.txt': 'plaintext',
        '.yml': 'yaml',
        '.yaml': 'yaml',
    };
    return map[ext] ?? 'plaintext';
}
export function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
