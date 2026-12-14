/** Step 3C.2 — the real tag picker with the lodging suggestions switched on. */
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

describe('lodging suggestions in the real tag picker', () => {
  it('offers the approved Highlights and saves the canonical id when one is picked', () => {
    render(<Harness tagSet="liked:place" profile="lodging" />);
    for (const label of ['Comfortable rooms', 'Very clean', 'Convenient location', 'Good service', 'Quiet rooms', 'Good value']) expect(offered(label), label).not.toBeNull();
    for (const label of ['Delicious food', 'Generous portions', 'Great ambience']) expect(offered(label), label).toBeNull();
    fireEvent.click(offered('Comfortable rooms')!);
    expect(latest).toEqual({ selected: ['comfortable_rooms'], custom: [] });
  });

  it('offers the approved Watch-outs, reuses "Poorly maintained" and keeps "Maintenance issues" as typed text', () => {
    render(<Harness tagSet="could_be_better:place" profile="lodging" />);
    for (const label of ['Noisy rooms', 'Dated facilities', 'Poorly maintained', 'Overpriced']) expect(offered(label), label).not.toBeNull();
    for (const label of ['Bland food', 'Slow service', 'Maintenance issues']) expect(offered(label), label).toBeNull();
    type('dated facilities');
    expect(latest).toEqual({ selected: ['dated_facilities'], custom: [] });
    type('Maintenance issues');
    expect(latest).toEqual({ selected: ['dated_facilities'], custom: ['Maintenance issues'] });
  });

  it('keeps an earlier general selection when a lodging review is reopened', () => {
    render(<Harness tagSet="liked:place" profile="lodging" initial={{ selected: ['great_ambience', 'delicious_food'], custom: ['typed'] }} />);
    expect(screen.getByRole('list', { name: /Selected tags/ })).toHaveTextContent('Great ambience');
    fireEvent.click(offered('Quiet rooms')!);
    expect(latest).toEqual({ selected: ['great_ambience', 'delicious_food', 'quiet_rooms'], custom: ['typed'] });
  });

  it('shows other places the general list only', () => {
    render(<Harness tagSet="could_be_better:place" profile={null} />);
    expect(offered('Hard to find')).not.toBeNull();
    for (const label of ['Noisy rooms', 'Dated facilities']) expect(offered(label), label).toBeNull();
  });
});
