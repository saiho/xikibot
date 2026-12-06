import { spawn } from 'node:child_process';
import { isValiError, summarize } from 'valibot';
import { LOG_NAMESPACE, xikibotInstance } from './global';

export function runCommandAsync(command: string): Promise<void> {
  return new Promise((resolve: () => void, reject: (reason: Error) => void) => {
    let procOutput = '';
    const proc = spawn(command, {
      shell: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    proc.on('error', (error) => {
      reject(error);
    });
    proc.stdout?.on('data', (data) => {
      procOutput += data.toString();
    });
    proc.stderr?.on('data', (data) => {
      procOutput += data.toString();
    });
    proc.on('close', (code) => {
      const logMessageBuilder = () => {
        let message = `Command "${command}" terminated with exit code ${code}.`;
        if (procOutput.trim() !== '') {
          message += `\nCommand output >>>>\n${procOutput}<<<<`;
        }
        return message;
      };
      if (code === 0) {
        logDebug(logMessageBuilder); // pass a reference to the function, not the returned message
        resolve();
      } else {
        reject(new Error(logMessageBuilder()));
      }
    });
  });
}

export function logDebug(messageOrLambda: string | (() => string)): void {
  xikibotInstance?.logger.debug(messageOrLambda, LOG_NAMESPACE);
}

export function logInfo(messageOrLambda: string | (() => string)): void {
  xikibotInstance?.logger.info(messageOrLambda, LOG_NAMESPACE);
}

export function logWarning(messageOrErrorOrLambda: string | Error | unknown | (() => string | Error | unknown), includeStack = true): void {
  xikibotInstance?.logger.warning(extractError(messageOrErrorOrLambda, includeStack), LOG_NAMESPACE);
}

export function logError(messageOrErrorOrLambda: string | Error | unknown | (() => string | Error | unknown), includeStack = true): void {
  xikibotInstance?.logger.error(extractError(messageOrErrorOrLambda, includeStack), LOG_NAMESPACE);
}

function extractError(messageOrErrorOrLambda: string | Error | unknown | (() => string | Error | unknown), includeStack = true): () => string {
  return () => {
    const messageOrError = typeof messageOrErrorOrLambda === 'function' ? messageOrErrorOrLambda() : messageOrErrorOrLambda;
    if (isValiError(messageOrError)) {
      return summarize(messageOrError.issues);
    }
    if (Error.isError(messageOrError)) {
      if (includeStack && messageOrError.stack) {
        return messageOrError.stack;
      }
      return messageOrError.message;
    }
    return messageOrError.toString();
  };
}

export function max<T extends number>(iterator: Iterator<T>): T | undefined {
  let result: T | undefined;
  let next = iterator.next();
  while (!next.done) {
    // biome-ignore lint/suspicious/noDoubleEquals: Consider null as undefined in case that the first value of the iterator is null.
    if (result == undefined || next.value > result) {
      result = next.value;
    }
    next = iterator.next();
  }
  return result;
}