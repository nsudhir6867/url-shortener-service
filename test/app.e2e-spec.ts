import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { DatabaseService } from '../src/database/database.service.js';
import { ZookeeperService } from '../src/zookeeper/zookeeper.service.js';
import { AppModule } from './../src/app.module.js';

vi.hoisted(() => {
  process.env.PORT = '3000';
  process.env.GLOBAL_PREFIX = 'short-service';
  process.env.DATABASE_URL = 'postgresql://user:password@localhost/test';
});

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DatabaseService)
      .useValue({ checkHealth: vi.fn().mockResolvedValue(undefined) })
      .overrideProvider(ZookeeperService)
      .useValue({ getWorkerId: () => 0 })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  afterEach(async () => {
    await app.close();
  });
});
