/** Review Experience Step 3 — a review search result opens the entity page. */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ReviewResultItem } from './ReviewResultItem';

const base = { id: 'rev-1', title: 'Great', content: '', rating: 4, entity_name: 'Latte', username: 'a', avatar_url: null };
const href = (entities: any) => {
  const { unmount } = render(
    <MemoryRouter>
      <ReviewResultItem review={{ ...base, entities } as any} onClick={() => {}} />
    </MemoryRouter>,
  );
  const h = screen.getByRole('link').getAttribute('href');
  unmount();
  return h;
};

describe('ReviewResultItem destination', () => {
  it('links to the entity page, with the parent for parent-child entities', () => {
    expect(href({ id: 'e1', name: 'Sony', slug: 'sony', parent_id: null })).toBe('/entity/sony');
    expect(href({ id: 'e2', name: 'Latte', slug: 'latte', parent_id: 'p1', parent_slug: 'kapoors-cafe' })).toBe('/entity/kapoors-cafe/latte');
  });

  it('never links to the review address that does not exist', () => {
    expect(href({ name: 'Old result' })).toBe('/search');
    expect(href(undefined)).toBe('/search');
  });
});
