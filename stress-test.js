import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '1m', target: 100 },
    { duration: '1m', target: 500 },
    { duration: '2m', target: 1000 },
    { duration: '2m', target: 2000 },
    { duration: '2m', target: 5000 },
    { duration: '3m', target: 10000 },
    { duration: '2m', target: 10000 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
    checks: ['rate>0.99'],
  },
};

export default function () {
  const response = http.post(
    'http://localhost:3000/short-service/shortener',
    JSON.stringify({
      url: `https://example.com/load-test/${__VU}/${__ITER}`,
    }),
    {
      headers: { 'Content-Type': 'application/json' },
      timeout: '10s',
    },
  );

  check(response, {
    'returns 201': (r) => r.status === 201,
    'returns a short code': (r) => {
      try {
        return /^[0-9A-Za-z]+$/.test(r.json('shortCode'));
      } catch {
        return false;
      }
    },
  });

  sleep(0.1);
}
