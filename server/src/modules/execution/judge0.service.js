import axios from 'axios';
import { env } from '../../config/env.js';
export const JUDGE0_LANGUAGE_MAP = {
    javascript: 63,
    typescript: 74,
    python: 71,
    cpp: 54,
};
export const ONLINECOMPILER_LANGUAGE_MAP = {
    javascript: 'nodejs-24',
    typescript: 'typescript-deno',
    python: 'python-3.14',
    cpp: 'g++-15-cpp20',
};
export const EXECUTION_LIMITS = {
    CPU_TIME_LIMIT_SEC: 5,
    WALL_TIME_LIMIT_SEC: 10,
    MEMORY_LIMIT_KB: 128000,
    MAX_FILE_SIZE_KB: 4096,
    MAX_OUTPUT_CHARS: 65536,
    POLL_INTERVAL_MS: 650,
    MAX_POLL_ATTEMPTS: 22,
};
export function getExecutionProvider() {
    if (env.JUDGE0_API_URL && env.JUDGE0_API_URL.trim().length > 0) {
        return 'judge0';
    }
    if (env.ONLINECOMPILER_API_KEY && env.ONLINECOMPILER_API_KEY.trim().length > 0) {
        return 'onlinecompiler';
    }
    return null;
}
export function isJudge0Configured() {
    return getExecutionProvider() !== null;
}
export function truncateOutput(raw) {
    if (!raw)
        return '';
    if (raw.length <= EXECUTION_LIMITS.MAX_OUTPUT_CHARS) {
        return raw;
    }
    return `${raw.slice(0, EXECUTION_LIMITS.MAX_OUTPUT_CHARS)}\n...[output truncated at 64KB limit]`;
}
function decodeBase64(value) {
    if (!value)
        return '';
    try {
        return Buffer.from(value, 'base64').toString('utf8');
    }
    catch {
        return value;
    }
}
function encodeBase64(value) {
    return Buffer.from(value, 'utf8').toString('base64');
}
function mapJudge0Status(statusId) {
    if (statusId === 3)
        return 'completed';
    if (statusId === 5)
        return 'timeout';
    if (statusId === 6)
        return 'compilation_error';
    if (statusId >= 7 && statusId <= 12)
        return 'runtime_error';
    return 'error';
}
function buildJudge0Headers() {
    const headers = {
        'Content-Type': 'application/json',
    };
    if (env.JUDGE0_API_KEY) {
        headers['X-RapidAPI-Key'] = env.JUDGE0_API_KEY;
        if (env.JUDGE0_API_HOST) {
            headers['X-RapidAPI-Host'] = env.JUDGE0_API_HOST;
        }
    }
    if (env.JUDGE0_AUTH_TOKEN) {
        headers['X-Auth-Token'] = env.JUDGE0_AUTH_TOKEN;
    }
    return headers;
}
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
async function runWithOnlineCompiler(params) {
    const compiler = ONLINECOMPILER_LANGUAGE_MAP[params.language];
    if (!compiler) {
        return {
            status: 'error',
            output: '',
            error: `Language "${params.language}" is not supported for execution.`,
            compileOutput: '',
            executionTime: null,
            memoryUsed: null,
        };
    }
    const baseUrl = (env.ONLINECOMPILER_API_URL || 'https://api.onlinecompiler.io').replace(/\/+$/, '');
    try {
        const res = await axios.post(`${baseUrl}/api/run-code-sync/`, {
            compiler,
            code: params.sourceCode,
            input: params.stdin || '',
            time_limit: EXECUTION_LIMITS.CPU_TIME_LIMIT_SEC,
        }, {
            headers: {
                'Content-Type': 'application/json',
                Authorization: env.ONLINECOMPILER_API_KEY.trim(),
            },
            timeout: 15000,
        });
        const data = res.data || {};
        const stdout = truncateOutput(data.output || '');
        const stderr = truncateOutput(data.error || '');
        const parsedTime = data.time ? Number.parseFloat(String(data.time)) : null;
        const parsedMemory = data.memory ? Number.parseInt(String(data.memory), 10) : null;
        let status = 'completed';
        if (data.exit_code === 124) {
            status = 'timeout';
        }
        else if (data.status !== 'success' || (typeof data.exit_code === 'number' && data.exit_code !== 0)) {
            status = 'runtime_error';
        }
        return {
            status,
            output: stdout,
            error: stderr,
            compileOutput: '',
            executionTime: Number.isFinite(parsedTime) ? parsedTime : null,
            memoryUsed: Number.isFinite(parsedMemory) ? parsedMemory : null,
        };
    }
    catch (err) {
        if (axios.isAxiosError(err) && err.response) {
            const apiErr = err.response.data?.error || err.response.statusText || 'Execution API request failed';
            return {
                status: 'error',
                output: '',
                error: `OnlineCompiler error (${err.response.status}): ${apiErr}`,
                compileOutput: '',
                executionTime: null,
                memoryUsed: null,
            };
        }
        throw err;
    }
}
export async function runWithJudge0(params) {
    const provider = getExecutionProvider();
    if (provider === 'onlinecompiler') {
        return runWithOnlineCompiler(params);
    }
    const languageId = JUDGE0_LANGUAGE_MAP[params.language];
    if (!languageId) {
        return {
            status: 'error',
            output: '',
            error: `Language "${params.language}" is not supported for execution.`,
            compileOutput: '',
            executionTime: null,
            memoryUsed: null,
        };
    }
    if (provider !== 'judge0') {
        return {
            status: 'error',
            output: '',
            error: 'Sandboxed execution service is not configured. Set ONLINECOMPILER_API_KEY or JUDGE0_API_URL on the server to enable remote code execution.',
            compileOutput: '',
            executionTime: null,
            memoryUsed: null,
        };
    }
    const baseUrl = env.JUDGE0_API_URL.replace(/\/+$/, '');
    const headers = buildJudge0Headers();
    const submitRes = await axios.post(`${baseUrl}/submissions?base64_encoded=true&wait=false`, {
        language_id: languageId,
        source_code: encodeBase64(params.sourceCode),
        stdin: encodeBase64(params.stdin),
        cpu_time_limit: EXECUTION_LIMITS.CPU_TIME_LIMIT_SEC,
        wall_time_limit: EXECUTION_LIMITS.WALL_TIME_LIMIT_SEC,
        memory_limit: EXECUTION_LIMITS.MEMORY_LIMIT_KB,
        max_file_size: EXECUTION_LIMITS.MAX_FILE_SIZE_KB,
    }, {
        headers,
        timeout: 10000,
    });
    const token = submitRes.data?.token;
    if (!token) {
        return {
            status: 'error',
            output: '',
            error: 'Judge0 API did not return a submission token.',
            compileOutput: '',
            executionTime: null,
            memoryUsed: null,
        };
    }
    for (let attempt = 0; attempt < EXECUTION_LIMITS.MAX_POLL_ATTEMPTS; attempt++) {
        const pollRes = await axios.get(`${baseUrl}/submissions/${encodeURIComponent(token)}?base64_encoded=true&fields=token,stdout,stderr,compile_output,message,time,memory,status`, {
            headers,
            timeout: 10000,
        });
        const data = pollRes.data;
        const statusId = data.status?.id ?? 0;
        // 1 = In Queue, 2 = Processing
        if (statusId === 1 || statusId === 2) {
            await sleep(EXECUTION_LIMITS.POLL_INTERVAL_MS);
            continue;
        }
        const stdout = truncateOutput(decodeBase64(data.stdout));
        const stderr = truncateOutput(decodeBase64(data.stderr));
        const compileOutput = truncateOutput(decodeBase64(data.compile_output));
        const message = decodeBase64(data.message);
        const parsedTime = data.time ? Number.parseFloat(data.time) : null;
        return {
            status: mapJudge0Status(statusId),
            judge0Token: token,
            output: stdout,
            error: stderr || (statusId > 3 && !compileOutput ? message || data.status?.description || '' : ''),
            compileOutput,
            executionTime: Number.isFinite(parsedTime) ? parsedTime : null,
            memoryUsed: typeof data.memory === 'number' ? data.memory : null,
        };
    }
    return {
        status: 'timeout',
        judge0Token: token,
        output: '',
        error: 'Execution polling timed out before completion.',
        compileOutput: '',
        executionTime: null,
        memoryUsed: null,
    };
}
