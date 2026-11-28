import { ShortenerRepository } from './shortener.repository.js';
import { DatabaseService } from '../database/database.service.js';

describe('ShortenerRepository', () => {
  it('passes URL contents as parameters and returns the stored mapping', async () => {
    const url = {
      shortCode: 'AbC123',
      originalUrl: "https://example.com/?q=';DROP TABLE urls;--",
    };
    const query = vi.fn().mockResolvedValue({ rows: [url] });
    const repository = new ShortenerRepository({
      query,
    } as unknown as DatabaseService);
    await expect(repository.create(url)).resolves.toEqual(url);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('VALUES ($1, $2)'),
      [url.shortCode, url.originalUrl],
    );
    expect(query.mock.calls[0][0]).not.toContain(url.originalUrl);
  });
});
