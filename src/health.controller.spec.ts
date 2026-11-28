import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { ZookeeperService } from './zookeeper/zookeeper.service.js';
import { DatabaseService } from './database/database.service.js';

describe('HealthController', () => {
  const getWorkerId = vi.fn<() => number | null>();
  const checkHealth = vi.fn();
  const controller = new HealthController(
    { getWorkerId } as unknown as ZookeeperService,
    { checkHealth } as unknown as DatabaseService,
  );

  beforeEach(() => {
    getWorkerId.mockReturnValue(0);
    checkHealth.mockReset().mockResolvedValue(undefined);
  });

  it('stays live while ZooKeeper is unavailable', async () => {
    getWorkerId.mockReturnValue(null);
    expect(controller.live()).toEqual({ status: 'ok' });
    await expect(controller.ready()).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('becomes ready with a lease and database, including worker ID zero', async () => {
    await expect(controller.ready()).resolves.toEqual({ status: 'ok' });
    expect(checkHealth).toHaveBeenCalled();
  });

  it('is not ready when PostgreSQL fails but remains live', async () => {
    checkHealth.mockRejectedValueOnce(new Error('connection refused'));
    await expect(controller.ready()).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(controller.live()).toEqual({ status: 'ok' });
  });
});
