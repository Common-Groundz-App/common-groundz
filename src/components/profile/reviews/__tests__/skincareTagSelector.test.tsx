/** Step 3C.3 — the real tag picker with the skincare suggestions switched on. */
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

describe('skincare suggestions in the real tag picker', () => {
  it('offers the approved Highlights and saves the canonical id when one is picked', () => {
    render(<Harness tagSet="liked:product" profile="skincare" />);
    for (const label of ['Works as described', 'Gentle on skin', 'Good texture']) expect(offered(label), label).not.toBeNull();
    for (const label of ['Solid build', 'Durable', 'Great design', 'Gentle on scalp', 'Pleasant fragrance']) expect(offered(label), label).toBeNull();
    fireEvent.click(offered('Gentle on skin')!);
    expect(latest).toEqual({ selected: ['gentle_on_skin'], custom: [] });
  });

  it('offers the approved Watch-outs, matches a typed label and keeps the rejected wording as typed text', () => {
    render(<Harness tagSet="could_be_better:product" profile="skincare" />);
    for (const label of ['Noticed breakouts', 'Feels greasy', 'Feels drying', 'Experienced irritation', 'Poor packaging']) expect(offered(label), label).not.toBeNull();
    for (const label of ['Stopped working', 'Causes buildup', 'Overpowering scent', 'Caused irritation']) expect(offered(label), label).toBeNull();
    fireEvent.click(offered('Noticed breakouts')!);
    type('experienced irritation');
    expect(latest).toEqual({ selected: ['noticed_breakouts', 'experienced_irritation'], custom: [] });
    type('Caused irritation');
    expect(latest).toEqual({ selected: ['noticed_breakouts', 'experienced_irritation'], custom: ['Caused irritation'] });
  });

  it('keeps earlier general and haircare selections when a skincare review is reopened', () => {
    render(<Harness tagSet="could_be_better:product" profile="skincare" initial={{ selected: ['stopped_working', 'causes_buildup'], custom: ['typed'] }} />);
    expect(screen.getByRole('list', { name: /Selected tags/ })).toHaveTextContent('Stopped working');
    expect(screen.getByRole('list', { name: /Selected tags/ })).toHaveTextContent('Causes buildup');
    fireEvent.click(offered('Feels greasy')!);
    expect(latest).toEqual({ selected: ['stopped_working', 'causes_buildup', 'feels_greasy'], custom: ['typed'] });
  });

  it('shows haircare and other products their own lists only', () => {
    const { unmount } = render(<Harness tagSet="could_be_better:product" profile="haircare" />);
    for (const label of ['Noticed breakouts', 'Feels greasy', 'Experienced irritation']) expect(offered(label), label).toBeNull();
    unmount();
    render(<Harness tagSet="liked:product" profile={null} />);
    expect(offered('Solid build')).not.toBeNull();
    expect(offered('Gentle on skin')).toBeNull();
  });
});
