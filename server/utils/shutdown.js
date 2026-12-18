const HANDLERS_REGISTERED = Symbol.for('careertrack.processHandlersRegistered');

export const SHUTDOWN_DEFAULTS = {
  httpDrainTimeoutMs: 10000,
  fatalHttpDrainTimeoutMs: 2000,
  dbCloseTimeoutMs: 3000,
  fatalDbCloseTimeoutMs: 1500,
  hardDeadlineMs: 15000,
  fatalHardDeadlineMs: 4000,
};

/**
 * Creates a bounded, idempotent shutdown controller supporting exit-code escalation
 * and referenced hard-deadline protection.
 */
export const createShutdownController = ({
  server = null,
  tasks = [],
  isDbConnected = () => false,
  closeDb = async () => {},
  logger = console,
  exit = (code) => process.exit(code),
  httpDrainTimeoutMs = SHUTDOWN_DEFAULTS.httpDrainTimeoutMs,
  fatalHttpDrainTimeoutMs = SHUTDOWN_DEFAULTS.fatalHttpDrainTimeoutMs,
  dbCloseTimeoutMs = SHUTDOWN_DEFAULTS.dbCloseTimeoutMs,
  fatalDbCloseTimeoutMs = SHUTDOWN_DEFAULTS.fatalDbCloseTimeoutMs,
  hardDeadlineMs = SHUTDOWN_DEFAULTS.hardDeadlineMs,
  fatalHardDeadlineMs = SHUTDOWN_DEFAULTS.fatalHardDeadlineMs,
} = {}) => {
  let currentServer = server;
  const cronTasks = Array.isArray(tasks) ? [...tasks] : [];

  let shuttingDown = false;
  let targetExitCode = 0;
  let shutdownPromise = null;
  let tasksStopped = false;
  let dbClosed = false;
  let exited = false;

  let hardDeadlineTimer = null;
  let drainTimer = null;
  let dbTimer = null;
  let triggerDrainTimeout = null;

  const clearTimer = (timer) => {
    if (timer) clearTimeout(timer);
    return null;
  };

  const clearAllTimers = () => {
    hardDeadlineTimer = clearTimer(hardDeadlineTimer);
    drainTimer = clearTimer(drainTimer);
    dbTimer = clearTimer(dbTimer);
  };

  const finalizeExit = () => {
    if (exited) return;
    exited = true;
    clearAllTimers();
    exit(targetExitCode);
  };

  const armHardDeadline = (ms) => {
    hardDeadlineTimer = clearTimer(hardDeadlineTimer);
    hardDeadlineTimer = setTimeout(() => {
      hardDeadlineTimer = null;
      logger.error?.(
        `[CareerTrack Server]: Shutdown exceeded ${ms}ms hard deadline. Forcing exit (${targetExitCode}).`
      );
      try {
        currentServer?.closeAllConnections?.();
      } catch {
        // ignore forced connection close errors
      }
      finalizeExit();
    }, ms);
  };

  const stopTasks = () => {
    if (tasksStopped) return;
    tasksStopped = true;
    for (const task of cronTasks) {
      try {
        task?.stop?.();
      } catch {
        // ignore cron stop errors
      }
    }
  };

  const drainHttpServer = (initialDrainMs) => {
    if (!currentServer) return Promise.resolve();

    return new Promise((resolve) => {
      let settled = false;

      const finish = (timedOut) => {
        if (settled) return;
        settled = true;
        drainTimer = clearTimer(drainTimer);
        triggerDrainTimeout = null;
        if (timedOut) {
          try {
            currentServer?.closeAllConnections?.();
          } catch {
            // ignore forced connection close errors
          }
        }
        resolve();
      };

      triggerDrainTimeout = () => finish(true);
      drainTimer = setTimeout(() => finish(true), initialDrainMs);

      try {
        currentServer.closeIdleConnections?.();
        currentServer.close(() => finish(false));
      } catch (err) {
        logger.error?.('[Shutdown HTTP Error]:', err?.message || err);
        finish(true);
      }
    });
  };

  const closeDatabase = async () => {
    if (dbClosed) return;
    dbClosed = true;

    let connected = false;
    try {
      connected = Boolean(isDbConnected());
    } catch {
      connected = false;
    }
    if (!connected) return;

    const timeoutMs = targetExitCode > 0 ? fatalDbCloseTimeoutMs : dbCloseTimeoutMs;

    const closePromise = Promise.resolve()
      .then(() => closeDb())
      .catch((err) => {
        logger.error?.('[Shutdown DB Error]:', err?.message || err);
      });

    const timeoutPromise = new Promise((resolve) => {
      dbTimer = setTimeout(() => {
        dbTimer = null;
        logger.error?.(`[Shutdown DB Error]: Database close timed out after ${timeoutMs}ms`);
        resolve();
      }, timeoutMs);
    });

    await Promise.race([closePromise, timeoutPromise]);
    dbTimer = clearTimer(dbTimer);
  };

  const shutdown = (signal, exitCode = 0) => {
    if (shuttingDown) {
      const prevExitCode = targetExitCode;
      targetExitCode = Math.max(targetExitCode, exitCode);
      if (exitCode > 0 && prevExitCode === 0) {
        if (!exited) {
          armHardDeadline(fatalHardDeadlineMs);
        }
        if (triggerDrainTimeout && drainTimer) {
          drainTimer = clearTimer(drainTimer);
          drainTimer = setTimeout(() => triggerDrainTimeout?.(), fatalHttpDrainTimeoutMs);
        }
      }
      return shutdownPromise;
    }

    shuttingDown = true;
    targetExitCode = exitCode;
    logger.log?.(`[CareerTrack Server]: ${signal} received. Shutting down gracefully...`);

    const isFatal = targetExitCode > 0;
    armHardDeadline(isFatal ? fatalHardDeadlineMs : hardDeadlineMs);

    shutdownPromise = (async () => {
      try {
        stopTasks();
        await drainHttpServer(isFatal ? fatalHttpDrainTimeoutMs : httpDrainTimeoutMs);
        await closeDatabase();
      } finally {
        finalizeExit();
      }
    })();

    return shutdownPromise;
  };

  return {
    shutdown,
    setServer: (nextServer) => {
      currentServer = nextServer;
    },
    addTask: (task) => {
      if (task) cronTasks.push(task);
    },
    isShuttingDown: () => shuttingDown,
    getExitCode: () => targetExitCode,
  };
};

/**
 * Registers SIGTERM, SIGINT, unhandledRejection, and uncaughtException listeners once per process/emitter.
 */
export const registerProcessHandlers = (targetProcess, controller, logger = console) => {
  if (!targetProcess || typeof targetProcess.on !== 'function') {
    return () => {};
  }
  if (targetProcess[HANDLERS_REGISTERED]) {
    return () => {};
  }
  targetProcess[HANDLERS_REGISTERED] = true;

  const onSigterm = () => {
    controller.shutdown('SIGTERM', 0);
  };
  const onSigint = () => {
    controller.shutdown('SIGINT', 0);
  };
  const onUnhandledRejection = (reason) => {
    logger.error?.('[Unhandled Rejection]:', reason);
    controller.shutdown('unhandledRejection', 1);
  };
  const onUncaughtException = (err) => {
    logger.error?.('[Uncaught Exception]:', err);
    controller.shutdown('uncaughtException', 1);
  };

  targetProcess.on('SIGTERM', onSigterm);
  targetProcess.on('SIGINT', onSigint);
  targetProcess.on('unhandledRejection', onUnhandledRejection);
  targetProcess.on('uncaughtException', onUncaughtException);

  return () => {
    const remove =
      typeof targetProcess.off === 'function'
        ? targetProcess.off.bind(targetProcess)
        : targetProcess.removeListener.bind(targetProcess);
    remove('SIGTERM', onSigterm);
    remove('SIGINT', onSigint);
    remove('unhandledRejection', onUnhandledRejection);
    remove('uncaughtException', onUncaughtException);
    delete targetProcess[HANDLERS_REGISTERED];
  };
};
