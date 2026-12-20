import { Queue, Worker } from 'bullmq';
import { env } from '../config/env.js';
import { Execution } from '../models/Execution.js';
import { runWithJudge0 } from '../modules/execution/judge0.service.js';
import { logger } from '../utils/logger.js';
let broadcastExecutionUpdate = null;
let bullQueue = null;
let bullWorker = null;
export function registerExecutionBroadcaster(fn) {
    broadcastExecutionUpdate = fn;
}
export async function processExecutionJob(executionId) {
    const execution = await Execution.findById(executionId);
    if (!execution)
        return;
    const projectId = execution.projectId.toString();
    execution.status = 'running';
    await execution.save();
    broadcastExecutionUpdate?.(projectId, {
        execution: execution.toJSON(),
    });
    try {
        const outcome = await runWithJudge0({
            language: execution.language,
            sourceCode: execution.sourceCode,
            stdin: execution.stdin,
        });
        execution.status = outcome.status;
        execution.judge0Token = outcome.judge0Token;
        execution.output = outcome.output;
        execution.error = outcome.error;
        execution.compileOutput = outcome.compileOutput;
        execution.executionTime = outcome.executionTime;
        execution.memoryUsed = outcome.memoryUsed;
        await execution.save();
    }
    catch (err) {
        execution.status = 'error';
        execution.error =
            err instanceof Error ? err.message : 'Unexpected failure communicating with execution engine';
        await execution.save();
    }
    broadcastExecutionUpdate?.(projectId, {
        execution: execution.toJSON(),
    });
}
function ensureBullQueue() {
    if (!env.REDIS_URL || env.isTest) {
        return null;
    }
    if (!bullQueue) {
        const connection = { url: env.REDIS_URL };
        bullQueue = new Queue('codespace-execution', { connection });
        bullWorker = new Worker('codespace-execution', async (job) => {
            await processExecutionJob(job.data.executionId);
        }, { connection, concurrency: 5 });
        bullWorker.on('failed', (job, err) => {
            logger.error('BullMQ execution job failed', {
                jobId: job?.id,
                error: err.message,
            });
        });
    }
    return bullQueue;
}
export async function enqueueExecutionJob(executionId) {
    if (env.isTest) {
        return;
    }
    const queue = ensureBullQueue();
    if (queue) {
        await queue.add('run-submission', { executionId }, { removeOnComplete: 100, removeOnFail: 100 });
        return;
    }
    // Fallback async worker when Redis is unavailable
    setImmediate(() => {
        void processExecutionJob(executionId).catch((err) => {
            logger.error('Fallback execution worker error', {
                executionId,
                error: err instanceof Error ? err.message : String(err),
            });
        });
    });
}
