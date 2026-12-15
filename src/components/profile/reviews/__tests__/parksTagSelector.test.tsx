/** Step 3C.3 — the real tag picker with the parks & gardens suggestions switched on. */
import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import CuratedTagSelector from '@/components/profile/reviews/questionnaire/CuratedTagSelector';
import type { CuratedTagAnswer } from '@/components/profile/reviews/questionnaire/curatedTagInput';
import type { CuratedTagSet } from '@/components/profile/reviews/questionnaire/vocabularies';
import { PROFILE_FAMILIES } from '@/components/profile/reviews/questionnaire/classification/profileFamilies';
import { classifyEntity } from '@/components/profile/reviews/questionnaire/classification/classifyEntity';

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
const lens = (types: string[]) => {
  const c = classifyEntity({ type: 'place', metadata: { types } });
  return c.questionnaireProfile === 'canonical' ? null : c.questionnaireProfile;
};
afterEach(cleanup);

describe('parks & gardens suggestions in the real tag picker', () => {
  it('is switched on, and Cubbon Park and Lalbagh resolve to it', () => {
    expect(PROFILE_FAMILIES.outdoors.active).toBe(true);
    expect(PROFILE_FAMILIES.nature_camping.active).toBe(false);
    expect(lens(['establishment', 'park', 'point_of_interest'])).toBe('outdoors');
    expect(lens(['establishment', 'park', 'point_of_interest', 'tourist_attraction'])).toBe('outdoors');
  });

  it('offers the approved Highlights and saves the canonical id when one is picked', () => {
    render(<Harness tagSet="liked:place" profile={lens(['establishment', 'park', 'point_of_interest'])} />);
    for (const label of ['Peaceful atmosphere', 'Pleasant greenery', 'Very clean', 'Convenient location', 'Good value']) expect(offered(label), label).not.toBeNull();
    for (const label of ['Delicious food', 'Comfortable rooms', 'Quiet rooms', 'Lush greenery', 'Great ambience']) expect(offered(label), label).toBeNull();
    fireEvent.click(offered('Pleasant greenery')!);
    expect(latest).toEqual({ selected: ['pleasant_greenery'], custom: [] });
  });

  it('offers the approved Watch-outs; typed "poor facilities" becomes the tag and "Limited seating" stays typed text', () => {
    render(<Harness tagSet="could_be_better:place" profile="outdoors" />);
    for (const label of ['Too crowded', 'Poor facilities', 'Poorly maintained', 'Overpriced', 'Hard to find']) expect(offered(label), label).not.toBeNull();
    for (const label of ['Noisy rooms', 'Dated facilities', 'Bland food', 'Limited seating']) expect(offered(label), label).toBeNull();
    type('poor facilities');
    expect(latest).toEqual({ selected: ['poor_facilities'], custom: [] });
    type('Limited seating');
    expect(latest).toEqual({ selected: ['poor_facilities'], custom: ['Limited seating'] });
  });

  it('keeps an earlier general selection and typed text when a park review is reopened', () => {
    render(<Harness tagSet="liked:place" profile="outdoors" initial={{ selected: ['great_ambience', 'quiet_rooms'], custom: ['typed'] }} />);
    expect(screen.getByRole('list', { name: /Selected tags/ })).toHaveTextContent('Great ambience');
    fireEvent.click(offered('Peaceful atmosphere')!);
    expect(latest).toEqual({ selected: ['great_ambience', 'quiet_rooms', 'peaceful_atmosphere'], custom: ['typed'] });
  });

  it.each([
    ['campground with a park', ['park', 'campground']],
    ['natural feature with a park', ['park', 'natural_feature']],
    ['park with a restaurant', ['park', 'restaurant']],
    ['campground alone', ['campground']],
    ['place with no types', []],
  ])('shows the general place list for a %s', (_name, types) => {
    const profile = lens(types as string[]);
    expect(profile).toBeNull();
    render(<Harness tagSet="could_be_better:place" profile={profile} />);
    expect(offered('Hard to find')).not.toBeNull();
    for (const label of ['Too crowded', 'Poor facilities']) expect(offered(label), label).toBeNull();
  });

  it('never shows the parks tags to dining or lodging places', () => {
    for (const types of [['restaurant', 'food'], ['lodging']]) {
      render(<Harness tagSet="liked:place" profile={lens(types)} />);
      for (const label of ['Peaceful atmosphere', 'Pleasant greenery']) expect(offered(label), label).toBeNull();
      cleanup();
    }
  });
});
