import { toListParams } from './list-params';

describe('list-params › toListParams', () => {
  it('should map the URL names to the API names', () => {
    const search = new URLSearchParams('page=2&pageSize=50&sort=name&dir=DESC&q=asha');
    expect(toListParams(search)).toEqual({
      page: '2',
      page_size: '50',
      q: 'asha',
      sort: 'name',
      order: 'desc',
    });
  });

  it('should send no sort or order when the URL has no sort', () => {
    expect(toListParams(new URLSearchParams('dir=DESC'))).toEqual({
      page: null,
      page_size: null,
      q: null,
    });
  });

  it('should pass only the listed filters', () => {
    const search = new URLSearchParams('role_id=3&is_active=true&evil=1');
    const params = toListParams(search, ['role_id', 'is_active']);
    expect(params).toMatchObject({ role_id: '3', is_active: 'true' });
    expect(params).not.toHaveProperty('evil');
  });
});
