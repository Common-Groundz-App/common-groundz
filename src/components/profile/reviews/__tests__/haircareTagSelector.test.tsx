/** Step 3C.2 — the real tag picker with the haircare suggestions switched on. */
import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import CuratedTagSelector from '@/components/profile/reviews/questionnaire/CuratedTagSelector';
import type { CuratedTagAnswer } from '@/components/profile/reviews/questionnaire/curatedTagInput';
import type { CuratedTagSet } from '@/components/profile/reviews/questionnaire/vocabularies';

let latest: CuratedTagAnswer = { selected: [], custom: [] };
function Harness({ tagSet, profile, initial }: { tagSet: CuratedTagSet; profile: string | null; initial?: CuratedTagAnswer }) {
  const [value, setValue] = useState<CuratedTagAnswer>(initial ?? { selected: [], custom: [] });
  latest = value;
  return <CuratedTagSelector tagSet={tagSet} activeProfile={profile} label="Tags" value={value} onChange={(v) => { latest = v; setValue(v); }} />;
}
const offered = (name: string) => screen.queryByRole('button', { name: new RegExp(name) });
const type = (text: string) => {
  const input = screen.getByRole('textbox', { name: /Add your own tag/ });
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: 'Enter' });
};
afterEach(cleanup);

describe('haircare suggestions in the real tag picker', () => {
  it('offers the approved Highlights and saves the canonical id when one is picked', () => {
    render(<Harness tagSet="liked:product" profile="haircare" />);
    for (const label of ['Works as described', 'Gentle on scalp', 'Pleasant fragrance', 'Good texture']) expect(offered(label), label).not.toBeNull();
    for (const label of ['Solid build', 'Durable', 'Great design']) expect(offered(label), label).toBeNull();
    fireEvent.click(offered('Gentle on scalp')!);
    expect(latest).toEqual({ selected: ['gentle_on_scalp'], custom: [] });
  });

  it('offers the approved Watch-outs and turns a typed label into its canonical id', () => {
    render(<Harness tagSet="could_be_better:product" profile="haircare" />);
    for (const label of ['Feels drying', 'Causes buildup', 'Overpowering scent', 'Poor packaging']) expect(offered(label), label).not.toBeNull();
    expect(offered('Stopped working')).toBeNull();
    type('causes buildup');
    expect(latest).toEqual({ selected: ['causes_buildup'], custom: [] });
  });

  it('keeps an earlier general selection when a haircare review is reopened', () => {
    render(<Harness tagSet="liked:product" profile="haircare" initial={{ selected: ['durable', 'good_texture'], custom: ['typed'] }} />);
    expect(screen.getByRole('list', { name: /Selected tags/ })).toHaveTextContent('Durable');
    fireEvent.click(offered('Pleasant fragrance')!);
    expect(latest).toEqual({ selected: ['durable', 'good_texture', 'pleasant_fragrance'], custom: ['typed'] });
  });

  it('shows other products the general list only', () => {
    render(<Harness tagSet="could_be_better:product" profile={null} />);
    expect(offered('Stopped working')).not.toBeNull();
    for (const label of ['Feels drying', 'Causes buildup', 'Overpowering scent', 'Poor packaging']) expect(offered(label), label).toBeNull();
  });
});
