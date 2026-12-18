import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createShutdownController, registerProcessHandlers } from '../utils/shutdown.js';

const createSpyLogger = () => ({
  logs: [],
  errors: [],
  log(...args) {
    this.logs.push(args);
  },
  error(...args) {
    this.errors.push(args);
  },
});

const createMockServer = ({ autoCompleteClose = true } = {}) => {
  const state = {
    closeCalls: 0,
    closeIdleCalls: 0,
    closeAllCalls: 0,
    pendingCallbacks: [],
  };

  const server = {
    close(cb) {
      state.closeCalls += 1;
      if (autoCompleteClose) {
        queueMicrotask(() => cb?.());
      } else {
        state.pendingCallbacks.push(cb);
      }
      return server;
    },
    closeIdleConnections() {
      state.closeIdleCalls += 1;
    },
    closeAllConnections() {
      state.closeAllCalls += 1;
    },
  };

  return { server, state };
};

describe('Process Error Handling & Graceful Shutdown Controller', () => {
  it('handles SIGTERM gracefully: stops cron tasks once, drains HTTP, closes DB after HTTP, and exits 0', async () => {
    const events = [];
    let taskStops = 0;
    let dbCloses = 0;
    const exitCodes = [];
    const logger = createSpyLogger();

    const { server, state } = createMockServer({ autoCompleteClose: true });
    const fakeProcess = new EventEmitter();

    const controller = createShutdownController({
      server,
      tasks: [
        {
          stop() {
            taskStops += 1;
            events.push('task:stop');
          },
        },
      ],
      isDbConnected: () => true,
      closeDb: async () => {
        dbCloses += 1;
        events.push('db:close');
      },
      logger,
      exit: (code) => {
        exitCodes.push(code);
        events.push(`exit:${code}`);
      },
      httpDrainTimeoutMs: 200,
      dbCloseTimeoutMs: 200,
      hardDeadlineMs: 500,
    });

    const unregister = registerProcessHandlers(fakeProcess, controller, logger);

    let doneResolve;
    const done = new Promise((resolve) => {
      doneResolve = resolve;
    });
    const origClose = server.close.bind(server);
    server.close = (cb) =>
      origClose(() => {
        events.push('http:closed');
        cb?.();
        queueMicrotask(doneResolve);
      });

    fakeProcess.emit('SIGTERM');
    await done;
    // Allow microtasks after closeDb to settle into finalizeExit
    await new Promise((r) => setTimeout(r, 10));

    unregister();

    assert.equal(controller.isShuttingDown(), true);
    assert.equal(taskStops, 1);
    assert.equal(state.closeIdleCalls, 1);
    assert.equal(state.closeCalls, 1);
    assert.equal(state.closeAllCalls, 0);
    assert.equal(dbCloses, 1);
    assert.deepEqual(exitCodes, [0]);
    assert.deepEqual(events, ['task:stop', 'http:closed', 'db:close', 'exit:0']);
  });

  it('handles SIGINT and skips closeDb when database is not connected', async () => {
    let dbCloses = 0;
    const exitCodes = [];
    const logger = createSpyLogger();
    const { server } = createMockServer({ autoCompleteClose: true });
    const fakeProcess = new EventEmitter();

    const controller = createShutdownController({
      server,
      isDbConnected: () => false,
      closeDb: async () => {
        dbCloses += 1;
      },
      logger,
      exit: (code) => exitCodes.push(code),
      httpDrainTimeoutMs: 100,
      dbCloseTimeoutMs: 100,
      hardDeadlineMs: 300,
    });

    const unregister = registerProcessHandlers(fakeProcess, controller, logger);
    fakeProcess.emit('SIGINT');
    await new Promise((r) => setTimeout(r, 20));
    unregister();

    assert.equal(dbCloses, 0);
    assert.deepEqual(exitCodes, [0]);
  });

  it('treats unhandledRejection and uncaughtException as fatal and exits with code 1', async () => {
    for (const [eventName, payload] of [
      ['unhandledRejection', new Error('boom rejection')],
      ['uncaughtException', new Error('boom exception')],
    ]) {
      const exitCodes = [];
      let dbCloses = 0;
      const logger = createSpyLogger();
      const { server } = createMockServer({ autoCompleteClose: true });
      const fakeProcess = new EventEmitter();

      const controller = createShutdownController({
        server,
        isDbConnected: () => true,
        closeDb: async () => {
          dbCloses += 1;
        },
        logger,
        exit: (code) => exitCodes.push(code),
        fatalHttpDrainTimeoutMs: 100,
        fatalDbCloseTimeoutMs: 100,
        fatalHardDeadlineMs: 300,
      });

      const unregister = registerProcessHandlers(fakeProcess, controller, logger);
      fakeProcess.emit(eventName, payload);
      await new Promise((r) => setTimeout(r, 20));
      unregister();

      assert.equal(dbCloses, 1);
      assert.deepEqual(exitCodes, [1]);
      assert.ok(logger.errors.length >= 1);
    }
  });

  it('regression: escalates SIGTERM to exit code 1 when uncaughtException fires while HTTP close is pending, running cleanup & exit only once', async () => {
    let taskStops = 0;
    let dbCloses = 0;
    const exitCodes = [];
    const logger = createSpyLogger();
    const { server, state } = createMockServer({ autoCompleteClose: false });
    const fakeProcess = new EventEmitter();

    const controller = createShutdownController({
      server,
      tasks: [
        {
          stop() {
            taskStops += 1;
          },
        },
      ],
      isDbConnected: () => true,
      closeDb: async () => {
        dbCloses += 1;
      },
      logger,
      exit: (code) => exitCodes.push(code),
      httpDrainTimeoutMs: 500,
      fatalHttpDrainTimeoutMs: 200,
      dbCloseTimeoutMs: 200,
      fatalDbCloseTimeoutMs: 150,
      hardDeadlineMs: 1000,
      fatalHardDeadlineMs: 400,
    });

    const unregister = registerProcessHandlers(fakeProcess, controller, logger);

    // 1. SIGTERM starts shutdown, HTTP close remains pending
    fakeProcess.emit('SIGTERM');
    assert.equal(controller.isShuttingDown(), true);
    assert.equal(taskStops, 1);
    assert.equal(state.closeCalls, 1);
    assert.equal(dbCloses, 0);
    assert.deepEqual(exitCodes, []);

    // 2. uncaughtException occurs mid-shutdown while HTTP close is still pending
    fakeProcess.emit('uncaughtException', new Error('fatal during drain'));
    assert.equal(controller.getExitCode(), 1);
    assert.equal(taskStops, 1);
    assert.equal(state.closeCalls, 1);
    assert.equal(dbCloses, 0, 'must not close DB prematurely while HTTP request is draining');
    assert.deepEqual(exitCodes, []);

    // 3. Pending HTTP close completes -> DB closes once -> single exit(1)
    state.pendingCallbacks[0]();
    await new Promise((r) => setTimeout(r, 20));
    unregister();

    assert.equal(taskStops, 1);
    assert.equal(state.closeCalls, 1);
    assert.equal(dbCloses, 1);
    assert.deepEqual(exitCodes, [1]);
  });

  it('deduplicates concurrent shutdown signals so tasks, HTTP close, DB close, and exit run once', async () => {
    let taskStops = 0;
    let dbCloses = 0;
    const exitCodes = [];
    const logger = createSpyLogger();
    const { server, state } = createMockServer({ autoCompleteClose: false });

    const controller = createShutdownController({
      server,
      tasks: [{ stop: () => (taskStops += 1) }],
      isDbConnected: () => true,
      closeDb: async () => {
        dbCloses += 1;
      },
      logger,
      exit: (code) => exitCodes.push(code),
      httpDrainTimeoutMs: 200,
      dbCloseTimeoutMs: 200,
      hardDeadlineMs: 500,
    });

    const p1 = controller.shutdown('SIGTERM', 0);
    const p2 = controller.shutdown('SIGTERM', 0);
    assert.equal(p1, p2);

    state.pendingCallbacks[0]();
    await p1;

    assert.equal(taskStops, 1);
    assert.equal(state.closeCalls, 1);
    assert.equal(dbCloses, 1);
    assert.deepEqual(exitCodes, [0]);
  });

  it('forces closeAllConnections after httpDrainTimeoutMs before closing DB', async () => {
    const events = [];
    const exitCodes = [];
    const logger = createSpyLogger();
    const { server, state } = createMockServer({ autoCompleteClose: false });
    const origCloseAll = server.closeAllConnections;
    server.closeAllConnections = () => {
      origCloseAll();
      events.push('http:forceAll');
    };

    const controller = createShutdownController({
      server,
      isDbConnected: () => true,
      closeDb: async () => {
        events.push('db:close');
      },
      logger,
      exit: (code) => {
        exitCodes.push(code);
        events.push(`exit:${code}`);
      },
      httpDrainTimeoutMs: 30,
      dbCloseTimeoutMs: 100,
      hardDeadlineMs: 300,
    });

    await controller.shutdown('SIGTERM', 0);

    assert.equal(state.closeAllCalls, 1);
    assert.deepEqual(exitCodes, [0]);
    assert.deepEqual(events, ['http:forceAll', 'db:close', 'exit:0']);
  });

  it('bounds hung or late-rejecting closeDb calls without unhandled rejections and still exits once', async () => {
    const exitCodes = [];
    const logger = createSpyLogger();
    const { server } = createMockServer({ autoCompleteClose: true });

    let rejectLateDb;
    const controller = createShutdownController({
      server,
      isDbConnected: () => true,
      closeDb: () =>
        new Promise((_, reject) => {
          rejectLateDb = reject;
        }),
      logger,
      exit: (code) => exitCodes.push(code),
      httpDrainTimeoutMs: 50,
      dbCloseTimeoutMs: 30,
      hardDeadlineMs: 300,
    });

    await controller.shutdown('SIGTERM', 0);
    assert.deepEqual(exitCodes, [0]);
    assert.ok(logger.errors.some((e) => String(e[0]).includes('Database close timed out')));

    // Simulate late DB rejection after timeout already resolved; must not cause unhandledRejection
    rejectLateDb(new Error('late driver failure'));
    await new Promise((r) => setTimeout(r, 15));
    assert.deepEqual(exitCodes, [0]);
  });

  it('referenced hard deadline fires with escalated exit code and cleans up timers when cleanup stalls', async () => {
    const exitCodes = [];
    let resolvedExit;
    const exitedPromise = new Promise((resolve) => {
      resolvedExit = resolve;
    });
    const logger = createSpyLogger();
    const { server, state } = createMockServer({ autoCompleteClose: false });
    const fakeProcess = new EventEmitter();

    const controller = createShutdownController({
      server,
      isDbConnected: () => true,
      closeDb: async () => {},
      logger,
      exit: (code) => {
        exitCodes.push(code);
        resolvedExit(code);
      },
      // Deliberately longer phase timers so the tightened fatal hard deadline wins cleanly
      httpDrainTimeoutMs: 5000,
      fatalHttpDrainTimeoutMs: 5000,
      dbCloseTimeoutMs: 5000,
      fatalDbCloseTimeoutMs: 5000,
      hardDeadlineMs: 5000,
      fatalHardDeadlineMs: 40,
    });

    const unregister = registerProcessHandlers(fakeProcess, controller, logger);

    fakeProcess.emit('SIGTERM');
    // Escalate before deadline fires -> tightens hard deadline to 40ms with exitCode 1
    fakeProcess.emit('uncaughtException', new Error('hung socket crash'));

    const code = await exitedPromise;
    unregister();

    assert.equal(code, 1);
    assert.deepEqual(exitCodes, [1]);
    assert.ok(state.closeAllCalls >= 1);
  });

  it('prevents duplicate process handler registration and cleans up partial startup resources safely', async () => {
    const fakeProcess = new EventEmitter();
    const exitCodes = [];
    let taskStops = 0;
    let dbCloses = 0;
    const logger = createSpyLogger();

    const controller = createShutdownController({
      server: null, // HTTP server not started yet (e.g. failure during startup)
      isDbConnected: () => true,
      closeDb: async () => {
        dbCloses += 1;
      },
      logger,
      exit: (code) => exitCodes.push(code),
      hardDeadlineMs: 200,
      fatalHardDeadlineMs: 200,
    });

    const unregister1 = registerProcessHandlers(fakeProcess, controller, logger);
    const unregister2 = registerProcessHandlers(fakeProcess, controller, logger);

    assert.equal(fakeProcess.listenerCount('SIGTERM'), 1);
    assert.equal(fakeProcess.listenerCount('SIGINT'), 1);
    assert.equal(fakeProcess.listenerCount('unhandledRejection'), 1);
    assert.equal(fakeProcess.listenerCount('uncaughtException'), 1);

    controller.addTask({
      stop() {
        taskStops += 1;
      },
    });

    await controller.shutdown('startupError', 1);
    unregister1();
    unregister2();

    assert.equal(fakeProcess.listenerCount('SIGTERM'), 0);
    assert.equal(taskStops, 1);
    assert.equal(dbCloses, 1);
    assert.deepEqual(exitCodes, [1]);
  });
});
