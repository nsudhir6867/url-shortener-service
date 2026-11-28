import { ServiceUnavailableException } from '@nestjs/common';
import { HealthController } from './health.controller.js';
import { ZookeeperService } from './zookeeper/zookeeper.service.js';

describe('HealthController', () => {
  const getWorkerId = vi.fn<() => number | null>();
  const controller = new HealthController({
    getWorkerId,
  } as unknown as ZookeeperService);

  it('stays live while ZooKeeper is unavailable', () => {
    getWorkerId.mockReturnValue(null);
    expect(controller.live()).toEqual({ status: 'ok' });
    expect(() => controller.ready()).toThrow(ServiceUnavailableException);
  });

  it('becomes ready with a lease, including worker ID zero', () => {
    getWorkerId.mockReturnValue(0);
    expect(controller.ready()).toEqual({ status: 'ok' });
    getWorkerId.mockReturnValue(null);
    expect(() => controller.ready()).toThrow(ServiceUnavailableException);
  });
});
